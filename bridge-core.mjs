#!/usr/bin/env node
/**
 * Nex-Frame Bridge — nucleo compartilhado.
 *
 * Um "Brief" por projeto/video, com identificacao pelo SHA-256 do arquivo.
 * O MCP (stdio e HTTP) le esse Brief e expoe ferramentas para a IA.
 * Tudo fica em ./bridge, nada sai do computador sem publicar.
 */
import { createHash, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile, readdir, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  listStoryboards,
  readStoryboard,
  setStoryboardPlan,
  addStoryboardFrame,
  updateStoryboardFrame,
  getStoryboardFrame,
  getStoryboardStyle,
  autoPlan,
  autoSketches,
  autoStyle,
  storyboardCost,
} from './storyboard-core.mjs';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const BRIDGE_DIR = path.join(ROOT, 'bridge');
const TOKEN_FILE = path.join(BRIDGE_DIR, '.mcp-token');
const SERVER_FILE = path.join(ROOT, 'mcp-server.mjs');
const SCHEMA = 'nexframe.brief.v1';

function safeId(value) {
  const clean = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 90);
  return clean || 'projeto';
}

function projectDir(projectId) {
  return path.join(BRIDGE_DIR, safeId(projectId));
}

function projectUrl(projectId, relative) {
  const parts = String(relative || '')
    .split(/[\\/]+/)
    .filter(Boolean)
    .map((part) => encodeURIComponent(part));
  return `/api/bridge/${encodeURIComponent(safeId(projectId))}/${parts.join('/')}`;
}

function nowIso() {
  return new Date().toISOString();
}

function decodeDataUrl(value) {
  const text = String(value || '');
  const match = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(text);
  if (!match) return null;
  const mime = match[1] || 'application/octet-stream';
  try {
    const buffer = match[2]
      ? Buffer.from(match[3], 'base64')
      : Buffer.from(decodeURIComponent(match[3]), 'utf8');
    return { mime, buffer };
  } catch {
    return null;
  }
}

function extensionFor(mime, name) {
  const byMime = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/x-matroska': 'mkv',
  };
  if (byMime[mime]) return byMime[mime];
  const ext = path.extname(String(name || '')).replace(/^\./, '').toLowerCase();
  if (/^[a-z0-9]{2,5}$/.test(ext)) return ext;
  return 'bin';
}

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  return (
    {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
      '.mkv': 'video/x-matroska',
      '.json': 'application/json',
      '.md': 'text/markdown; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
    }[ext] || 'application/octet-stream'
  );
}

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

export async function ensureBridge() {
  await ensureDir(BRIDGE_DIR);
  try {
    await readFile(TOKEN_FILE, 'utf8');
  } catch {
    await writeFile(TOKEN_FILE, randomBytes(24).toString('hex'), 'utf8');
  }
}

export async function getToken() {
  await ensureBridge();
  return (await readFile(TOKEN_FILE, 'utf8')).trim();
}

export async function readBrief(projectId) {
  if (!projectId) return null;
  try {
    const raw = await readFile(path.join(projectDir(projectId), 'brief.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function listProjects() {
  await ensureBridge();
  const entries = await readdir(BRIDGE_DIR, { withFileTypes: true }).catch(() => []);
  const projects = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const brief = await readBrief(entry.name);
    if (!brief) continue;
    projects.push({
      projectId: brief.projectId,
      video: brief.video?.name || '',
      duration: brief.video?.duration || 0,
      points: Array.isArray(brief.points) ? brief.points.length : 0,
      ranges: Array.isArray(brief.points) ? brief.points.filter((point) => point.kind === 'range').length : 0,
      audioRefs: Array.isArray(brief.points)
        ? brief.points.reduce((total, point) => total + (Array.isArray(point.audioRefs) ? point.audioRefs.length : 0), 0)
        : 0,
      audio: Array.isArray(brief.audio) ? brief.audio.length : 0,
      sha256: brief.video?.sha256 || '',
      updatedAt: brief.updatedAt || '',
    });
  }
  projects.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return projects;
}

async function saveDataAsset(dir, relative, dataUrl) {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded || !decoded.buffer.length) return null;
  const target = path.join(dir, relative);
  await ensureDir(path.dirname(target));
  await writeFile(target, decoded.buffer);
  return {
    relative: relative.split(path.sep).join('/'),
    mime: decoded.mime,
    bytes: decoded.buffer.length,
    sha256: createHash('sha256').update(decoded.buffer).digest('hex'),
  };
}

function timecode(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1000);
  const base = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
  return hours > 0 ? `${hours}:${base}` : base;
}

/**
 * Publica o Brief + frames/referencias/audios.
 * O video em si sobe separado (saveVideo) para nao pesar o JSON.
 */
