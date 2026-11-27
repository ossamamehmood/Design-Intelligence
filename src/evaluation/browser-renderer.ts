import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export interface BrowserRenderResult {
  rendered: boolean;
  browserUsed?: string;
  screenshotPath?: string;
  domVerified: boolean;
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

/**
 * Renders an HTML deliverable in a real headless browser (Edge/Chrome),
 * captures a PNG screenshot, and dumps the rendered DOM for verification.
 */
export function renderInHeadlessBrowser(htmlPath: string): BrowserRenderResult {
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
  const screenshotPath = path.join(path.dirname(absHtml), 'preview.png');
  const findings: string[] = [];

  try {
    execFileSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--window-size=1280,800',
        `--screenshot=${screenshotPath}`,
        fileUrl,
      ],
      { timeout: 15000, stdio: 'pipe' }
    );

    const dom = execFileSync(
      browser,
      ['--headless=new', '--disable-gpu', '--no-sandbox', '--dump-dom', fileUrl],
      { timeout: 15000, encoding: 'utf8', stdio: 'pipe' }
    );

    const hasScreenshot = fs.existsSync(screenshotPath) && fs.statSync(screenshotPath).size > 1000;
    const domVerified = /<main[\s>]/i.test(dom) && /<h1[\s>]/i.test(dom);

    if (hasScreenshot) findings.push(`PASS: Rendered screenshot captured at ${screenshotPath}`);
    if (domVerified) findings.push('PASS: Live browser DOM verified (<main> and <h1> rendered).');

    return {
      rendered: hasScreenshot,
      browserUsed: path.basename(browser),
      screenshotPath: hasScreenshot ? screenshotPath : undefined,
      domVerified,
      findings,
    };
  } catch (err) {
    return {
      rendered: false,
      browserUsed: path.basename(browser),
      domVerified: false,
      findings: [`Headless render failed: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
}
