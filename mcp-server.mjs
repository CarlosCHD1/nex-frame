#!/usr/bin/env node
/**
 * Nex-Frame Bridge — servidor MCP local (stdio).
 *
 * Claude Desktop / Claude Code / Antigravity abrem este processo.
 * Ele le ./bridge e expoe o Brief e as ferramentas do projeto.
 */
import readline from 'node:readline';
import { handleRpc, ensureBridge } from './bridge-core.mjs';

await ensureBridge();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const text = String(line || '').trim();
  if (!text) return;
  let message;
  try {
    message = JSON.parse(text);
  } catch (error) {
    process.stderr.write(`MCP: linha invalida (${error.message})\n`);
    return;
  }

  try {
    const response = await handleRpc(message);
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
  } catch (error) {
    const id = message && Object.prototype.hasOwnProperty.call(message, 'id') ? message.id : null;
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32603, message: error.message || 'Erro interno' } })}\n`,
    );
  }
});

rl.on('close', () => process.exit(0));