export async function publishProject(meta) {
  await ensureBridge();
  const projectId = safeId(meta?.projectId);
  const dir = projectDir(projectId);
  const previous = await readBrief(projectId);
  await ensureDir(dir);

  for (const sub of ['frames', 'refs', 'audio']) {
    await rm(path.join(dir, sub), { recursive: true, force: true });
    await ensureDir(path.join(dir, sub));
  }

  const inputPoints = Array.isArray(meta?.points) ? meta.points.slice() : [];
  inputPoints.sort((a, b) => Number(a.time || 0) - Number(b.time || 0) || String(a.id || '').localeCompare(String(b.id || '')));

  const points = [];
  for (let index = 0; index < inputPoints.length; index += 1) {
    const input = inputPoints[index];
    const id = safeId(input.id || `p${index + 1}`);
    const prefix = `${String(index + 1).padStart(2, '0')}-${id}`;
    const frameSource = input.annotated || input.frame || '';
    const savedFrame = await saveDataAsset(dir, path.join('frames', `${prefix}.png`), frameSource);
    const refs = [];
    const inputRefs = Array.isArray(input.refs) ? input.refs : [];
    for (let refIndex = 0; refIndex < inputRefs.length; refIndex += 1) {
      const saved = await saveDataAsset(dir, path.join('refs', `${prefix}-${String.fromCharCode(97 + refIndex)}.png`), inputRefs[refIndex]);
      if (saved) {
        const info = Array.isArray(input.refInfo) ? input.refInfo[refIndex] : null;
        refs.push({
          file: saved.relative,
          url: projectUrl(projectId, saved.relative),
          name: String(info?.name || ''),
          type: String(info?.type || 'image/png'),
          size: Number(info?.size) || saved.bytes,
        });
      }
    }

    let referenceVideo = null;
    if (input.referenceVideo && input.referenceVideo.dataUrl) {
      const saved = await saveDataAsset(dir, path.join('refs', `${prefix}-video.mp4`), input.referenceVideo.dataUrl);
      if (saved) {
        referenceVideo = {
          kind: 'video',
          name: String(input.referenceVideo.name || 'referencia'),
          file: saved.relative,
          path: path.join(dir, saved.relative),
          url: projectUrl(projectId, saved.relative),
          sha256: saved.sha256,
          size: saved.bytes,
          mime: input.referenceVideo.mime || 'video/mp4',
          start: Number(input.referenceVideo.start) || 0,
          end: Number(input.referenceVideo.end) || 0,
          duration: Number(input.referenceVideo.duration) || 0,
          note: String(input.referenceVideo.note || '').trim(),
        };
      }
    }

    const rangeFrames = [];
    const inputRangeFrames = Array.isArray(input.rangeFrames) ? input.rangeFrames : [];
    for (let frameIndex = 0; frameIndex < inputRangeFrames.length; frameIndex += 1) {
      const item = inputRangeFrames[frameIndex];
      const decoded = decodeDataUrl(item && item.data);
      if (!decoded) continue;
      const label = ['a', 'm', 'b'][frameIndex] || String(frameIndex + 1);
      const ext = extensionFor(decoded.mime, 'quadro.jpg');
      const saved = await saveDataAsset(dir, path.join('frames', 'trechos', `${prefix}-${label}.${ext}`), item.data);
      if (!saved) continue;
      rangeFrames.push({
        label,
        time: Number(item.t) || 0,
        timecode: timecode(item.t),
        file: saved.relative,
        path: path.join(dir, saved.relative),
        url: projectUrl(projectId, saved.relative),
        sha256: saved.sha256,
      });
    }

    const audioRefs = [];
    const inputAudioRefs = Array.isArray(input.audioRefs) ? input.audioRefs : [];
    for (let audioIndex = 0; audioIndex < inputAudioRefs.length; audioIndex += 1) {
      const item = inputAudioRefs[audioIndex];
      const decoded = decodeDataUrl(item && item.data);
      if (!decoded) continue;
      const ext = extensionFor(decoded.mime, item.name);
      const saved = await saveDataAsset(
        dir,
        path.join('refs', 'audio', `${prefix}-audio-${String(audioIndex + 1).padStart(2, '0')}.${ext}`),
        item.data,
      );
      if (!saved) continue;
      audioRefs.push({
        kind: 'audio',
        name: String(item.name || `audio-${audioIndex + 1}`),
        file: saved.relative,
        path: path.join(dir, saved.relative),
        url: projectUrl(projectId, saved.relative),
        sha256: saved.sha256,
        size: Number(item.size) || saved.bytes,
        mime: decoded.mime,
        duration: Number(item.duration) || 0,
        note: String(item.note || '').trim(),
      });
    }

    const kind = input.kind === 'range' ? 'range' : 'frame';
    const start = kind === 'range' ? Math.max(0, Number(input.start != null ? input.start : input.time) || 0) : null;
    const end = kind === 'range' ? Math.max(Number(input.end) || start || 0, start || 0) : null;

    points.push({
      id,
      kind,
      time: Math.round((Number(input.time) || 0) * 1000) / 1000,
      timecode: timecode(input.time),
      start: start === null ? null : Math.round(start * 1000) / 1000,
      end: end === null ? null : Math.round(end * 1000) / 1000,
      duration: kind === 'range' ? Math.round(Math.max(0, (end || 0) - (start || 0)) * 1000) / 1000 : null,
      frameTime: Math.round((Number(input.frameTime != null ? input.frameTime : input.time) || 0) * 1000) / 1000,
      intent: input.intent === 'keep' ? 'keep' : 'fix',
      note: String(input.note || input.text || '').trim(),
      frame: savedFrame ? savedFrame.relative : null,
      framePath: savedFrame ? path.join(dir, savedFrame.relative) : null,
      frameSha256: savedFrame ? savedFrame.sha256 : null,
      frameUrl: savedFrame ? projectUrl(projectId, savedFrame.relative) : null,
      rangeFrames,
      refs,
      audioRefs,
      referenceVideo,
      strokes: Array.isArray(input.strokes) ? input.strokes : [],
      createdAt: input.createdAt || null,
    });
  }

  const inputAudio = Array.isArray(meta?.audio) ? meta.audio : [];
  const audio = [];
  for (let index = 0; index < inputAudio.length; index += 1) {
    const input = inputAudio[index];
    const id = safeId(input.id || `a${index + 1}`);
    const start = Math.max(0, Number(input.start) || 0);
    const end = Math.max(start + 0.05, Number(input.end) || start + 0.05);
    const decoded = decodeDataUrl(input.data);
    let saved = null;
    if (decoded) {
      const ext = extensionFor(decoded.mime, input.name);
      saved = await saveDataAsset(dir, path.join('audio', `${String(index + 1).padStart(2, '0')}-${id}.${ext}`), input.data);
    }
    audio.push({
      id,
      name: String(input.name || `audio-${index + 1}`),
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      volume: Math.max(0, Math.min(2, Number(input.volume) || 1)),
      fadeIn: Math.max(0, Number(input.fadeIn) || 0),
      fadeOut: Math.max(0, Number(input.fadeOut) || 0),
      file: saved ? saved.relative : null,
      url: saved ? projectUrl(projectId, saved.relative) : null,
    });
  }

  const inputRefs = Array.isArray(meta?.references) ? meta.references : [];
  const references = inputRefs.map((ref) => ({
    kind: ref.kind || 'video',
    name: String(ref.name || 'referencia'),
    file: ref.file || null,
    url: ref.file ? projectUrl(projectId, ref.file) : null,
  }));

  const video = {
    name: String(meta?.video?.name || 'video'),
    size: Number(meta?.video?.size) || 0,
    mime: String(meta?.video?.mime || meta?.video?.type || ''),
    duration: Number(meta?.video?.duration) || 0,
    width: Number(meta?.video?.width) || 0,
    height: Number(meta?.video?.height) || 0,
    sha256: previous?.video?.sha256 || '',
    file: previous?.video?.file || null,
    path: previous?.video?.path || null,
    url: previous?.video?.file ? projectUrl(projectId, previous.video.file) : null,
  };

  const brief = {
    schema: SCHEMA,
    projectId,
    createdAt: previous?.createdAt || nowIso(),
    updatedAt: nowIso(),
    video,
    points,
    audio,
    references,
    prompt: String(meta?.prompt || ''),
    stats: {
      points: points.length,
      ranges: points.filter((point) => point.kind === 'range').length,
      audioRefs: points.reduce((total, point) => total + (point.audioRefs?.length || 0), 0),
      audio: audio.length,
      duration: video.duration,
    },
  };

  await writeFile(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return { brief, dir };
}

export async function saveVideo(projectId, buffer, mime, originalName) {
  const brief = await readBrief(projectId);
  if (!brief) throw new Error('Projeto nao publicado');
  if (!buffer || !buffer.length) throw new Error('Video vazio');
  const dir = projectDir(projectId);
  const ext = extensionFor(mime, originalName);
  const file = `source.${ext}`;
  await writeFile(path.join(dir, file), buffer);
  const hash = createHash('sha256').update(buffer).digest('hex');
  brief.video = {
    ...brief.video,
    name: originalName || brief.video.name,
    size: buffer.length,
    mime: mime || brief.video.mime,
    sha256: hash,
    file,
    path: path.join(dir, file),
    url: projectUrl(projectId, file),
  };
  brief.updatedAt = nowIso();
  await writeFile(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return { brief, sha256: hash };
}

export async function saveReferenceVideo(projectId, buffer, mime, originalName) {
  const brief = await readBrief(projectId);
  if (!brief) throw new Error('Projeto nao publicado');
  if (!buffer || !buffer.length) throw new Error('Referencia vazia');
  const dir = projectDir(projectId);
  const ext = extensionFor(mime, originalName);
  const file = `reference.${ext}`;
  await writeFile(path.join(dir, file), buffer);
  const hash = createHash('sha256').update(buffer).digest('hex');
  brief.references = (brief.references || []).filter((ref) => ref.kind !== 'video');
  brief.references.push({
    kind: 'video',
    name: originalName || 'referencia',
    file,
    url: projectUrl(projectId, file),
    sha256: hash,
    size: buffer.length,
  });
  brief.updatedAt = nowIso();
  await writeFile(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return { brief, sha256: hash };
}

/**
 * Corta um trecho curto de um video de referencia e devolve SOMENTE o trecho
 * como data URL. O arquivo original nao e armazenado em lugar nenhum.
 * Limite duro: 30 s e 200 MB, para nao virar banco de video.
 */
export async function trimReferenceVideo(buffer, mime, originalName, start, end) {
  if (!buffer || !buffer.length) throw new Error('Video de referencia vazio');
  if (buffer.length > 200 * 1024 * 1024) {
    throw Object.assign(new Error('Video de referencia muito grande (maximo 200 MB)'), { status: 413 });
  }
  const from = Math.max(0, Number(start) || 0);
  const to = Math.max(0, Number(end) || 0);
  const duration = to - from;
  if (!(duration >= 0.5)) {
    throw Object.assign(new Error('O trecho precisa ter pelo menos 0,5 s'), { status: 400 });
  }
  if (duration > 30) {
    throw Object.assign(new Error('O trecho de referencia pode ter no maximo 30 s'), { status: 400 });
  }

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'nexframe-ref-'));
  const ext = extensionFor(mime, originalName);
  const input = path.join(tempDir, `source.${ext}`);
  const output = path.join(tempDir, 'trecho.mp4');
  try {
    await writeFile(input, buffer);
    await run('ffmpeg', [
      '-y',
      '-i', input,
      '-ss', String(from),
      '-t', String(duration),
      '-map', '0:v:0',
      '-map', '0:a?',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '21',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      output,
    ], 120000);
    const clip = await readFile(output);
    if (!clip.length) throw new Error('Nao consegui gerar o trecho');
    const sha256 = createHash('sha256').update(clip).digest('hex');
    return {
      dataUrl: `data:video/mp4;base64,${clip.toString('base64')}`,
      mime: 'video/mp4',
      file: 'trecho.mp4',
      name: originalName || 'referencia',
      start: Math.round(from * 100) / 100,
      end: Math.round(to * 100) / 100,
      duration: Math.round(duration * 100) / 100,
      sha256,
      size: clip.length,
    };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

function run(command, args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        reject(Object.assign(error, { stdout, stderr }));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

async function hasAudioStream(file) {
  try {
    const { stdout } = await run('ffprobe', [
      '-v', 'error',
      '-select_streams', 'a',
      '-show_entries', 'stream=index',
      '-of', 'csv=p=0',
      file,
    ], 30000);
    return String(stdout || '').trim().length > 0;
  } catch {
    return false;
  }
}

/**
 * Renderiza a trilha sobre o video inteiro (cortes visuais ficam no plano da IA).
 * Se o video tiver audio proprio, ele e misturado com a musica.
 */
export async function renderProject(projectId) {
  const brief = await readBrief(projectId);
  if (!brief) throw new Error('Projeto nao publicado');
  const source = brief.video?.path;
  if (!source) throw new Error('Video ainda nao publicado');
  const audioItems = (brief.audio || []).filter((item) => item.file);
  if (!audioItems.length) throw new Error('Nenhuma trilha publicada');

  const dir = projectDir(projectId);
  const rendersDir = path.join(dir, 'renders');
  await ensureDir(rendersDir);
  const output = path.join(rendersDir, `trilha-${Date.now()}.mp4`);

  const sourceHasAudio = await hasAudioStream(source);
  const sourceExt = path.extname(source).toLowerCase();
  const copyVideo = ['.mp4', '.m4v', '.mov'].includes(sourceExt);
  const args = ['-y', '-i', source];
  for (const item of audioItems) args.push('-i', path.join(dir, item.file));

  const filters = [];
  audioItems.forEach((item, index) => {
    const duration = Math.max(0.05, item.end - item.start);
    const volume = Math.max(0, Math.min(2, item.volume || 1));
    const start = Math.max(0, item.start);
    let chain = `[${index + 1}:a]atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${volume.toFixed(3)}`;
    if (item.fadeIn > 0) chain += `,afade=t=in:st=0:d=${Number(item.fadeIn).toFixed(3)}`;
    if (item.fadeOut > 0) {
      const outStart = Math.max(0, duration - Number(item.fadeOut));
      chain += `,afade=t=out:st=${outStart.toFixed(3)}:d=${Number(item.fadeOut).toFixed(3)}`;
    }
    chain += `,adelay=${Math.round(start * 1000)}:all=1[m${index}]`;
    filters.push(chain);
  });

  const mixInputs = audioItems.map((_, index) => `[m${index}]`).join('');
  if (sourceHasAudio) {
    filters.push('[0:a]anull[base]');
    filters.push(`[base]${mixInputs}amix=inputs=${audioItems.length + 1}:duration=first:dropout_transition=0[aout]`);
  } else {
    filters.push(`${mixInputs}amix=inputs=${audioItems.length}:duration=longest:dropout_transition=0[aout]`);
  }

  args.push(
    '-filter_complex', filters.join(';'),
    '-map', '0:v',
    '-map', '[aout]',
  );
  if (copyVideo) {
    args.push('-c:v', 'copy');
  } else {
    // WebM/VP8/VP9 e MKV nao entram em MP4 por copia; recodifica para H.264.
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p');
  }
  args.push(
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    output,
  );

  await run('ffmpeg', args, 20 * 60 * 1000);
  const file = path.relative(dir, output).split(path.sep).join('/');
  brief.renders = Array.isArray(brief.renders) ? brief.renders : [];
  brief.renders.unshift({
    file,
    url: projectUrl(projectId, file),
    createdAt: nowIso(),
    kind: 'audio-mix',
  });
  brief.renders = brief.renders.slice(0, 20);
  brief.updatedAt = nowIso();
  await writeFile(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return {
    file,
    path: output,
    url: projectUrl(projectId, file),
    sourceHasAudio,
  };
}

/* ---------------------------------------------------------
   MCP
   --------------------------------------------------------- */

const TOOLS = [
  {
    name: 'nexframe_list_projects',
    description: 'Lista os projetos publicados no Nex-Frame (video, pontos, trilha, hash).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'nexframe_get_brief',
    description: 'Le o Brief completo de um projeto: video, timecodes, observacoes, frames, referencias, trilha e prompt.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string', description: 'ID do projeto retornado por nexframe_list_projects.' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_get_frame',
    description: 'Retorna a imagem anotada de um ponto do Brief, para a IA ver exatamente o ajuste.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pointId: { type: 'string', description: 'ID do ponto no Brief.' },
      },
      required: ['projectId', 'pointId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_get_range_frames',
    description: 'Retorna os quadros de inicio, meio e fim de um ponto de TRECHO A-B (kind "range"), com caminho, URL e SHA-256 de cada quadro. Use para entender o movimento do trecho antes de altera-lo.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pointId: { type: 'string', description: 'ID do ponto de trecho no Brief.' },
      },
      required: ['projectId', 'pointId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_get_audio_reference',
    description: 'Retorna os audios de referencia (background) de um ponto: nome, caminho local, URL, SHA-256, duracao e observacao. Use como referencia de trilha/ambiencia do ponto.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pointId: { type: 'string' },
      },
      required: ['projectId', 'pointId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_get_video',
    description: 'Retorna o caminho local, a URL e o SHA-256 do video do projeto. O hash garante que e o video certo.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_get_reference_video',
    description: 'Retorna o caminho local, URL, SHA-256 e o trecho A-B do video de referencia de um ponto de feedback. Use o trecho para copiar efeitos (movimento, corte, transicao, cor, ritmo), nao o conteudo.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pointId: { type: 'string' },
      },
      required: ['projectId', 'pointId'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_save_edit_plan',
    description: 'Salva o plano de edicao (EDL/JSON) proposto pela IA dentro do projeto, para o renderizador ou o modelo de video.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        plan: { type: 'object', description: 'Plano de edicao em JSON.' },
      },
      required: ['projectId', 'plan'],
      additionalProperties: false,
    },
  },
  {
    name: 'nexframe_render_audio',
    description: 'Renderiza a trilha publicada sobre o video, misturando com o audio original quando existir. Retorna o MP4.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_list_projects',
    description: 'Lista os storyboards publicados no Nex-Frame (video, quadros, estilos).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'storyboard_get_brief',
    description: 'Le o Brief do storyboard: video, formato, modelo, estilos, roteiro (abertura/descricao/CTA) e cada cena com frame real, sketch, styled, script, texto na tela, prompt e caminhos/hashes.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_set_plan',
    description: 'Define/atualiza o roteiro do storyboard: label, start, end, visual, script (fala/narracao), onScreenText, prompt e note, mais hook/caption/cta. Preserva as imagens existentes.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        frames: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              index: { type: 'number' },
              label: { type: 'string' },
              start: { type: 'number' },
              end: { type: 'number' },
              visual: { type: 'string' },
              script: { type: 'string' },
              onScreenText: { type: 'string' },
              prompt: { type: 'string' },
              note: { type: 'string' },
            },
            additionalProperties: true,
          },
        },
        social: {
          type: 'object',
          properties: {
            hook: { type: 'string' },
            caption: { type: 'string' },
            cta: { type: 'string' },
            format: { type: 'string' },
            cadence: { type: 'number' },
          },
          additionalProperties: true,
        },
      },
      required: ['projectId', 'frames'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_add_frame',
    description: 'Adiciona ou substitui a imagem de um quadro (sketch, styled ou real) e seus textos. Aceita imageBase64/data URL ou imagePath local.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        frameId: { type: 'string' },
        index: { type: 'number' },
        kind: { type: 'string', enum: ['sketch', 'styled', 'real'] },
        imageBase64: { type: 'string' },
        imagePath: { type: 'string' },
        prompt: { type: 'string' },
        note: { type: 'string' },
        script: { type: 'string' },
        onScreenText: { type: 'string' },
        label: { type: 'string' },
        start: { type: 'number' },
        end: { type: 'number' },
      },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_update_frame',
    description: 'Atualiza roteiro/fala, texto na tela, prompt, tempo ou imagem ativa de um quadro do storyboard.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        frameId: { type: 'string' },
        prompt: { type: 'string' },
        note: { type: 'string' },
        script: { type: 'string' },
        onScreenText: { type: 'string' },
        label: { type: 'string' },
        start: { type: 'number' },
        end: { type: 'number' },
        active: { type: 'string', enum: ['real', 'sketch', 'styled'] },
      },
      required: ['projectId', 'frameId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_get_frame',
    description: 'Retorna a imagem de um quadro (real/sketch/styled) com caminho e SHA-256.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        frameId: { type: 'string' },
        kind: { type: 'string', enum: ['real', 'sketch', 'styled'] },
      },
      required: ['projectId', 'frameId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_get_style',
    description: 'Retorna as imagens de referencia de estilo do storyboard.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_auto_plan',
    description: 'Modo automatico: analisa as cenas reais com a chave OpenAI configurada e escreve o roteiro do storyboard (abertura/descricao/CTA), respeitando o modelo e o formato do Brief.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, count: { type: 'number' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_auto_sketches',
    description: 'Modo automatico: gera os sketches a lapis de cada cena usando a chave OpenAI configurada.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, count: { type: 'number' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_auto_style',
    description: 'Modo automatico: refaz os sketches no estilo das imagens de referencia usando a chave OpenAI configurada.',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, count: { type: 'number' } },
      required: ['projectId'],
      additionalProperties: false,
    },
  },
  {
    name: 'storyboard_cost',
    description: 'Estimativa de custo do storyboard automatico em USD para N cenas.',
    inputSchema: {
      type: 'object',
      properties: { frames: { type: 'number' }, quality: { type: 'string' } },
      additionalProperties: false,
    },
  },
];

