#!/usr/bin/env node
/**
 * Nex-Frame Storyboard — armazenamento, MCP e modo automático OpenAI.
 *
 * O app publica o Storyboard Brief em bridge/storyboards/<id>/.
 * O chat/agente le pelo MCP; o app tambem pode gerar automaticamente
 * quando houver uma chave OpenAI configurada (settings.json).
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const BRIDGE_DIR = path.join(ROOT, 'bridge');
export const STORYBOARDS_DIR = path.join(BRIDGE_DIR, 'storyboards');
export const SETTINGS_FILE = path.join(ROOT, 'settings.json');

const SCHEMA = 'nexframe.storyboard.v1';
const MAX_FRAMES = 30;
const CADENCE_SECONDS = 5;
const DEFAULT_SETTINGS = {
  openai: {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    planModel: 'gpt-4o-mini',
    imageModel: 'gpt-image-2',
    quality: 'low',
    frames: 4,
    size: '1024x1536',
  },
};

// Contexto de cada modelo de vídeo do Storyboard. O app envia settings.preset.
const PRESET_GUIDES = {
  shorts: 'Modelo: YouTube Shorts (vertical). Gancho nos primeiros segundos, uma ideia por cena, ritmo rapido, texto curto na tela e chamada final clara.',
  longo: 'Modelo: video longo no YouTube. Abertura forte que promete o valor do video, secoes/blocos claros, progressao com retencao e chamada final.',
  tutorial: 'Modelo: tutorial passo a passo. Prometa o resultado, numere as etapas, mostre antes/depois e resuma no fim.',
  review: 'Modelo: review de produto. Apresente o produto, mostre detalhes e provas, pontos fortes e ressalvas e recomendacao final.',
  podcast: 'Modelo: podcast/entrevista. Pergunta central, blocos de conversa, melhores falas e o ponto principal no fim.',
  vlog: 'Modelo: vlog. Linha do tempo do dia, momentos espontaneos, cortes de ritmo e chamada para acompanhar.',
};

function safeId(value) {
  const clean = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 90);
  return clean || 'storyboard';
}

function storyboardDir(projectId) {
  return path.join(STORYBOARDS_DIR, safeId(projectId));
}

function storyboardUrl(projectId, relative) {
  const parts = String(relative || '').split(/[\\/]+/).filter(Boolean).map((part) => encodeURIComponent(part));
  return `/api/bridge/storyboards/${encodeURIComponent(safeId(projectId))}/${parts.join('/')}`;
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

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

export async function ensureStoryboards() {
  await ensureDir(STORYBOARDS_DIR);
}

async function saveAsset(dir, relative, dataUrl) {
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded || !decoded.buffer.length) return null;
  const target = path.join(dir, relative);
  await ensureDir(path.dirname(target));
  await writeFile(target, decoded.buffer);
  return {
    relative: relative.split(path.sep).join('/'),
    path: target,
    bytes: decoded.buffer.length,
    sha256: createHash('sha256').update(decoded.buffer).digest('hex'),
  };
}

function assetRecord(projectId, saved) {
  if (!saved) return null;
  return {
    file: saved.relative,
    path: saved.path,
    url: storyboardUrl(projectId, saved.relative),
    sha256: saved.sha256,
    bytes: saved.bytes,
  };
}

export async function readStoryboard(projectId) {
  if (!projectId) return null;
  try {
    return JSON.parse(await readFile(path.join(storyboardDir(projectId), 'brief.json'), 'utf8'));
  } catch {
    return null;
  }
}

export async function listStoryboards() {
  await ensureStoryboards();
  const entries = await readdir(STORYBOARDS_DIR, { withFileTypes: true }).catch(() => []);
  const projects = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const brief = await readStoryboard(entry.name);
    if (!brief) continue;
    projects.push({
      projectId: brief.projectId,
      video: brief.video?.name || '',
      duration: brief.video?.duration || 0,
      frames: Array.isArray(brief.frames) ? brief.frames.length : 0,
      styles: Array.isArray(brief.styles) ? brief.styles.length : 0,
      updatedAt: brief.updatedAt || '',
    });
  }
  projects.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return projects;
}

export async function publishStoryboard(meta) {
  await ensureStoryboards();
  const projectId = safeId(meta?.projectId || 'storyboard');
  const dir = storyboardDir(projectId);
  const previous = await readStoryboard(projectId);
  await ensureDir(dir);
  for (const sub of ['style', 'real', 'sketch', 'styled']) {
    await rm(path.join(dir, sub), { recursive: true, force: true });
    await ensureDir(path.join(dir, sub));
  }

  const inputStyles = Array.isArray(meta?.styles) ? meta.styles : [];
  const styles = [];
  for (let index = 0; index < inputStyles.length; index += 1) {
    const style = inputStyles[index];
    const saved = await saveAsset(dir, path.join('style', `${String(index + 1).padStart(2, '0')}-${safeId(style.id || index)}.png`), style.data);
    if (!saved) continue;
    styles.push({
      id: safeId(style.id || `style${index + 1}`),
      name: String(style.name || `Estilo ${index + 1}`),
      image: assetRecord(projectId, saved),
    });
  }

  const inputFrames = Array.isArray(meta?.frames) ? meta.frames.slice() : [];
  inputFrames.sort((a, b) => Number(a.index || 0) - Number(b.index || 0));
  const frames = [];
  for (const input of inputFrames) {
    const index = Number(input.index || frames.length + 1);
    const id = safeId(input.id || `f${index}`);
    const prefix = `${String(index).padStart(2, '0')}-${id}`;
    const real = await saveAsset(dir, path.join('real', `${prefix}.png`), input.realFrame);
    const sketch = await saveAsset(dir, path.join('sketch', `${prefix}.png`), input.sketch);
    const styled = await saveAsset(dir, path.join('styled', `${prefix}.png`), input.styled);
    frames.push({
      id,
      index,
      start: Number(input.start) || 0,
      end: Number(input.end) || 0,
      label: String(input.label || `Quadro ${index}`),
      prompt: String(input.prompt || ''),
      note: String(input.note || ''),
      script: String(input.script || ''),
      onScreenText: String(input.onScreenText || ''),
      active: input.active === 'styled' ? 'styled' : input.active === 'sketch' ? 'sketch' : 'real',
      real: assetRecord(projectId, real),
      sketch: assetRecord(projectId, sketch),
      styled: assetRecord(projectId, styled),
    });
  }

  const brief = {
    schema: SCHEMA,
    projectId,
    createdAt: previous?.createdAt || nowIso(),
    updatedAt: nowIso(),
    video: {
      name: String(meta?.video?.name || 'video'),
      duration: Number(meta?.video?.duration) || 0,
      width: Number(meta?.video?.width) || 0,
      height: Number(meta?.video?.height) || 0,
    },
    prompt: String(meta?.prompt || ''),
    social: {
      format: String(meta?.social?.format || '9:16'),
      cadence: Number(meta?.social?.cadence) || CADENCE_SECONDS,
      platforms: Array.isArray(meta?.social?.platforms) ? meta.social.platforms : ['Reels', 'TikTok', 'Instagram'],
      hook: String(meta?.social?.hook || ''),
      caption: String(meta?.social?.caption || ''),
      cta: String(meta?.social?.cta || ''),
    },
    styles,
    frames,
    settings: meta?.settings || {},
  };
  await writeFile(path.join(dir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return { brief, dir };
}

async function writeBrief(brief) {
  brief.updatedAt = nowIso();
  await writeFile(path.join(storyboardDir(brief.projectId), 'brief.json'), JSON.stringify(brief, null, 2), 'utf8');
  return brief;
}

function findFrame(brief, frameId, index) {
  return (
    (frameId ? brief.frames.find((frame) => frame.id === frameId) : null) ||
    (index ? brief.frames.find((frame) => Number(frame.index) === Number(index)) : null) ||
    null
  );
}

export async function setStoryboardPlan(projectId, planFrames, social) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const input = Array.isArray(planFrames) ? planFrames : [];
  input.forEach((item, position) => {
    const index = Number(item.index || position + 1);
    const existing = brief.frames.find((frame) => Number(frame.index) === index || (item.id && frame.id === item.id));
    if (existing) {
      existing.label = String(item.label || existing.label || `Quadro ${index}`);
      existing.start = item.start !== undefined ? Number(item.start) || 0 : existing.start;
      existing.end = item.end !== undefined ? Number(item.end) || 0 : existing.end;
      existing.prompt = String(item.prompt || item.visual || existing.prompt || '');
      existing.note = String(item.note || existing.note || '');
      existing.script = String(item.script || existing.script || '');
      existing.onScreenText = String(item.onScreenText || existing.onScreenText || '');
    } else {
      brief.frames.push({
        id: safeId(item.id || `f${index}`),
        index,
        start: Number(item.start) || 0,
        end: Number(item.end) || 0,
        label: String(item.label || `Quadro ${index}`),
        prompt: String(item.prompt || item.visual || ''),
        note: String(item.note || ''),
        script: String(item.script || ''),
        onScreenText: String(item.onScreenText || ''),
        active: 'real',
        real: null,
        sketch: null,
        styled: null,
      });
    }
  });
  brief.frames.sort((a, b) => Number(a.index) - Number(b.index));
  if (social && typeof social === 'object') {
    brief.social = {
      ...(brief.social || {}),
      hook: String(social.hook ?? brief.social?.hook ?? ''),
      caption: String(social.caption ?? brief.social?.caption ?? ''),
      cta: String(social.cta ?? brief.social?.cta ?? ''),
      format: String(social.format ?? brief.social?.format ?? '9:16'),
      cadence: Number(social.cadence) || Number(brief.social?.cadence) || CADENCE_SECONDS,
    };
  }
  await writeBrief(brief);
  return brief;
}

export async function addStoryboardFrame(projectId, input) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const kind = ['sketch', 'styled', 'real'].includes(input?.kind) ? input.kind : 'sketch';
  let frame = findFrame(brief, input?.frameId, input?.index);
  if (!frame) {
    const index = Number(input?.index) || brief.frames.length + 1;
    frame = {
      id: safeId(input?.frameId || `f${index}`),
      index,
      start: Number(input?.start) || 0,
      end: Number(input?.end) || 0,
      label: String(input?.label || `Quadro ${index}`),
      prompt: String(input?.prompt || ''),
      note: String(input?.note || ''),
      active: kind,
      real: null,
      sketch: null,
      styled: null,
    };
    brief.frames.push(frame);
  }
  if (input?.prompt !== undefined) frame.prompt = String(input.prompt);
  if (input?.note !== undefined) frame.note = String(input.note);
  if (input?.script !== undefined) frame.script = String(input.script);
  if (input?.onScreenText !== undefined) frame.onScreenText = String(input.onScreenText);
  if (input?.label !== undefined) frame.label = String(input.label);
  if (input?.start !== undefined) frame.start = Number(input.start) || 0;
  if (input?.end !== undefined) frame.end = Number(input.end) || 0;

  const dir = storyboardDir(projectId);
  let dataUrl = input?.imageDataUrl || '';
  if (!dataUrl && input?.imageBase64) {
    dataUrl = input.imageBase64.startsWith('data:') ? input.imageBase64 : `data:image/png;base64,${input.imageBase64}`;
  }
  if (!dataUrl && input?.imagePath) {
    try {
      const buffer = await readFile(String(input.imagePath));
      dataUrl = `data:image/png;base64,${buffer.toString('base64')}`;
    } catch {
      throw new Error('imagePath nao encontrado');
    }
  }
  const saved = await saveAsset(dir, path.join(kind, `${String(frame.index).padStart(2, '0')}-${frame.id}.png`), dataUrl);
  if (!saved) throw new Error('Imagem do quadro nao informada');
  frame[kind] = assetRecord(projectId, saved);
  frame.active = kind;
  brief.frames.sort((a, b) => Number(a.index) - Number(b.index));
  await writeBrief(brief);
  return { brief, frame };
}

export async function updateStoryboardFrame(projectId, input) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const frame = findFrame(brief, input?.frameId, input?.index);
  if (!frame) throw new Error('Quadro nao encontrado');
  if (input?.prompt !== undefined) frame.prompt = String(input.prompt);
  if (input?.note !== undefined) frame.note = String(input.note);
  if (input?.script !== undefined) frame.script = String(input.script);
  if (input?.onScreenText !== undefined) frame.onScreenText = String(input.onScreenText);
  if (input?.label !== undefined) frame.label = String(input.label);
  if (input?.start !== undefined) frame.start = Number(input.start) || 0;
  if (input?.end !== undefined) frame.end = Number(input.end) || 0;
  if (['real', 'sketch', 'styled'].includes(input?.active)) frame.active = input.active;
  await writeBrief(brief);
  return { brief, frame };
}

export async function getStoryboardFrame(projectId, frameId, kind) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const frame = findFrame(brief, frameId, null);
  if (!frame) throw new Error('Quadro nao encontrado');
  const selected = ['real', 'sketch', 'styled'].includes(kind) ? kind : frame.active;
  const asset = frame[selected] || frame.sketch || frame.styled || frame.real;
  if (!asset?.path) throw new Error('Imagem do quadro nao encontrada');
  const data = await readFile(asset.path);
  return { frame, kind: selected, asset, data };
}

export async function getStoryboardStyle(projectId) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const images = [];
  for (const style of brief.styles || []) {
    if (!style.image?.path) continue;
    images.push({ style, data: await readFile(style.image.path) });
  }
  return { brief, images };
}

/* ---------------------------------------------------------
   Settings / OpenAI
   --------------------------------------------------------- */

