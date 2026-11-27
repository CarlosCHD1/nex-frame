#!/usr/bin/env node
/**
 * Abre o Nex-Frame sem executavel proprio: usa o proprio Node.js.
 *
 * 1. Se o servidor ja estiver no ar, so abre o navegador.
 * 2. Se nao estiver, inicia o server.mjs em segundo plano e abre o navegador.
 *
 * O atalho do Windows aponta para node.exe (assinado) + este arquivo.
 */
import { spawn } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const LOG = path.join(ROOT, 'start.log');
const PORTS = Array.from({ length: 9 }, (_, index) => 4317 + index);

async function log(message) {
  try {
    await appendFile(LOG, `${new Date().toISOString()}  ${message}\n`);
  } catch {
    /* log e opcional */
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ping(port) {
  return new Promise((resolve) => {
    const request = http.get(
      { host: '127.0.0.1', port, path: '/api/ping', timeout: 800 },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          resolve(response.statusCode === 200 && body.includes('Nex-Frame'));
        });
      },
    );
    request.on('error', () => resolve(false));
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
  });
}

async function findNexFrame() {
  for (const port of PORTS) {
    if (await ping(port)) return port;
  }
  return 0;
}

function openBrowser(port) {
  const url = `http://127.0.0.1:${port}/`;
  try {
    const command =
      process.platform === 'win32'
        ? { file: 'cmd.exe', args: ['/c', 'start', '', url] }
        : process.platform === 'darwin'
          ? { file: 'open', args: [url] }
          : { file: 'xdg-open', args: [url] };
    const child = spawn(command.file, command.args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  } catch (error) {
    log(`falha ao abrir o navegador: ${error.message}`);
  }
}

async function main() {
  await log('atalho acionado');

  const existing = await findNexFrame();
  if (existing) {
    await log(`servidor ja no ar na porta ${existing}`);
    openBrowser(existing);
    return;
  }

  const server = spawn(process.execPath, ['server.mjs', '--no-open'], {
    cwd: ROOT,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  server.unref();
  await log(`servidor iniciado (pid ${server.pid})`);

  for (let attempt = 0; attempt < 80; attempt += 1) {
    await sleep(250);
    const port = await findNexFrame();
    if (port) {
      await log(`servidor pronto na porta ${port}`);
      openBrowser(port);
      return;
    }
  }

  await log('tempo esgotado esperando o servidor');
}

main().catch(async (error) => {
  await log(`erro: ${error.stack || error.message}`);
  process.exitCode = 1;
});
