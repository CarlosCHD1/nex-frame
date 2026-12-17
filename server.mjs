#!/usr/bin/env node
/**
 * Nex-Frame — servidor local.
 *
 * Sem dependencias: serve a interface, salva as imagens/pacotes em ./exports
 * e abre a pasta no Explorer quando o app pede.
 *
 *   node server.mjs            (abre o navegador)
 *   node server.mjs --no-open  (nao abre o navegador)
 *   PORT=5000 node server.mjs  (porta fixa)
 */
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile, stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { exec, execFile } from 'node:child_process';
import {
  ensureBridge,
  publishProject,
  saveVideo,
  saveReferenceVideo,
  trimReferenceVideo,
  readBrief,
  listProjects,
  handleRpc,
  renderProject,
  getToken,
  mcpInfo,
  BRIDGE_DIR,
} from './bridge-core.mjs';
import {
  ensureStoryboards,
  publishStoryboard,
  readStoryboard,
  listStoryboards,
  setStoryboardPlan,
  addStoryboardFrame,
  updateStoryboardFrame,
  autoPlan,
  autoSketches,
  autoStyle,
  publicSettings,
  saveSettings,
  testOpenAI,
  storyboardCost,
} from './storyboard-core.mjs';
import {
  curadorInfo,
  listBoards as listCuradorBoards,
  createBoard as createCuradorBoard,
  openBoard as openCuradorBoard,
  readBoard as readCuradorBoard,
  saveBoard as saveCuradorBoard,
  inventory as curadorInventory,
  importPaths as importCuradorPaths,
  importUploads as importCuradorUploads,
  importStream as importCuradorStream,
  pickFiles as pickCuradorFiles,
  pickFolder as pickCuradorFolder,
  resolveBoardFile,
  deleteBoardFile,
  exportPrompt as exportCuradorPrompt,
  assertBoardDir,
} from './curador-core.mjs';

import { cutClip, listSkills, transcribe, voiceAvailable } from './curador-media.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const EXPORTS_DIR = path.join(ROOT, 'exports');
const OPEN_BROWSER = !process.argv.includes('--no-open');
const HOST = process.env.HOST || '0.0.0.0';
const START_PORT = Number(process.env.PORT) || 4317;
const MAX_BODY = 512 * 1024 * 1024; // 512 MB
let listeningPort = START_PORT;

function lanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  const skip = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|Loopback|Bluetooth|Tailscale|ZeroTier/i;
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (skip.test(name)) continue;
    for (const address of addresses || []) {
      if (address.family === 'IPv4' && !address.internal) {
        urls.push({ name, url: `http://${address.address}:${port}` });
      }
    }
  }
  return urls;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.weba': 'audio/webm',
  '.flac': 'audio/flac',
  '.opus': 'audio/ogg',
  '.m4v': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Payload muito grande'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sanitizeName(value) {
  const clean = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 110);
  return clean || `export-${Date.now()}`;
}

