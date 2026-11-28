/**
 * DI runtime: lazily-initialised shared services (config, knowledge store, skills, LLM brain)
 * plus the security boundary for file access by external callers.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig, packageRoot, type DIConfig } from '../config.js';
import { KnowledgeStore } from '../knowledge/store.js';
import { SkillDiscoveryEngine } from '../ingestion/skill-discovery.js';
import { resolveProvider } from '../ai/providers.js';
import { LLMClient } from '../ai/llm.js';
import { LLMCreativeBrain } from '../ai/brain.js';
import type { CreativeBrain } from '../pipeline/types.js';

export type Transport = 'cli' | 'mcp-stdio' | 'mcp-http' | 'rest' | 'agent';

export interface Caller {
  transport: Transport;
  /** True when the request arrived over the network (HTTP), even from localhost. */
  remote: boolean;
}

export class DIRuntime {
  readonly config: DIConfig;
  private _store?: KnowledgeStore;
  private _skills?: SkillDiscoveryEngine;
  private _llm?: LLMClient | null;

  constructor(rootDir = packageRoot()) {
    this.config = loadConfig(rootDir);
  }

  get store(): KnowledgeStore {
    this._store ??= new KnowledgeStore(this.config);
    return this._store;
  }

  get skills(): SkillDiscoveryEngine {
    this._skills ??= new SkillDiscoveryEngine(this.config);
    return this._skills;
  }

  /** The configured LLM (DI_LLM_PROVIDER), or undefined. Overrides allow per-call provider/model. */
  llm(overrides?: { provider?: string; model?: string }): LLMClient | undefined {
    if (overrides?.provider || overrides?.model) {
      const p = resolveProvider(overrides);
      return p ? new LLMClient(p, this.config.privateDataDir) : undefined;
    }
    if (this._llm === undefined) {
      const p = resolveProvider();
      this._llm = p ? new LLMClient(p, this.config.privateDataDir) : null;
    }
    return this._llm ?? undefined;
  }

  brain(overrides?: { provider?: string; model?: string }): CreativeBrain | undefined {
    const llm = this.llm(overrides);
    return llm ? new LLMCreativeBrain(llm) : undefined;
  }

  /** Directories an external caller may read/render. Remote callers are limited to DI outputs. */
  allowedRoots(caller: Caller): string[] {
    const extra = (process.env.DI_ALLOWED_ROOTS ?? '').split(path.delimiter).filter(Boolean).map((p) => path.resolve(p));
    const roots = [this.config.outputDir, ...extra];
    if (!caller.remote) {
      roots.push(this.config.rootDir);
      // The working directory is allowed only when it is inside the user's home folder (never system dirs).
      const cwd = path.resolve(process.cwd());
      const home = path.resolve(os.homedir());
      if (cwd !== home && cwd.startsWith(home + path.sep)) roots.push(cwd);
    }
    return [...new Set(roots.map((r) => path.resolve(r)))];
  }

  /** Resolves a user-supplied path, refusing anything outside the allowed roots (symlinks included). */
  safePath(p: string, caller: Caller, opts: { mustExist?: boolean } = {}): string {
    const candidates = path.isAbsolute(p) ? [p] : [path.join(this.config.outputDir, p), path.resolve(p)];
    for (const c of candidates) {
      const abs = path.resolve(c);
      let real = abs;
      if (fs.existsSync(abs)) real = fs.realpathSync(abs);
      else if (opts.mustExist !== false) continue;
      for (const root of this.allowedRoots(caller)) {
        const rootReal = fs.existsSync(root) ? fs.realpathSync(root) : root;
        const rel = path.relative(rootReal, real);
        if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) return real;
      }
    }
    throw new Error(`Path is outside DI's allowed folders or does not exist: ${p}. Allowed: DI output folder${caller.remote ? '' : ', the working directory'} and DI_ALLOWED_ROOTS.`);
  }

  close(): void {
    this._store?.close();
    this._store = undefined;
  }
}
