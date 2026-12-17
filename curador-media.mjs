/** Ferramentas locais opcionais do Curador. Nenhum comando é montado com texto do quadro. */
import { access, readdir, stat, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveBoardFile, inventory, mediaFolder } from './curador-core.mjs';

const run = promisify(execFile);
const options = { windowsHide: true, timeout: 1200000, maxBuffer: 4 * 1024 * 1024 };
const python =
  process.env.NEX_WHISPER_PYTHON || path.join(os.homedir(), '.venvs', 'whisper', 'Scripts', 'python.exe');

export function voiceAvailable() {
  return access(python).then(
    () => true,
    () => false,
  );
}

export async function listSkills() {
  const names = new Set();
  for (const base of ['.agents', '.codex']) {
    const folder = path.join(os.homedir(), base, 'skills');
    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
      if (entry.name.startsWith('.')) continue;
      const file = path.join(folder, entry.name, 'SKILL.md');
      if (
        await access(file).then(
          () => true,
          () => false,
        )
      )
        names.add(entry.name);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

export async function cutClip({ dir, rel, start, end }) {
  const { target } = await resolveBoardFile(dir, rel);
  if (
    !/\.(mp4|m4v|webm|mov|avi|mkv|mpg|mpeg|wmv)$/i.test(target) ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end - start < 0.04
  ) {
    throw Object.assign(new Error('Escolha um vídeo e marque B depois de A.'), { status: 400 });
  }
  const fileName = 'trecho-' + crypto.randomBytes(6).toString('hex') + '.mp4';
  const output = path.join(await mediaFolder(dir, 'trechos'), fileName);
  const temp = path.join(path.dirname(output), '.' + crypto.randomUUID() + '.mp4');
  const input = ['-protocol_whitelist', 'file', '-format_whitelist', 'mov,matroska,webm,avi,mpeg,asf'];
  try {
    const { stdout } = await run(
      'ffprobe',
      ['-v', 'error', ...input, '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', target],
      options,
    );
    const duration = Number(stdout.trim());
    if (Number.isFinite(duration) && (start >= duration || end > duration + 0.08)) {
      throw Object.assign(new Error('O intervalo ultrapassa o fim do vídeo.'), { status: 400 });
    }
    await run(
      'ffmpeg',
      [
        '-nostdin',
        '-v',
        'error',
        '-n',
        ...input,
        '-ss',
        String(start),
        '-i',
        target,
        '-t',
        String(end - start),
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        'pad=ceil(iw/2)*2:ceil(ih/2)*2',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-movflags',
        '+faststart',
        temp,
      ],
      options,
    );
    const { size } = await stat(temp);
    if (!size) throw new Error('Trecho vazio');
    await rename(temp, output);
    const file = { name: fileName, rel: 'referencias/trechos/' + fileName, size, kind: 'video', origin: rel };
    return { file, inventory: await inventory(dir) };
  } catch (error) {
    await unlink(temp).catch(() => {});
    if (error.status) throw error;
    throw new Error(
      error.code === 'ENOENT'
        ? 'Instale o FFmpeg e o FFprobe para criar trechos.'
        : 'Não foi possível gerar o trecho. Verifique o intervalo, o formato e o espaço em disco.',
    );
  }
}

// Usa só os pesos já instalados. Não baixa modelos nem envia mídia ao exterior.
const whisper = `
import sys, os, subprocess
import numpy as np
from faster_whisper import WhisperModel
for size in ("small", "base", "medium"):
    try:
        model = WhisperModel(size, device="cpu", compute_type="int8",
                             cpu_threads=min(8,os.cpu_count() or 4), local_files_only=True)
        break
    except Exception:
        continue
else:
    raise RuntimeError("modelo ausente")
command = ["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file",
    "-format_whitelist", "matroska,webm,mov,mp3,ogg,wav,flac,aac,aiff,asf,avi",
    "-i", sys.argv[1], "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]
with subprocess.Popen(command, stdout=subprocess.PIPE, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0)) as decoder:
    while pcm := decoder.stdout.read(16000 * 2 * 600):
        audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
        segments, _ = model.transcribe(audio, language="pt", beam_size=3, vad_filter=True,
                                       condition_on_previous_text=False)
        print(" ".join(s.text.strip() for s in segments).strip())
    if decoder.wait() != 0:
        raise RuntimeError("áudio inválido")
`;

let processing = false;
export async function transcribe({ dir, rel }) {
  const { target } = await resolveBoardFile(dir, rel);
  if (!/\.(weba|wav|m4a|ogg|oga|flac|mp3|opus|aac|aif|aiff|wma|webm|mp4|mov|mkv)$/i.test(target)) {
    throw new Error('Escolha um áudio ou vídeo para transcrever.');
  }
  if (!(await voiceAvailable())) throw new Error('Whisper local indisponível. Confira NEX_WHISPER_PYTHON.');
  if (processing) throw new Error('Aguarde a transcrição atual terminar.');
  processing = true;
  try {
    const { stdout } = await run(python, ['-I', '-X', 'utf8', '-c', whisper, target], {
      ...options,
      env: { ...process.env, HF_HUB_OFFLINE: '1' },
    });
    if (!stdout.trim()) throw new Error('sem fala');
    return { text: stdout.trim() };
  } catch (e) {
    throw new Error(
      e.message === 'sem fala'
        ? 'Não detectei fala. Verifique o áudio e tente novamente.'
        : 'Falha na transcrição. Confira o áudio e o modelo local do faster-whisper.',
    );
  } finally {
    processing = false;
  }
}