export async function readSettings() {
  try {
    const raw = JSON.parse(await readFile(SETTINGS_FILE, 'utf8'));
    return {
      openai: { ...DEFAULT_SETTINGS.openai, ...(raw.openai || {}) },
    };
  } catch {
    return { openai: { ...DEFAULT_SETTINGS.openai } };
  }
}

export async function saveSettings(input) {
  const current = await readSettings();
  const next = {
    openai: {
      ...current.openai,
      ...(input?.openai || {}),
    },
  };
  if (input?.openai?.apiKey === '') next.openai.apiKey = '';
  await writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

export async function publicSettings() {
  const settings = await readSettings();
  return {
    openai: {
      configured: Boolean(settings.openai.apiKey || process.env.OPENAI_API_KEY),
      planModel: settings.openai.planModel,
      imageModel: settings.openai.imageModel,
      quality: settings.openai.quality,
      frames: settings.openai.frames,
      size: settings.openai.size,
      baseUrl: settings.openai.baseUrl,
    },
  };
}

function openAiKey(settings) {
  return settings.openai.apiKey || process.env.OPENAI_API_KEY || '';
}

function baseUrl(settings) {
  return String(settings.openai.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
}

async function openAiFetch(settings, route, options = {}) {
  const key = openAiKey(settings);
  if (!key) throw Object.assign(new Error('Chave OpenAI nao configurada'), { code: 'NO_KEY' });
  const response = await fetch(`${baseUrl(settings)}${route}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok) {
    const message = data?.error?.message || `OpenAI HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export async function testOpenAI() {
  const settings = await readSettings();
  const data = await openAiFetch(settings, '/models');
  const ids = (Array.isArray(data.data) ? data.data : []).map((model) => model.id);
  return {
    ok: true,
    models: ids.length,
    ids,
    imageModels: ids.filter((id) => /image|dall-e|imagen/i.test(id)),
  };
}

function imageMime(buffer) {
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
  return 'image/png';
}

async function imageFile(asset) {
  const buffer = await readFile(asset.path);
  return new Blob([buffer], { type: imageMime(buffer) });
}

function targetAspect(brief) {
  const aspect = brief?.settings?.aspect || brief?.social?.format;
  if (['9:16', '16:9', '1:1'].includes(aspect)) return aspect;
  return Number(brief?.video?.height) >= Number(brief?.video?.width) ? '9:16' : '16:9';
}

function aspectLabel(aspect) {
  return aspect === '9:16' ? 'vertical 9:16' : aspect === '1:1' ? 'quadrado 1:1' : 'horizontal 16:9';
}

function aspectSize(video, requested, aspect = '') {
  if (requested && /^\d+x\d+$/.test(requested)) return requested;
  if (aspect === '9:16') return '1024x1536';
  if (aspect === '1:1') return '1024x1024';
  if (aspect === '16:9') return '1536x1024';
  if (Number(video?.height) > Number(video?.width)) return '1024x1536';
  return '1536x1024';
}

async function planStoryboard(brief, count) {
  const settings = await readSettings();
  const frames = (brief.frames || []).slice(0, MAX_FRAMES);
  const duration = Number(brief.video?.duration) || 0;
  const aspect = targetAspect(brief);
  const presetKey = PRESET_GUIDES[brief.settings?.preset]
    ? brief.settings.preset
    : aspect === '9:16'
      ? 'shorts'
      : 'longo';
  const content = [
    {
      type: 'text',
      text: [
        'Voce e roteirista e diretor de storyboard para YouTube (Shorts, videos longos, tutoriais, reviews, podcasts e vlogs).',
        'Analise o contexto do video real, cena a cena, e escreva o roteiro do storyboard.',
        `O video tem ${duration}s, ${brief.video?.width || 0}x${brief.video?.height || 0}; formato alvo ${aspectLabel(aspect)}.`,
        PRESET_GUIDES[presetKey],
        brief.prompt ? `Pedido/direcao do usuario: ${brief.prompt}` : '',
        `Crie ${count} quadros cobrindo o video inteiro em ordem. Mantenha os tempos start/end das cenas reais fornecidas: nao redivida o video.`,
        'Para cada quadro devolva: index (1..N), start (segundos), end (segundos), label (curto), visual (enquadramento/acao), script (o que e dito ou narrado nessa cena), onScreenText (texto curto na tela), prompt (prompt em ingles para gerar o sketch a lapis/P&B, sem texto, fiel a cena real) e note (direcao de cena).',
        'Regras gerais: cada cena tem um papel claro (contexto, desenvolvimento, virada, prova ou chamada); o primeiro quadro prende a atencao; o ultimo fecha com a chamada; texto na tela curto e legivel; nao invente fatos que nao estejam no video; preserve o contexto.',
        'Devolva tambem hook (abertura ou titulo do video), caption (descricao curta) e cta (chamada final).',
        'Responda somente com JSON valido: {"frames":[{"index":1,"start":0,"end":5,"label":"...","visual":"...","script":"...","onScreenText":"...","prompt":"..."}],"hook":"...","caption":"...","cta":"..."}.',
      ].filter(Boolean).join('\n'),
    },
  ];
  for (const frame of frames) {
    if (!frame.real?.path) continue;
    const buffer = await readFile(frame.real.path);
    content.push({
      type: 'text',
      text: `Cena real ${frame.index} em ${frame.start || 0}s–${frame.end || 0}s:`,
    });
    content.push({
      type: 'image_url',
      image_url: { url: `data:${imageMime(buffer)};base64,${buffer.toString('base64')}` },
    });
  }
  const data = await openAiFetch(settings, '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.openai.planModel,
      temperature: 0.35,
      max_tokens: 3600,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content }],
    }),
  });
  const text = data?.choices?.[0]?.message?.content || '';
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('A IA nao retornou JSON valido para o plano');
  }
  const planFrames = Array.isArray(parsed.frames) ? parsed.frames : [];
  if (!planFrames.length) throw new Error('A IA nao retornou quadros');
  return {
    frames: planFrames.slice(0, count),
    social: {
      hook: String(parsed.hook || ''),
      caption: String(parsed.caption || ''),
      cta: String(parsed.cta || ''),
    },
  };
}