/* ---------------------------------------------------------
   ZIP (metodo store, sem dependencias)
   --------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let k = 0; k < 8; k += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() / 2) & 0x1f);
  const dosDate = (((now.getFullYear() - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += 30 + name.length + data.length;
  }

  const centralSize = centrals.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, ...centrals, end]);
}

async function listFiles(dir, base = dir) {
  const result = [];
  const items = await readdir(dir, { withFileTypes: true });
  items.sort((a, b) => a.name.localeCompare(b.name));
  for (const item of items) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) result.push(...(await listFiles(full, base)));
    else if (item.isFile()) result.push({ name: path.relative(base, full).split(path.sep).join('/'), full });
  }
  return result;
}

function insideExports(dir) {
  return path.normalize(dir).startsWith(EXPORTS_DIR + path.sep);
}

async function serveStatic(req, res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('URL invalida');
    return;
  }
  if (relative === '/') relative = '/index.html';
  const target = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!target.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acesso negado');
    return;
  }
  try {
    const info = await stat(target);
    if (info.isDirectory()) throw new Error('diretorio');
    const data = await readFile(target);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nao encontrado');
  }
}

async function handleExport(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }

  const folder = sanitizeName(payload?.folderName);
  const files = Array.isArray(payload?.files) ? payload.files : [];
  if (!files.length) {
    sendJson(res, 400, { ok: false, error: 'Nenhum arquivo enviado' });
    return;
  }

  const dir = path.join(EXPORTS_DIR, folder);
  await mkdir(dir, { recursive: true });

  const written = [];
  for (const file of files) {
    const rel = String(file?.path || '').replace(/\\/g, '/');
    const target = path.normalize(path.join(dir, rel));
    if (!target.startsWith(dir + path.sep)) {
      sendJson(res, 400, { ok: false, error: `Caminho invalido: ${rel}` });
      return;
    }
    await mkdir(path.dirname(target), { recursive: true });
    const data = Buffer.from(String(file?.base64 || ''), 'base64');
    await writeFile(target, data);
    written.push(rel);
  }

  sendJson(res, 200, { ok: true, dir, folder, files: written });
}

function revealFolder(dir, callback) {
  if (process.platform === 'win32') {
    // O Explorer costuma sair com codigo 1 mesmo abrindo a pasta.
    // So tratamos como falha um erro de spawn (codigo em texto, ex.: EPERM).
    execFile('explorer.exe', [dir], (error) => {
      if (error && typeof error.code === 'string') callback(error);
      else callback(null);
    });
    return;
  }
  const command = process.platform === 'darwin' ? 'open' : 'xdg-open';
  execFile(command, [dir], (error) => callback(error || null));
}

async function handleOpenFolder(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }

  const fileParam = payload?.file ? path.normalize(String(payload.file)) : '';
  let dir = path.normalize(String(payload?.dir || ''));

  if (fileParam) {
    if (!insideExports(fileParam)) {
      sendJson(res, 400, { ok: false, error: 'Arquivo fora de exports' });
      return;
    }
    const fileInfo = await stat(fileParam).catch(() => null);
    if (!fileInfo || !fileInfo.isFile()) {
      sendJson(res, 404, { ok: false, error: 'Arquivo nao encontrado', file: fileParam });
      return;
    }
    dir = path.dirname(fileParam);
  } else {
    if (!insideExports(dir)) {
      sendJson(res, 400, { ok: false, error: 'Pasta fora de exports' });
      return;
    }
    const info = await stat(dir).catch(() => null);
    if (!info || !info.isDirectory()) {
      sendJson(res, 404, { ok: false, error: 'Pasta nao encontrada', dir });
      return;
    }
  }

  revealFolder(dir, (error) => {
    if (error) sendJson(res, 500, { ok: false, error: error.message, dir });
    else sendJson(res, 200, { ok: true, dir });
  });
}

async function handleExportImage(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }

  const baseName = String(payload?.name || '').replace(/\.png$/i, '');
  const name = `${sanitizeName(baseName)}.png`;
  const base64 = String(payload?.base64 || '');
  if (!base64) {
    sendJson(res, 400, { ok: false, error: 'Imagem vazia' });
    return;
  }
  const data = Buffer.from(base64, 'base64');
  if (data.length < 100) {
    sendJson(res, 400, { ok: false, error: 'Imagem invalida' });
    return;
  }

  let file = path.join(EXPORTS_DIR, name);
  let counter = 2;
  while (await stat(file).then(() => true).catch(() => false)) {
    file = path.join(EXPORTS_DIR, name.replace(/\.png$/i, `-${counter}.png`));
    counter += 1;
    if (counter > 1000) break;
  }
  await writeFile(file, data);
  sendJson(res, 200, { ok: true, file, dir: EXPORTS_DIR, bytes: data.length });
}

async function handleFile(req, res, url) {
  const file = path.normalize(String(url.searchParams.get('path') || ''));
  if (!insideExports(file)) {
    sendJson(res, 403, { ok: false, error: 'Arquivo fora de exports' });
    return;
  }
  const info = await stat(file).catch(() => null);
  if (!info || !info.isFile()) {
    sendJson(res, 404, { ok: false, error: 'Arquivo nao encontrado' });
    return;
  }
  const data = await readFile(file);
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': data.length,
    'Content-Disposition': `attachment; filename="${path.basename(file).replace(/[^a-zA-Z0-9._-]/g, '-')}"`,
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(data);
}

async function handleDownload(req, res, url) {
  const raw = url.searchParams.get('dir') || url.searchParams.get('folder') || '';
  const dir = path.isAbsolute(raw)
    ? path.normalize(raw)
    : path.normalize(path.join(EXPORTS_DIR, sanitizeName(raw)));

  if (!insideExports(dir)) {
    sendJson(res, 403, { ok: false, error: 'Pasta fora de exports' });
    return;
  }
  const info = await stat(dir).catch(() => null);
  if (!info || !info.isDirectory()) {
    sendJson(res, 404, { ok: false, error: 'Pasta nao encontrada' });
    return;
  }

  const files = await listFiles(dir);
  if (!files.length) {
    sendJson(res, 404, { ok: false, error: 'Pasta vazia' });
    return;
  }

  const entries = [];
  for (const file of files) {
    entries.push({ name: file.name, data: await readFile(file.full) });
  }
  const zip = makeZip(entries);
  const filename = `${path.basename(dir)}.zip`.replace(/[^a-zA-Z0-9._-]/g, '-');

  res.writeHead(200, {
    'Content-Type': 'application/zip',
    'Content-Length': zip.length,
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(zip);
}

function isLoopback(req) {
  const address = String(req.socket?.remoteAddress || '');
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

async function serveBridge(req, res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    sendJson(res, 400, { ok: false, error: 'URL invalida' });
    return;
  }
  const match = /^\/api\/bridge\/([^/]+)\/(.+)$/.exec(relative);
  if (!match) {
    sendJson(res, 404, { ok: false, error: 'Arquivo nao encontrado' });
    return;
  }
  const projectId = match[1];
  const filePart = match[2];
  const dir = path.join(BRIDGE_DIR, projectId);
  const target = path.normalize(path.join(dir, filePart));
  if (!target.startsWith(dir + path.sep)) {
    sendJson(res, 403, { ok: false, error: 'Acesso negado' });
    return;
  }
  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error('nao e arquivo');
    const data = await readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
    const range = String(req.headers.range || '');
    if (range.startsWith('bytes=')) {
      const [startText, endText] = range.slice(6).split('-');
      const start = Math.max(0, Number(startText) || 0);
      const end = endText ? Math.min(data.length - 1, Number(endText)) : data.length - 1;
      if (start > end || start >= data.length) {
        res.writeHead(416, { 'Content-Range': `bytes */${data.length}` });
        res.end();
        return;
      }
      const chunk = data.subarray(start, end + 1);
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Length': chunk.length,
        'Content-Range': `bytes ${start}-${end}/${data.length}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : chunk);
      return;
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    sendJson(res, 404, { ok: false, error: 'Arquivo nao encontrado' });
  }
}