function textContent(text) {
  return { type: 'text', text: String(text) };
}

function toolResult(content, isError = false) {
  return { content: Array.isArray(content) ? content : [textContent(content)], isError };
}

async function callTool(name, args) {
  if (name === 'nexframe_list_projects') {
    const projects = await listProjects();
    return toolResult(JSON.stringify({ projects }, null, 2));
  }

  if (name === 'nexframe_get_brief') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado. Use nexframe_list_projects.', true);
    return toolResult(JSON.stringify(brief, null, 2));
  }

  if (name === 'nexframe_get_video') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    return toolResult(
      JSON.stringify(
        {
          projectId: brief.projectId,
          name: brief.video?.name,
          sha256: brief.video?.sha256,
          path: brief.video?.path,
          url: brief.video?.url,
          duration: brief.video?.duration,
          width: brief.video?.width,
          height: brief.video?.height,
        },
        null,
        2,
      ),
    );
  }

  if (name === 'nexframe_get_reference_video') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    const point = (brief.points || []).find((item) => item.id === args?.pointId);
    if (!point) return toolResult('Ponto nao encontrado.', true);
    const ref = point.referenceVideo;
    if (!ref) return toolResult('Este ponto nao tem video de referencia.', true);
    return toolResult(
      JSON.stringify(
        {
          projectId: brief.projectId,
          pointId: point.id,
          timecode: point.timecode,
          name: ref.name,
          file: ref.file,
          path: ref.path || path.join(projectDir(brief.projectId), ref.file),
          url: ref.url,
          sha256: ref.sha256,
          size: ref.size,
          mime: ref.mime,
          start: ref.start,
          end: ref.end,
          duration: ref.duration,
          note: ref.note,
          instruction:
            'Use este trecho como referencia de EFEITOS (movimento de camera, corte, transicao, ritmo, cor, textura). Nao copie o conteudo do video de referencia para o video principal.',
        },
        null,
        2,
      ),
    );
  }

  if (name === 'nexframe_get_frame') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    const point = (brief.points || []).find((item) => item.id === args?.pointId);
    if (!point || !point.frame) return toolResult('Frame nao encontrado.', true);
    const file = path.join(projectDir(brief.projectId), point.frame);
    const data = await readFile(file);
    return {
      content: [
        textContent(
          `Frame do ponto ${point.id} — ${point.timecode} — ${point.intent === 'keep' ? 'manter' : 'ajustar'}.\n` +
            (point.kind === 'range'
              ? `Este ponto e um TRECHO: ${point.start}s a ${point.end}s (${Number(point.duration || 0).toFixed(1)} s); o frame anotado e de ${Number(point.frameTime || 0).toFixed(2)}s. Use nexframe_get_range_frames para os quadros A/M/B.\n`
              : '') +
            `frame: ${point.frame}\n` +
            `framePath: ${point.framePath || file}\n` +
            `frameSha256: ${point.frameSha256 || 'nao calculado'}\n` +
            `frameUrl: ${point.frameUrl || ''}\n` +
            'A imagem segue abaixo; use esta imagem, nao procure arquivos pelo nome.',
        ),
        { type: 'image', data: data.toString('base64'), mimeType: 'image/png' },
      ],
      isError: false,
    };
  }

  if (name === 'nexframe_get_range_frames') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    const point = (brief.points || []).find((item) => item.id === args?.pointId);
    if (!point) return toolResult('Ponto nao encontrado.', true);
    if (point.kind !== 'range' || !Array.isArray(point.rangeFrames) || !point.rangeFrames.length) {
      return toolResult('Este ponto nao e um trecho A-B com quadros salvos.', true);
    }
    const content = [
      textContent(
        `Quadros do trecho ${timecode(point.start)} a ${timecode(point.end)} (${Number(point.duration || 0).toFixed(1)} s).\n` +
          `frame anotado: ${point.framePath || point.frame}\n` +
          point.rangeFrames
            .map(
              (frame) =>
                `quadro ${frame.label} (${frame.timecode}): ${frame.path} | sha256: ${frame.sha256} | url: ${frame.url}`,
            )
            .join('\n') +
          '\nAs imagens seguem abaixo, na ordem A, M e B. Use-as para entender o movimento do trecho; nao procure arquivos pelo nome.',
      ),
    ];
    for (const frame of point.rangeFrames) {
      const file = path.join(projectDir(brief.projectId), frame.file);
      const data = await readFile(file);
      content.push({ type: 'image', data: data.toString('base64'), mimeType: mimeFor(file) });
    }
    return { content, isError: false };
  }

  if (name === 'nexframe_get_audio_reference') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    const point = (brief.points || []).find((item) => item.id === args?.pointId);
    if (!point) return toolResult('Ponto nao encontrado.', true);
    const refs = Array.isArray(point.audioRefs) ? point.audioRefs : [];
    if (!refs.length) return toolResult('Este ponto nao tem audio de referencia.', true);
    return toolResult(
      JSON.stringify(
        {
          projectId: brief.projectId,
          pointId: point.id,
          kind: point.kind,
          timecode: point.timecode,
          start: point.start,
          end: point.end,
          audioRefs: refs,
          instruction:
            'Use estes audios como referencia de trilha/background do ponto (clima, energia, textura). Quando o ponto for um trecho A-B, aplique a referencia dentro do intervalo; preserve a voz/audio original quando o pedido nao for trocar o som.',
        },
        null,
        2,
      ),
    );
  }

  if (name === 'nexframe_save_edit_plan') {
    const brief = await readBrief(args?.projectId);
    if (!brief) return toolResult('Projeto nao encontrado.', true);
    const dir = projectDir(brief.projectId);
    const editsDir = path.join(dir, 'edits');
    await ensureDir(editsDir);
    const planId = `plan-${Date.now()}`;
    const plan = {
      projectId: brief.projectId,
      videoSha256: brief.video?.sha256 || '',
      createdAt: nowIso(),
      plan: args?.plan || {},
    };
    const file = path.join(editsDir, `${planId}.json`);
    await writeFile(file, JSON.stringify(plan, null, 2), 'utf8');
    return toolResult(
      JSON.stringify(
        {
          ok: true,
          planId,
          file,
          videoSha256: brief.video?.sha256 || '',
          note: 'Plano salvo no projeto. O render visual pode ser feito pelo modelo de video ou por um editor a partir deste JSON.',
        },
        null,
        2,
      ),
    );
  }

  if (name === 'nexframe_render_audio') {
    const result = await renderProject(args?.projectId);
    return toolResult(JSON.stringify({ ok: true, ...result }, null, 2));
  }

  if (name === 'storyboard_list_projects') {
    return toolResult(JSON.stringify({ projects: await listStoryboards() }, null, 2));
  }

  if (name === 'storyboard_get_brief') {
    const brief = await readStoryboard(args?.projectId);
    if (!brief) return toolResult('Storyboard nao encontrado. Use storyboard_list_projects.', true);
    return toolResult(JSON.stringify(brief, null, 2));
  }

  if (name === 'storyboard_set_plan') {
    const brief = await setStoryboardPlan(args?.projectId, args?.frames || [], args?.social);
    return toolResult(JSON.stringify({ ok: true, brief }, null, 2));
  }

  if (name === 'storyboard_add_frame') {
    const result = await addStoryboardFrame(args?.projectId, args || {});
    return toolResult(
      JSON.stringify(
        {
          ok: true,
          frame: result.frame,
          brief: result.brief,
          note: 'Imagem salva no quadro. O app atualiza ao clicar em Atualizar.',
        },
        null,
        2,
      ),
    );
  }

  if (name === 'storyboard_update_frame') {
    const result = await updateStoryboardFrame(args?.projectId, args || {});
    return toolResult(JSON.stringify({ ok: true, frame: result.frame }, null, 2));
  }

  if (name === 'storyboard_get_frame') {
    const result = await getStoryboardFrame(args?.projectId, args?.frameId, args?.kind);
    return {
      content: [
        textContent(
          `Quadro ${result.frame.index} — ${result.frame.label} — ${result.frame.start || 0}s a ${result.frame.end || 0}s.\n` +
            (result.frame.script ? `Roteiro: ${result.frame.script}\n` : '') +
            (result.frame.onScreenText ? `Texto na tela: ${result.frame.onScreenText}\n` : '') +
            `kind: ${result.kind}\n` +
            `framePath: ${result.asset.path}\n` +
            `frameSha256: ${result.asset.sha256}\n` +
            `frameUrl: ${result.asset.url}\n` +
            'A imagem segue abaixo; use esta imagem, nao procure arquivos pelo nome.',
        ),
        { type: 'image', data: result.data.toString('base64'), mimeType: 'image/png' },
      ],
      isError: false,
    };
  }

  if (name === 'storyboard_get_style') {
    const result = await getStoryboardStyle(args?.projectId);
    const content = [
      textContent(
        `Estilos do storyboard ${result.brief.projectId}: ${result.images.length} imagem(ns).\n` +
          result.images.map((item) => `- ${item.style.name}: ${item.style.image.path}`).join('\n') +
          '\nUse estas imagens como referencia de estilo para refazer os quadros.',
      ),
    ];
    for (const item of result.images) {
      content.push({ type: 'image', data: item.data.toString('base64'), mimeType: 'image/png' });
    }
    return { content, isError: false };
  }

  if (name === 'storyboard_auto_plan') {
    const result = await autoPlan(args?.projectId, args || {});
    return toolResult(JSON.stringify({ ok: true, count: result.count, plan: result.plan, brief: result.brief }, null, 2));
  }

  if (name === 'storyboard_auto_sketches') {
    const result = await autoSketches(args?.projectId, args || {});
    return toolResult(JSON.stringify({ ok: true, done: result.done, brief: result.brief }, null, 2));
  }

  if (name === 'storyboard_auto_style') {
    const result = await autoStyle(args?.projectId, args || {});
    return toolResult(JSON.stringify({ ok: true, done: result.done, brief: result.brief }, null, 2));
  }

  if (name === 'storyboard_cost') {
    return toolResult(JSON.stringify(storyboardCost(args?.frames, args?.quality), null, 2));
  }

  return toolResult(`Ferramenta desconhecida: ${name}`, true);
}

