import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';

export interface BrowserRenderResult {
  rendered: boolean;
  browserUsed?: string;
  screenshotPath?: string;
  mobileScreenshotPath?: string;
  domVerified: boolean;
  desktopOverflow?: boolean;
  mobileOverflow?: boolean;
  runtimeErrors?: string[];
  findings: string[];
}

function findBrowserExecutable(): string | undefined {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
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

class CdpSession {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  public runtimeErrors: string[] = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data)) as {
        id?: number;
        result?: unknown;
        error?: { message: string };
        method?: string;
        params?: { exceptionDetails?: { text?: string } };
      };
      if (msg.method === 'Runtime.exceptionThrown' && msg.params?.exceptionDetails?.text) {
        this.runtimeErrors.push(msg.params.exceptionDetails.text);
      }
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      }
    });
  }

  static connect(wsUrl: string): Promise<CdpSession> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener('open', () => resolve(new CdpSession(ws)));
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket connection failed')));
    });
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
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

async function waitForTargetWs(port: number): Promise<string> {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = (await res.json()) as Array<{ type: string; webSocketDebuggerUrl?: string }>;
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for headless browser CDP target');
}

/**
 * Renders an HTML deliverable in a real headless browser via Chrome DevTools Protocol (CDP),
 * accurately emulating Desktop (1280x800) and Mobile (390x844) viewports, checking live DOM,
 * horizontal overflow, runtime exceptions, and capturing PNG screenshots.
 */
export async function renderInHeadlessBrowser(htmlPath: string): Promise<BrowserRenderResult> {
  const browser = findBrowserExecutable();
  if (!browser) {
    return {
      rendered: false,
      domVerified: false,
      findings: ['No local Edge/Chrome binary found for headless rendering.'],
    };
  }

  const absHtml = path.resolve(htmlPath);
  const fileUrl = `file:///${absHtml.replace(/\\/g, '/')}`;
  const outDir = path.dirname(absHtml);
  const screenshotPath = path.join(outDir, 'preview-desktop.png');
  const mobileScreenshotPath = path.join(outDir, 'preview-mobile.png');
  const findings: string[] = [];

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-edge-'));
  let proc: ReturnType<typeof spawn> | undefined;
  let cdp: CdpSession | undefined;

  try {
    const port = await getFreePort();
    proc = spawn(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    const wsUrl = await waitForTargetWs(port);
    cdp = await CdpSession.connect(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // Desktop 1280x800
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Page.navigate', { url: fileUrl });
    await new Promise((r) => setTimeout(r, 350));

    const desktopMetrics = await cdp.send<{ result: { value: { main: boolean; h1: boolean; overflow: boolean } } }>(
      'Runtime.evaluate',
      {
        expression: `({
          main: Boolean(document.querySelector('main')),
          h1: Boolean(document.querySelector('h1')),
          overflow: document.documentElement.scrollWidth > window.innerWidth
        })`,
        returnByValue: true,
      }
    );
    const deskShot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(screenshotPath, Buffer.from(deskShot.data, 'base64'));

    // Mobile 390x844
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 200));

    const mobileMetrics = await cdp.send<{ result: { value: { overflow: boolean } } }>('Runtime.evaluate', {
      expression: `({ overflow: document.documentElement.scrollWidth > window.innerWidth })`,
      returnByValue: true,
    });
    const mobShot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(mobileScreenshotPath, Buffer.from(mobShot.data, 'base64'));

    const domVerified = desktopMetrics.result.value.main && desktopMetrics.result.value.h1;
    const desktopOverflow = desktopMetrics.result.value.overflow;
    const mobileOverflow = mobileMetrics.result.value.overflow;

    findings.push(`PASS: Desktop (1280x800) screenshot captured (overflow=${desktopOverflow})`);
    findings.push(`PASS: Mobile (390x844) screenshot captured (overflow=${mobileOverflow})`);
    if (domVerified) findings.push('PASS: Live browser DOM verified (<main> and <h1> rendered).');
    if (cdp.runtimeErrors.length > 0) findings.push(`WARN: Runtime errors: ${cdp.runtimeErrors.join('; ')}`);

    return {
      rendered: true,
      browserUsed: path.basename(browser),
      screenshotPath,
      mobileScreenshotPath,
      domVerified,
      desktopOverflow,
      mobileOverflow,
      runtimeErrors: cdp.runtimeErrors,
      findings,
    };
  } catch (err) {
    // Fallback to simple headless dump-dom if CDP port blocked
    try {
      const dom = execFileSync(browser, ['--headless=new', '--disable-gpu', '--no-sandbox', '--dump-dom', fileUrl], {
        timeout: 15000,
        encoding: 'utf8',
        stdio: 'pipe',
      });
      return {
        rendered: false,
        browserUsed: path.basename(browser),
        domVerified: /<main[\s>]/i.test(dom) && /<h1[\s>]/i.test(dom),
        findings: [`CDP fallback used: ${err instanceof Error ? err.message : String(err)}`],
      };
    } catch {
      return {
        rendered: false,
        browserUsed: path.basename(browser),
        domVerified: false,
        findings: [`Headless render failed: ${err instanceof Error ? err.message : String(err)}`],
      };
    }
  } finally {
    cdp?.close();
    try {
      proc?.kill();
    } catch {
      // ignore
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}