async function handleMcp(req, res) {
  const token = await getToken();
  const header = String(req.headers.authorization || '');
  const provided = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!provided || provided !== token) {
    sendJson(res, 401, { ok: false, error: 'Token MCP invalido' });
    return;
  }
  const raw = await readBody(req);
  let message;
  try {
    message = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }
  const response = await handleRpc(message);
  if (!response) {
    res.writeHead(204);
    res.end();
    return;
  }
  sendJson(res, 200, response);
}

async function handlePublish(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }
  const result = await publishProject(payload);
  sendJson(res, 200, {
    ok: true,
    projectId: result.brief.projectId,
    dir: result.dir,
    brief: result.brief,
  });
}

async function handlePublishVideo(req, res, url) {
  const projectId = url.searchParams.get('project');
  if (!projectId) {
    sendJson(res, 400, { ok: false, error: 'Projeto nao informado' });
    return;
  }
  const raw = await readBody(req);
  const result = await saveVideo(
    projectId,
    raw,
    req.headers['content-type'] || 'video/mp4',
    req.headers['x-file-name'] ? decodeURIComponent(String(req.headers['x-file-name'])) : 'video.mp4',
  );
  sendJson(res, 200, {
    ok: true,
    projectId: result.brief.projectId,
    sha256: result.sha256,
    video: result.brief.video,
  });
}