export async function handleRpc(message) {
  if (!message || typeof message !== 'object') return null;
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  try {
    if (method === 'initialize') {
      const requested = params?.protocolVersion;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: requested || '2024-11-05',
          capabilities: { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false } },
          serverInfo: { name: 'nex-frame', version: '1.0.0' },
          instructions:
            'Nex-Frame Bridge (editor + storyboard social). Leia o Brief antes de propor qualquer edicao. O video.sha256 identifica o video correto. Editor: cada ponto tem framePath/frameSha256/frameUrl e nexframe_get_frame devolve a imagem; pontos com kind "range" valem para o trecho start-end inteiro e nexframe_get_range_frames devolve os quadros A/M/B; quando houver audioRefs, use nexframe_get_audio_reference e trate o audio como referencia de trilha/background do ponto; quando o ponto tiver referenceVideo, use nexframe_get_reference_video para ler o caminho/URL, o trecho A-B e a observacao, e copie os EFEITOS desse trecho (movimento de camera, corte, transicao, ritmo, cor, textura), nunca o conteudo; use nexframe_save_edit_plan e nexframe_render_audio. Storyboard: o Brief traz video, formato alvo, modelo (settings.preset), estilos, hook/caption/cta e cada cena com script e onScreenText. Se o seu modelo for multimodal, leia as cenas reais com storyboard_get_frame e escreva o roteiro: use storyboard_set_plan com frames (label, start, end, visual, script, onScreenText, prompt, note) e social (hook, caption, cta), preservando o contexto do video, os tempos das cenas reais e o formato alvo. Para imagens use storyboard_add_frame; para estilo, storyboard_get_style. Com a chave OpenAI configurada no app, storyboard_auto_plan/sketches/style geram automaticamente; sem chave, proponha o roteiro e peca as imagens no chat.',
        },
      };
    }

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') return null;
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    }

    if (method === 'tools/call') {
      const result = await callTool(params?.name, params?.arguments || {});
      return { jsonrpc: '2.0', id, result };
    }

    if (method === 'resources/list') {
      const projects = await listProjects();
      const resources = [
        { uri: 'nexframe://projects', name: 'Projetos publicados', mimeType: 'application/json' },
      ];
      for (const project of projects) {
        resources.push({
          uri: `nexframe://projects/${project.projectId}/brief`,
          name: `Brief ${project.projectId}`,
          mimeType: 'application/json',
        });
      }
      return { jsonrpc: '2.0', id, result: { resources } };
    }

    if (method === 'resources/read') {
      const uri = String(params?.uri || '');
      if (uri === 'nexframe://projects') {
        const projects = await listProjects();
        return {
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ projects }, null, 2) }] },
        };
      }
      const match = /^nexframe:\/\/projects\/([^/]+)\/(brief|frame|audio)\/?([^?]*)$/.exec(uri);
      if (!match) return { jsonrpc: '2.0', id, error: { code: -32602, message: 'URI invalida' } };
      const projectId = decodeURIComponent(match[1]);
      const kind = match[2];
      const tail = decodeURIComponent(match[3] || '');
      const brief = await readBrief(projectId);
      if (!brief) return { jsonrpc: '2.0', id, error: { code: -32004, message: 'Projeto nao encontrado' } };
      if (kind === 'brief') {
        return {
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(brief, null, 2) }] },
        };
      }
      if (!tail) return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Arquivo nao informado' } };
      const dir = projectDir(projectId);
      const target = path.normalize(path.join(dir, tail));
      if (!target.startsWith(dir + path.sep)) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Caminho invalido' } };
      }
      const data = await readFile(target);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: mimeFor(target),
              blob: data.toString('base64'),
            },
          ],
        },
      };
    }

    if (isNotification) return null;
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Metodo nao encontrado: ${method}` } };
  } catch (error) {
    if (isNotification) return null;
    return { jsonrpc: '2.0', id, error: { code: -32603, message: error.message || 'Erro interno' } };
  }
}

export function mcpInfo(port, origin) {
  return {
    node: process.execPath,
    server: SERVER_FILE,
    bridge: BRIDGE_DIR,
    endpoint: `${origin || `http://127.0.0.1:${port}`}/mcp`,
    nodeVersion: process.version,
  };
}
