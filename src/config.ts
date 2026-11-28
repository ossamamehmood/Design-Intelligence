import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

/**
 * The DI install folder (works from src/ via tsx and from dist/ via node), so MCP clients that
 * launch DI from any working directory still find its data. DI_HOME overrides it.
 */
export function packageRoot(): string {
  if (process.env.DI_HOME) return path.resolve(process.env.DI_HOME);
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
}

export interface DIConfig {
  rootDir: string;
  publicDataDir: string;
  privateDataDir: string;
  outputDir: string;
  skillsDir: string;
  extraSkillDirs?: string[];
  figmaAccessToken?: string;
  githubToken?: string;
  port: number;
}

function loadDotEnv(envPath: string): Record<string, string> {
  const vars: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return vars;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key) vars[key] = val;
  }
  return vars;
}

export function loadConfig(rootDir = packageRoot()): DIConfig {
  const envFile = loadDotEnv(path.join(rootDir, '.env'));
  // Make .env values visible to every module (LLM provider keys, DI_* switches) without overriding real env vars.
  for (const [k, v] of Object.entries(envFile)) if (process.env[k] === undefined && v !== '') process.env[k] = v;
  const get = (k: string): string | undefined => process.env[k] || envFile[k] || undefined;

  const defaultSkillsDir = path.join(os.homedir(), '.agents', 'skills');
  const resolvedSkillsDir = get('DI_SKILLS_DIR') || defaultSkillsDir;
  const home = os.homedir();
  const extraSkillDirs =
    resolvedSkillsDir === defaultSkillsDir
      ? [
          path.join(home, '.gemini', 'antigravity', 'builtin', 'skills'),
          path.join(home, '.gemini', 'config', 'skills'),
          path.join(home, '.gemini', 'config', 'plugins'),
          path.join(home, '.gemini', 'antigravity-cli', 'skills'),
          path.join(home, '.antigravity', 'extensions'),
          path.join(home, '.antigravity-ide', 'extensions'),
          path.join(home, '.gemini', 'antigravity', 'scratch'),
        ]
      : [];

  const privateDir = get('DI_PRIVATE_DATA_DIR')
    ? path.resolve(rootDir, get('DI_PRIVATE_DATA_DIR')!)
    : path.join(rootDir, 'data', 'private');

  const cfg: DIConfig = {
    rootDir,
    publicDataDir: path.join(rootDir, 'data', 'public'),
    privateDataDir: privateDir,
    outputDir: path.join(rootDir, 'output'),
    skillsDir: resolvedSkillsDir,
    extraSkillDirs,
    figmaAccessToken: get('FIGMA_ACCESS_TOKEN'),
    githubToken: get('GITHUB_TOKEN'),
    port: Number(get('DI_PORT') || 4173),
  };

  fs.mkdirSync(cfg.publicDataDir, { recursive: true });
  fs.mkdirSync(cfg.privateDataDir, { recursive: true });
  fs.mkdirSync(cfg.outputDir, { recursive: true });
  return cfg;
}