export async function autoPlan(projectId, input = {}) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const settings = await readSettings();
  const cadence = Number(brief.social?.cadence) || CADENCE_SECONDS;
  const byDuration = Math.ceil((Number(brief.video?.duration) || 0) / cadence);
  const count = Math.max(1, Math.min(MAX_FRAMES, Number(input.count) || byDuration || settings.openai.frames || 4));
  const plan = await planStoryboard(brief, count);
  const updated = await setStoryboardPlan(projectId, plan.frames, plan.social);
  return { brief: updated, plan: plan.frames, social: plan.social, count };
}

async function editImage(settings, prompt, assets, options = {}) {
  const form = new FormData();
  form.append('model', settings.openai.imageModel);
  form.append('prompt', prompt);
  form.append('size', options.size || settings.openai.size || '1024x1536');
  form.append('quality', options.quality || settings.openai.quality || 'low');
  form.append('n', '1');
  for (let index = 0; index < assets.length; index += 1) {
    form.append('image[]', await imageFile(assets[index]), `image-${index}.png`);
  }
  const data = await openAiFetch(settings, '/images/edits', {
    method: 'POST',
    body: form,
  });
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error('A OpenAI nao retornou a imagem');
  return `data:image/png;base64,${b64}`;
}

function sketchPrompt(frame, brief) {
  const aspect = targetAspect(brief);
  const size = aspect === '1:1' ? 'square 1:1' : aspectLabel(aspect);
  return [
    'Rough pencil storyboard sketch, black and white, loose confident lines, light cross-hatching, clean white paper, no text, no captions, no color, no logos.',
    `Frame ${frame.index}: ${frame.prompt || frame.label}.`,
    frame.script ? `Roteiro/fala deste trecho (contexto, nao desenhar texto): ${frame.script}` : '',
    `Composition ${size}, cinematic, simple, readable at thumbnail size.`,
    'Keep the real frame composition and subjects; this is a previsualization sketch, not a final illustration.',
  ].filter(Boolean).join(' ');
}

