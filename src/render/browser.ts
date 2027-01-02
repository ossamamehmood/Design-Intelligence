/**
 * Headless browser engine (Chrome DevTools Protocol over WebSocket, zero dependencies).
 * One browser process, many pages: navigation, viewport emulation, media emulation,
 * keyboard input, full-page screenshots, and PDF printing.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function findBrowserExecutable(): string | undefined {
  const env = process.env.DI_BROWSER_PATH;
  if (env && fs.existsSync(env)) return env;
  const local = process.env.LOCALAPPDATA ?? '';
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
          path.join(local, 'Chromium', 'Application', 'chrome.exe'),
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
          ]
        : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/snap/bin/chromium'];
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  if (process.platform !== 'win32') {
    for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) {
      try {
        const p = execFileSync('which', [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        if (p) return p;
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 9222;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Listener = (params: Record<string, unknown>) => void;

class Cdp {
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; method: string }>();
  private listeners = new Map<string, Set<Listener>>();
  constructor(private ws: WebSocket) {
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data)) as { id?: number; result?: unknown; error?: { message: string }; method?: string; params?: Record<string, unknown> };
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
        else p.resolve(msg.result);
      } else if (msg.method) {
        for (const l of this.listeners.get(msg.method) ?? []) l(msg.params ?? {});
      }
    });
    ws.addEventListener('close', () => {
      for (const p of this.pending.values()) p.reject(new Error('CDP connection closed'));
      this.pending.clear();
    });
  }
  static connect(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener('open', () => resolve(new Cdp(ws)));
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket connection failed')));
    });
  }
  send<T = unknown>(method: string, params: Record<string, unknown> = {}, timeoutMs = 30000): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`${method}: timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v as T);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
        method,
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method: string, fn: Listener): () => void {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method)!.add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }
  once(method: string, timeoutMs: number): Promise<Record<string, unknown> | undefined> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        off();
        resolve(undefined);
      }, timeoutMs);
      const off = this.on(method, (p) => {
        clearTimeout(timer);
        off();
        resolve(p);
      });
    });
  }
  close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

export interface Viewport {
  width: number;
  height: number;
  deviceScaleFactor?: number;
  mobile?: boolean;
}

export interface PageLog {
  level: 'error' | 'warning';
  source: 'exception' | 'console' | 'network';
  text: string;
}

export class BrowserPage {
  readonly logs: PageLog[] = [];
  private viewport: Viewport = { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false };
  constructor(
    private cdp: Cdp,
    readonly targetId: string,
    private owner: BrowserSession
  ) {
    cdp.on('Runtime.exceptionThrown', (p) => {
      const d = p.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
      this.logs.push({ level: 'error', source: 'exception', text: d?.exception?.description ?? d?.text ?? 'Unknown exception' });
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error' || p.type === 'warning') {
        const args = (p.args as Array<{ value?: unknown; description?: string }>) ?? [];
        this.logs.push({ level: p.type === 'error' ? 'error' : 'warning', source: 'console', text: args.map((a) => String(a.value ?? a.description ?? '')).join(' ') });
      }
    });
    cdp.on('Network.loadingFailed', (p) => {
      if (p.canceled) return;
      this.logs.push({ level: 'warning', source: 'network', text: `${String(p.errorText)} (${String(p.type ?? 'resource')})` });
    });
  }

  async init(): Promise<void> {
    await this.cdp.send('Page.enable');
    await this.cdp.send('Runtime.enable');
    await this.cdp.send('Network.enable').catch(() => undefined);
    await this.setViewport(this.viewport);
  }

  async setViewport(v: Viewport): Promise<void> {
    this.viewport = { deviceScaleFactor: 1, mobile: false, ...v };
    await this.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: this.viewport.width,
      height: this.viewport.height,
      deviceScaleFactor: this.viewport.deviceScaleFactor,
      mobile: this.viewport.mobile,
    });
    if (this.viewport.mobile) {
      await this.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }).catch(() => undefined);
    }
  }

  getViewport(): Viewport {
    return { ...this.viewport };
  }

  async emulateMedia(features: Array<{ name: string; value: string }>, media = ''): Promise<void> {
    await this.cdp.send('Emulation.setEmulatedMedia', { media, features });
  }

  async goto(target: string, settleMs = 250): Promise<void> {
    const url = /^(https?|file|data|about):/i.test(target) ? target : pathToFileURL(path.resolve(target)).href;
    const loaded = this.cdp.once('Page.loadEventFired', 20000);
    await this.cdp.send('Page.navigate', { url });
    await loaded;
    await this.evaluate('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true', true, 8000).catch(() => undefined);
    await sleep(settleMs);
    await this.waitForPending();
  }

  /** Waits until WebGL/3D runtimes have drawn their first frame (window.__diPending drains). */
  async waitForPending(timeoutMs = 8000): Promise<void> {
    await this.evaluate(
      `new Promise(function(res){var t0=performance.now();(function c(){var p=window.__diPending;if(!p||p.size===0||performance.now()-t0>${timeoutMs})return res(true);setTimeout(c,60)})()})`,
      true,
      timeoutMs + 2000
    ).catch(() => undefined);
  }

  /**
   * Waits until the page is visually at rest: WebGL first frames drawn (window.__diPending drained) and every
   * finite CSS/Web Animation finished. Infinite loops (marquees) and scroll/view-timeline animations are ignored.
   */
  async settle(timeoutMs = 4000): Promise<void> {
    await this.evaluate(
      `new Promise(function(res){var t0=performance.now();(function c(){var p=window.__diPending;var pend=!!(p&&p.size>0);var busy=false;try{busy=document.getAnimations().some(function(a){if(a.playState!=='running')return false;var tl=a.timeline;if(tl&&typeof DocumentTimeline!=='undefined'&&!(tl instanceof DocumentTimeline))return false;var t=a.effect&&a.effect.getTiming?a.effect.getTiming():{};return t.iterations!==Infinity})}catch(e){}if((!pend&&!busy)||performance.now()-t0>${timeoutMs})return res(true);setTimeout(c,80)})()})`,
      true,
      timeoutMs + 2000
    ).catch(() => undefined);
  }

  /** Raw CDP passthrough for advanced callers (focus emulation, bring-to-front, etc.). */
  async send<T = unknown>(method: string, params: Record<string, unknown> = {}, timeoutMs?: number): Promise<T> {
    return this.cdp.send<T>(method, params, timeoutMs);
  }

  async evaluate<T = unknown>(expression: string, awaitPromise = false, timeoutMs = 30000): Promise<T> {
    const res = await this.cdp.send<{ result: { value?: T; description?: string }; exceptionDetails?: { text: string; exception?: { description?: string } } }>(
      'Runtime.evaluate',
      { expression, returnByValue: true, awaitPromise },
      timeoutMs
    );
    if (res.exceptionDetails) throw new Error(`Page evaluation failed: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text}`);
    return res.result.value as T;
  }

  async pressKey(key: 'Tab' | 'Enter' | 'Escape', shift = false): Promise<void> {
    const codes: Record<string, number> = { Tab: 9, Enter: 13, Escape: 27 };
    const base = { key, code: key, windowsVirtualKeyCode: codes[key], nativeVirtualKeyCode: codes[key], modifiers: shift ? 8 : 0 };
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  /** Screenshot. fullPage temporarily grows the viewport so lazy reveals and sticky layouts render as users see them. */
  async screenshot(opts: { fullPage?: boolean; format?: 'png' | 'jpeg' | 'webp'; quality?: number; transparent?: boolean; maxHeight?: number } = {}): Promise<Buffer> {
    const original = this.getViewport();
    if (opts.transparent) await this.cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    try {
      if (opts.fullPage) {
        const h = await this.evaluate<number>('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)');
        const height = Math.min(Math.max(h, original.height), opts.maxHeight ?? 12000);
        if (height !== original.height) {
          await this.setViewport({ ...original, height });
          // Growing the viewport fires reveal-on-scroll observers: let entrances finish so captures show the final design.
          await sleep(300);
          await this.settle(6000);
        }
      }
      const shot = await this.cdp.send<{ data: string }>(
        'Page.captureScreenshot',
        { format: opts.format ?? 'png', quality: opts.format === 'png' ? undefined : (opts.quality ?? 90), captureBeyondViewport: false },
        60000
      );
      return Buffer.from(shot.data, 'base64');
    } finally {
      if (opts.fullPage) await this.setViewport(original);
      if (opts.transparent) await this.cdp.send('Emulation.setDefaultBackgroundColorOverride', {}).catch(() => undefined);
    }
  }

  async pdf(opts: { paperWidthIn?: number; paperHeightIn?: number; landscape?: boolean; preferCSSPageSize?: boolean } = {}): Promise<Buffer> {
    const res = await this.cdp.send<{ data: string }>(
      'Page.printToPDF',
      {
        printBackground: true,
        preferCSSPageSize: opts.preferCSSPageSize ?? true,
        paperWidth: opts.paperWidthIn ?? 8.27,
        paperHeight: opts.paperHeightIn ?? 11.69,
        landscape: opts.landscape ?? false,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
      },
      90000
    );
    return Buffer.from(res.data, 'base64');
  }

  async close(): Promise<void> {
    this.cdp.close();
    await this.owner.closeTarget(this.targetId);
  }
}