async function handlePublishReference(req, res, url) {
  const projectId = url.searchParams.get('project');
  if (!projectId) {
    sendJson(res, 400, { ok: false, error: 'Projeto nao informado' });
    return;
  }
  const raw = await readBody(req);
  const result = await saveReferenceVideo(
    projectId,
    raw,
    req.headers['content-type'] || 'video/mp4',
    req.headers['x-file-name'] ? decodeURIComponent(String(req.headers['x-file-name'])) : 'referencia.mp4',
  );
  sendJson(res, 200, { ok: true, projectId: result.brief.projectId, sha256: result.sha256 });
}

async function handleReferenceTrim(req, res) {
  const raw = await readBody(req);
  const start = Number(req.headers['x-start']) || 0;
  const end = Number(req.headers['x-end']) || 0;
  const result = await trimReferenceVideo(
    raw,
    req.headers['content-type'] || 'video/mp4',
    req.headers['x-file-name'] ? decodeURIComponent(String(req.headers['x-file-name'])) : 'referencia.mp4',
    start,
    end,
  );
  sendJson(res, 200, { ok: true, ...result });
}

async function handleRender(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    sendJson(res, 400, { ok: false, error: 'JSON invalido' });
    return;
  }
  const result = await renderProject(payload?.projectId);
  sendJson(res, 200, { ok: true, ...result });
}

async function readJsonBody(req) {
  const raw = await readBody(req);
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    throw Object.assign(new Error('JSON invalido'), { status: 400 });
  }
}

async function handleStoryboardPublish(req, res) {
  const payload = await readJsonBody(req);
  const result = await publishStoryboard(payload);
  sendJson(res, 200, {
    ok: true,
    projectId: result.brief.projectId,
    dir: result.dir,
    brief: result.brief,
  });
}

async function handleStoryboardAuto(req, res, kind) {
  const payload = await readJsonBody(req);
  let result;
  if (kind === 'plan') result = await autoPlan(payload.projectId, payload);
  else if (kind === 'sketches') result = await autoSketches(payload.projectId, payload);
  else if (kind === 'style') result = await autoStyle(payload.projectId, payload);
  else throw Object.assign(new Error('Acao automatica invalida'), { status: 400 });
  sendJson(res, 200, { ok: true, ...result });
}

function requireLocal(req, res) {
  if (!isLoopback(req)) {
    sendJson(res, 403, { ok: false, error: 'O Curador só funciona neste computador' });
    return false;
  }
  return true;
}