function stylePrompt(frame, brief, hasStyles) {
  return [
    'Redraw this storyboard frame in the exact visual style of the attached reference image(s).',
    hasStyles ? 'Use the reference images as the art direction: palette, line quality, rendering, texture and lighting.' : 'Keep the pencil storyboard look.',
    `Frame ${frame.index}: ${frame.prompt || frame.label}.`,
    'Preserve the composition and subjects of the sketch; do not add text, captions or logos.',
  ].filter(Boolean).join(' ');
}

export async function autoSketches(projectId, input = {}) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const settings = await readSettings();
  if (!openAiKey(settings)) throw Object.assign(new Error('Chave OpenAI nao configurada'), { code: 'NO_KEY' });
  const limit = Math.max(1, Math.min(MAX_FRAMES, Number(input.count) || brief.frames.length || 4));
  const done = [];
  for (const frame of brief.frames.slice(0, limit)) {
    if (!frame.real?.path) continue;
    const prompt = sketchPrompt(frame, brief);
    const dataUrl = await editImage(settings, prompt, [frame.real], {
      size: aspectSize(brief.video, input.size, targetAspect(brief)),
    });
    const saved = await saveAsset(storyboardDir(projectId), path.join('sketch', `${String(frame.index).padStart(2, '0')}-${frame.id}.png`), dataUrl);
    frame.sketch = assetRecord(projectId, saved);
    if (frame.active !== 'styled') frame.active = 'sketch';
    done.push(frame.id);
    await writeBrief(brief);
  }
  return { brief, done };
}