export class BrowserSession {
  private constructor(
    private proc: ChildProcess,
    private port: number,
    private userDataDir: string,
    readonly executable: string
  ) {}

  static async launch(): Promise<BrowserSession> {
    const exe = findBrowserExecutable();
    if (!exe) throw new Error('No Chromium-based browser found (install Chrome/Edge/Chromium or set DI_BROWSER_PATH).');
    const port = await getFreePort();
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-browser-'));
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--force-color-profile=srgb',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ];
    if (process.platform === 'linux' && process.getuid?.() === 0) args.unshift('--no-sandbox');
    // Newer Chrome no longer draws WebGL without a GPU unless asked. Off by default, since Chrome calls software WebGL
    // unsafe for untrusted pages; set DI_SOFTWARE_WEBGL=1 to render shader and 3D pages on a machine with no GPU.
    if (process.env.DI_SOFTWARE_WEBGL === '1') args.unshift('--enable-unsafe-swiftshader');
    const proc = spawn(exe, args, { stdio: 'ignore' });
    const session = new BrowserSession(proc, port, userDataDir, exe);
    let exited = false;
    proc.once('exit', () => (exited = true));
    // A cold start on a busy machine (CI runners running tests in parallel) can take well over 10 s.
    const deadline = Date.now() + Number(process.env.DI_BROWSER_START_MS ?? 30_000);
    while (Date.now() < deadline && !exited) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/version`);
        if (res.ok) return session;
      } catch {
        // retry
      }
      await sleep(150);
    }
    await session.close();
    throw new Error('Timed out waiting for the headless browser to start.');
  }

  async newPage(viewport?: Viewport): Promise<BrowserPage> {
    const res = await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`, { method: 'PUT' });
    if (!res.ok) throw new Error(`Could not open a browser tab (HTTP ${res.status}).`);
    const target = (await res.json()) as { id: string; webSocketDebuggerUrl: string };
    const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
    const page = new BrowserPage(cdp, target.id, this);
    await page.init();
    if (viewport) await page.setViewport(viewport);
    return page;
  }

  async closeTarget(id: string): Promise<void> {
    await fetch(`http://127.0.0.1:${this.port}/json/close/${id}`).catch(() => undefined);
  }

  async close(): Promise<void> {
    try {
      this.proc.kill();
    } catch {
      // ignore
    }
    await sleep(150);
    try {
      fs.rmSync(this.userDataDir, { recursive: true, force: true });
    } catch {
      // ignore: browser may still hold files briefly on Windows
    }
  }
}

let shared: Promise<BrowserSession> | undefined;
let refs = 0;

/** Runs work with a shared browser session (launched lazily, closed when the last user finishes). */
export async function withBrowser<T>(fn: (b: BrowserSession) => Promise<T>): Promise<T> {
  refs++;
  try {
    if (!shared) shared = BrowserSession.launch();
    let session: BrowserSession;
    try {
      session = await shared;
    } catch (err) {
      shared = undefined;
      throw err;
    }
    return await fn(session);
  } finally {
    refs--;
    if (refs === 0 && shared) {
      const s = shared;
      shared = undefined;
      await (await s.catch(() => undefined))?.close();
    }
  }
}

export function browserAvailable(): boolean {
  return Boolean(findBrowserExecutable());
}