async function handleCuradorFile(req, res, url) {
  const dir = url.searchParams.get('dir');
  const rel = url.searchParams.get('rel');
  const { target, info } = await resolveBoardFile(dir, rel);
  const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
  const size = info.size;
  let start = 0;
  let end = size - 1;
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      if (match[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      } else start = Math.max(0, size - Number(match[2]));
    }
    if (!match || start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      res.end();
      return;
    }
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  res.writeHead(range ? 206 : 200, {
    'Content-Type': type,
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD' || !size) return res.end();
  try {
    await pipeline(createReadStream(target, { start, end }), res);
  } catch (err) {
    if (!res.destroyed) throw err;
  }
}


async function handleCuradorOpenFolder(req, res) {
  const payload = await readJsonBody(req);
  const dir = assertBoardDir(payload?.dir);
  const info = await stat(dir).catch(() => null);
  if (!info || !info.isDirectory()) {
    sendJson(res, 404, { ok: false, error: 'Pasta não encontrada' });
    return;
  }
  revealFolder(dir, (error) => {
    if (error) sendJson(res, 500, { ok: false, error: error.message, dir });
    else sendJson(res, 200, { ok: true, dir });
  });
}

async function handleSettings(req, res, url) {
  if (url.pathname === '/api/settings/openai/test' && req.method === 'POST') {
    const result = await testOpenAI();
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (req.method === 'GET') {
    sendJson(res, 200, { ok: true, ...(await publicSettings()) });
    return;
  }
  if (req.method === 'POST') {
    const payload = await readJsonBody(req);
    await saveSettings(payload);
    sendJson(res, 200, { ok: true, ...(await publicSettings()) });
    return;
  }
  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Metodo nao permitido');
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;

  if (pathname === '/api/ping') {
    sendJson(res, 200, {
      ok: true,
      app: 'Nex-Frame',
      exports: EXPORTS_DIR,
      bridge: BRIDGE_DIR,
      host: HOST,
      port: listeningPort,
      lan: lanUrls(listeningPort),
    });
    return;
  }
  if (pathname === '/api/mcp-info' && req.method === 'GET') {
    const origin = `http://${req.headers.host || `127.0.0.1:${listeningPort}`}`;
    const info = mcpInfo(listeningPort, origin);
    const token = isLoopback(req) ? await getToken() : '';
    const config = {
      mcpServers: {
        'nex-frame': {
          command: info.node,
          args: [info.server],
        },
      },
    };
    sendJson(res, 200, {
      ok: true,
      ...info,
      bridge: BRIDGE_DIR,
      token,
      config,
      http: token ? { endpoint: info.endpoint, token } : null,
    });
    return;
  }
  if (pathname === '/api/shutdown' && req.method === 'POST') {
    if (!isLoopback(req)) {
      sendJson(res, 403, { ok: false, error: 'Somente local' });
      return;
    }
    sendJson(res, 200, { ok: true });
    setTimeout(() => process.exit(0), 80);
    return;
  }
  if (pathname === '/api/publish' && req.method === 'POST') {
    await handlePublish(req, res);
    return;
  }
  if (pathname === '/api/publish-video' && req.method === 'POST') {
    await handlePublishVideo(req, res, url);
    return;
  }
  if (pathname === '/api/publish-reference' && req.method === 'POST') {
    await handlePublishReference(req, res, url);
    return;
  }
  if (pathname === '/api/reference-trim' && req.method === 'POST') {
    await handleReferenceTrim(req, res);
    return;
  }
  if (pathname === '/api/render' && req.method === 'POST') {
    await handleRender(req, res);
    return;
  }
  if (pathname === '/api/brief' && req.method === 'GET') {
    const brief = await readBrief(url.searchParams.get('project'));
    if (brief) sendJson(res, 200, { ok: true, brief, dir: path.join(BRIDGE_DIR, brief.projectId) });
    else sendJson(res, 404, { ok: false, error: 'Brief nao encontrado' });
    return;
  }
  if (pathname === '/api/projects' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, projects: await listProjects() });
    return;
  }
  if (pathname === '/api/storyboard/publish' && req.method === 'POST') {
    await handleStoryboardPublish(req, res);
    return;
  }
  if (pathname === '/api/storyboard/brief' && req.method === 'GET') {
    const brief = await readStoryboard(url.searchParams.get('project'));
    if (brief) sendJson(res, 200, { ok: true, brief, dir: path.join(BRIDGE_DIR, 'storyboards', brief.projectId) });
    else sendJson(res, 404, { ok: false, error: 'Storyboard nao encontrado' });
    return;
  }
  if (pathname === '/api/storyboard/list' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, projects: await listStoryboards() });
    return;
  }
  if (pathname === '/api/storyboard/update-frame' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    const result = await updateStoryboardFrame(payload.projectId, payload);
    sendJson(res, 200, { ok: true, frame: result.frame });
    return;
  }
  if (pathname === '/api/storyboard/add-frame' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    const result = await addStoryboardFrame(payload.projectId, payload);
    sendJson(res, 200, { ok: true, frame: result.frame, brief: result.brief });
    return;
  }
  if (pathname === '/api/storyboard/auto/plan' && req.method === 'POST') {
    await handleStoryboardAuto(req, res, 'plan');
    return;
  }
  if (pathname === '/api/storyboard/auto/sketches' && req.method === 'POST') {
    await handleStoryboardAuto(req, res, 'sketches');
    return;
  }
  if (pathname === '/api/storyboard/auto/style' && req.method === 'POST') {
    await handleStoryboardAuto(req, res, 'style');
    return;
  }
  if (pathname === '/api/storyboard/cost' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      ...storyboardCost(url.searchParams.get('frames'), url.searchParams.get('quality') || 'low'),
    });
    return;
  }
  if (pathname === '/api/settings' || pathname === '/api/settings/openai/test') {
    await handleSettings(req, res, url);
    return;
  }
  if (pathname === '/mcp' && req.method === 'POST') {
    await handleMcp(req, res);
    return;
  }
  if (pathname.startsWith('/api/bridge/') && (req.method === 'GET' || req.method === 'HEAD')) {
    await serveBridge(req, res, pathname);
    return;
  }
  if (pathname === '/api/export' && req.method === 'POST') {
    await handleExport(req, res);
    return;
  }
  if (pathname === '/api/export-image' && req.method === 'POST') {
    await handleExportImage(req, res);
    return;
  }
  if (pathname === '/api/open-folder' && req.method === 'POST') {
    await handleOpenFolder(req, res);
    return;
  }
  if (pathname === '/api/download' && (req.method === 'GET' || req.method === 'HEAD')) {
    await handleDownload(req, res, url);
    return;
  }
  if (pathname.startsWith('/api/curador/') && req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
    sendJson(res, 403, { ok: false, error: 'Abra o Curador neste computador.' });
    return;
  }
  if (pathname === '/api/curador/tools' && req.method === 'GET') {
    if (!requireLocal(req, res)) return;
    sendJson(res, 200, { ok: true, skills: await listSkills(), voice: await voiceAvailable() });
    return;
  }
  if (['/api/curador/clip', '/api/curador/transcribe'].includes(pathname) && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = pathname.endsWith('/clip') ? await cutClip(payload) : await transcribe(payload);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }

  if (pathname === '/api/curador/info' && req.method === 'GET') {
    if (!requireLocal(req, res)) return;
    sendJson(res, 200, { ok: true, ...curadorInfo });
    return;
  }
  if (pathname === '/api/curador/boards' && req.method === 'GET') {
    if (!requireLocal(req, res)) return;
    sendJson(res, 200, { ok: true, ...(await listCuradorBoards()) });
    return;
  }
  if (pathname === '/api/curador/board' && req.method === 'GET') {
    if (!requireLocal(req, res)) return;
    const dir = url.searchParams.get('dir') || '';
    const board = await readCuradorBoard(dir);
    sendJson(res, 200, { ok: true, board, inventory: await curadorInventory(dir) });
    return;
  }
  if (pathname === '/api/curador/inventory' && req.method === 'GET') {
    if (!requireLocal(req, res)) return;
    const dir = url.searchParams.get('dir') || '';
    sendJson(res, 200, { ok: true, files: await curadorInventory(dir) });
    return;
  }
  if (pathname === '/api/curador/file' && (req.method === 'GET' || req.method === 'HEAD')) {
    if (!requireLocal(req, res)) return;
    await handleCuradorFile(req, res, url);
    return;
  }
  if (pathname === '/api/curador/create' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await createCuradorBoard(payload);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/open' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await openCuradorBoard(payload);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/save' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const board = await saveCuradorBoard(payload?.dir, payload?.board);
    sendJson(res, 200, { ok: true, board, inventory: await curadorInventory(payload?.dir) });
    return;
  }
  if (pathname === '/api/curador/import-uploads' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await importCuradorUploads(payload?.dir, payload?.files);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/import-paths' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await importCuradorPaths(payload?.dir, payload?.paths);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/upload' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const name = req.headers['x-file-name'] ? decodeURIComponent(String(req.headers['x-file-name'])) : 'arquivo';
    const origin = req.headers['x-origin'] ? decodeURIComponent(String(req.headers['x-origin'])) : 'arraste';
    const result = await importCuradorStream(url.searchParams.get('dir'), name, req, origin);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/pick-files' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await pickCuradorFiles(payload?.dir);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/pick-folder' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const result = await pickCuradorFolder();
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/export' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await exportCuradorPrompt(payload?.dir, payload?.board, payload?.preview);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/delete-file' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    const payload = await readJsonBody(req);
    const result = await deleteBoardFile(payload?.dir, payload?.rel);
    sendJson(res, 200, { ok: true, ...result });
    return;
  }
  if (pathname === '/api/curador/open-folder' && req.method === 'POST') {
    if (!requireLocal(req, res)) return;
    await handleCuradorOpenFolder(req, res);
    return;
  }
  if (pathname === '/api/board' && (req.method === 'GET' || req.method === 'HEAD')) {
    const raw = url.searchParams.get('path');
    if (!raw) {
      sendJson(res, 400, { ok: false, error: 'Caminho do quadro nao informado' });
      return;
    }
    const target = path.resolve(raw);
    if (!target.startsWith(EXPORTS_DIR + path.sep) || path.extname(target).toLowerCase() !== '.html') {
      sendJson(res, 403, { ok: false, error: 'Quadro fora da pasta de exports' });
      return;
    }
    const data = await readFile(target);
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': data.length,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
    return;
  }
  if (pathname === '/api/file' && (req.method === 'GET' || req.method === 'HEAD')) {
    await handleFile(req, res, url);
    return;
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    await serveStatic(req, res, pathname);
    return;
  }
  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Metodo nao permitido');
}