export async function autoStyle(projectId, input = {}) {
  const brief = await readStoryboard(projectId);
  if (!brief) throw new Error('Storyboard nao publicado');
  const settings = await readSettings();
  if (!openAiKey(settings)) throw Object.assign(new Error('Chave OpenAI nao configurada'), { code: 'NO_KEY' });
  const styles = (brief.styles || []).filter((style) => style.image?.path);
  const limit = Math.max(1, Math.min(MAX_FRAMES, Number(input.count) || brief.frames.length || 4));
  const done = [];
  for (const frame of brief.frames.slice(0, limit)) {
    const source = frame.sketch || frame.real;
    if (!source?.path) continue;
    const assets = [source, ...styles.map((style) => style.image)];
    const dataUrl = await editImage(settings, stylePrompt(frame, brief, styles.length > 0), assets, {
      size: aspectSize(brief.video, input.size, targetAspect(brief)),
    });
    const saved = await saveAsset(storyboardDir(projectId), path.join('styled', `${String(frame.index).padStart(2, '0')}-${frame.id}.png`), dataUrl);
    frame.styled = assetRecord(projectId, saved);
    frame.active = 'styled';
    done.push(frame.id);
    await writeBrief(brief);
  }
  return { brief, done };
}

export function storyboardCost(frames, quality = 'low') {
  const perImage = { low: 0.016, medium: 0.063, high: 0.25 }[quality] || 0.016;
  const count = Math.max(1, Math.min(MAX_FRAMES, Number(frames) || 4));
  return {
    frames: count,
    sketch: Number((count * perImage).toFixed(3)),
    style: Number((count * perImage).toFixed(3)),
    total: Number((count * perImage * 2).toFixed(3)),
    quality,
    cadence: CADENCE_SECONDS,
    note: `Estimativa em USD para ${count} cenas (sketch + estilo). Confirme no painel da OpenAI; o plano custa centavos.`,
  };
}
