#!/usr/bin/env node
/**
 * DESIGN INTELLIGENCE — MCP server over stdio.
 * Point any MCP client at:  node <repo>/dist/mcp.js   (or: npx tsx <repo>/src/mcp.ts)
 */
import { runMcpStdio } from './interop/mcp-transports.js';

runMcpStdio().catch((err) => {
  process.stderr.write(`DI MCP server failed: ${(err as Error).stack ?? err}\n`);
  process.exit(1);
});