function start(port, tries = 25) {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      handle(req, res).catch((error) => {
        const status = error?.status || 500;
        if (!res.headersSent) sendJson(res, status, { ok: false, error: error.message, code: error.code || '' });
        else res.end();
      });
    });
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE' && tries > 0) {
        resolve(start(port + 1, tries - 1));
      } else {
        reject(error);
      }
    });
    server.listen(port, HOST, () => resolve({ server, port }));
  });
}

await mkdir(EXPORTS_DIR, { recursive: true });
await ensureBridge();
await ensureStoryboards();
const { port } = await start(START_PORT);
listeningPort = port;
const url = `http://127.0.0.1:${port}`;
const lans = lanUrls(port);

console.log('');
console.log('  Nex-Frame');
console.log('  ---------------------------------------------');
console.log(`  Neste PC:  ${url}`);
if (HOST !== '127.0.0.1') {
  if (lans.length) {
    console.log('  Celular/tablet:');
    lans.forEach((entry) => console.log(`    ${entry.url}  (${entry.name})`));
  } else {
    console.log('  Celular/tablet: nenhuma rede local encontrada');
  }
  console.log('  Use apenas em uma rede confiavel.');
}
console.log(`  Arquivos:  ${EXPORTS_DIR}`);
console.log('  Se o celular nao conectar, permita o Node.js no firewall quando o Windows perguntar.');
console.log('  Feche esta janela (ou Ctrl+C) para encerrar.');
console.log('');

if (OPEN_BROWSER) {
  setTimeout(() => {
    const command =
      process.platform === 'win32'
        ? `start "" "${url}"`
        : process.platform === 'darwin'
          ? `open "${url}"`
          : `xdg-open "${url}"`;
    try {
      // o callback evita que uma falha ao abrir o navegador derrube o servidor
      const child = exec(command, () => {});
      child.on('error', () => {});
    } catch {
      console.log(`  Abra manualmente: ${url}`);
    }
  }, 350);
}
