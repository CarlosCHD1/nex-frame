// node --test curador.test.mjs — nunca abrir o registro dos quadros reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

test('pasta, gravação e entrega do Curador', async (t) => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'nex-curador-test-'));
  const previous = process.env.NEX_CURADOR_ROOT;
  process.env.NEX_CURADOR_ROOT = temp;
  t.after(async () => {
    if (previous === undefined) delete process.env.NEX_CURADOR_ROOT;
    else process.env.NEX_CURADOR_ROOT = previous;
    if (path.dirname(temp) === path.resolve(os.tmpdir()) && path.basename(temp).startsWith('nex-curador-test-')) {
      await rm(temp, { recursive: true, force: true });
    }
  });
  const core = await import('./curador-core.mjs');
  assert.equal(core.CURADOR_ROOT, temp);
  const { board } = await core.createBoard({ name: 'Edição de verão' });
  const dir = board.folder;
  assert.notEqual((await core.createBoard({ name: board.name })).board.folder, dir);
  const ref = async (name) => (await core.importStream(dir, name, Readable.from([Buffer.from('teste')]))).file;
  const raw = await ref('vídeo bruto.mp4');
  const clip = await ref('trecho.mp4');
  const frame = await ref('frame.png');
  assert.notEqual((await ref('frame.png')).rel, frame.rel);
  await assert.rejects(core.resolveBoardFile(dir, '../quadros.json'));
  await assert.rejects(core.deleteBoardFile(dir, 'CONTEXTO.md'));
  await writeFile(path.join(dir, 'CONTEXTO.md'), 'Objetivo externo', 'utf8');
  const current = await core.readBoard(dir);
  assert.equal(current.contexto, 'Objetivo externo');
  const media = (id, file, capture) => ({
    id,
    file,
    capture,
    type: 'arquivo',
    title: 'Título igual',
    w: 401,
    h: 216,
  });
  current.nodes = [
    { ...media('video', raw), role: 'bruto' },
    media('clip', clip, { kind: 'trecho', source: 'video', rel: raw.rel, start: 10.5, end: 16.25 }),
    media('frame', frame, { kind: 'frame', source: 'clip', rel: clip.rel, start: 2 }),
    { id: 'skill', type: 'skill', skill: 'ffmpeg' },
    { id: 'pedido', type: 'instrucao', text: 'Reduzir o contraste sem mudar o áudio.' },
  ];
  const edge = (from, to, label = 'aplica-se a') => ({ id: from + '_' + to, from, to, label });
  current.edges = [
    edge('video', 'clip', 'origina'),
    edge('clip', 'frame', 'origina'),
    edge('skill', 'frame'),
    edge('pedido', 'skill'),
    edge('pedido', 'nao-existe'),
  ];
  current.edges[0].fromSide = 'right';
  current.edges[0].toSide = 'lado-invalido';
  current.edges[1].fromSide = 'left';
  current.edges[1].toSide = 'bottom';
  current.strokes = [
    {
      id: 's',
      nodeId: 'frame',
      width: 4,
      points: [
        [2, 2],
        [101, 110],
      ],
      aspect: 1.77,
    },
  ];
  current.projectType = 'edicao';
  current.format = 'MP4 vertical';
  await core.saveBoard(dir, current);
  const reopened = (await core.openBoard({ dir })).board;
  assert.equal(reopened.nodes[2].w, 401);
  assert.equal(reopened.strokes[0].nodeId, 'frame');
  assert.equal(reopened.edges.length, 4);
  assert.equal(reopened.edges[0].fromSide, 'right');
  assert.equal(reopened.edges[0].toSide, undefined);
  assert.equal(reopened.edges[1].fromSide, 'left');
  assert.equal(reopened.edges[1].toSide, 'bottom');
  const result = await core.exportPrompt(dir);
  const map = JSON.parse(await readFile(result.paths.data, 'utf8'));
  const action = map.plan.targets.find((a) => a.target === 'frame');
  assert.deepEqual(action.dependencies, ['pedido', 'skill']);
  assert.deepEqual(action.skills, ['ffmpeg']);
  assert.equal(action.scope.rel, raw.rel);
  assert.equal(action.scope.start, 12.5);
  assert.equal(map.plan.provenance.length, 2);
  assert.equal(map.format, 'MP4 vertical');
  assert.ok(result.prompt.includes('00:00:12.500'));
  assert.ok(result.request.includes(dir));
  assert.ok(result.request.includes('PROMPT.md'));
  assert.ok(!result.warnings.length);
  assert.match(await readFile(path.join(dir, 'curadoria', 'textos', 'prompts.md'), 'utf8'), /contraste/);
  assert.equal(
    (await core.inventory(dir)).some((f) => f.rel.startsWith('curadoria/')),
    false,
  );
  assert.equal(await readFile(path.join(dir, raw.rel), 'utf8'), 'teste');

  await t.test('separa pedidos no mesmo frame, áudio de uso, ditado e outro trecho', async () => {
    const image = await ref('paleta.png');
    const video = await ref('movimento.mp4');
    const music = await ref('batida.wav');
    const speech = await ref('fala.weba');
    const copy = 'Aplicar apenas à embalagem. '.repeat(12) + '\nPreservar o logotipo.';
    const updated = structuredClone(reopened);
    updated.nodes.push(
      { id: 'cor', type: 'instrucao', text: copy, note: 'Manter textura.' },
      { id: 'mov', type: 'instrucao', text: 'Repetir o gesto.' },
      { id: 'som', type: 'instrucao', text: 'Sincronizar a batida.' },
      media('imagem', image),
      media('gesto', video),
      { ...media('musica', music), role: 'trilha' },
      { ...media('ditado', speech), role: 'voz' },
    );
    updated.edges.push(
      edge('cor', 'frame'),
      edge('mov', 'frame'),
      edge('som', 'clip'),
      { ...edge('imagem', 'cor', 'referência'), note: 'Usar a cor do fundo.' },
      edge('gesto', 'mov', 'referência'),
      edge('musica', 'som', 'áudio de uso'),
      edge('ditado', 'cor', 'origina'),
    );
    await core.saveBoard(dir, updated);
    const exported = await core.exportPrompt(dir);
    const { plan } = JSON.parse(await readFile(exported.paths.data, 'utf8'));
    const target = (id) => plan.targets.find((t) => t.target === id);
    const shot = target('frame');
    assert.deepEqual(shot.scope, { kind: 'frame', rel: raw.rel, start: 12.5, end: null });
    assert.equal(shot.captureFile, frame.rel);
    assert.equal(target('cor'), undefined);
    assert.equal(shot.prompts.length, 2);
    const [color, motion] = shot.prompts;
    assert.equal(color.text, copy);
    assert.equal(color.note, 'Manter textura.');
    assert.deepEqual(
      color.attachments.map((a) => a.rel),
      [image.rel],
    );
    assert.equal(color.attachments[0].linkNote, 'Usar a cor do fundo.');
    assert.deepEqual(color.dictations, [{ id: 'ditado', rel: speech.rel }]);
    assert.deepEqual(
      motion.attachments.map((a) => a.rel),
      [video.rel],
    );
    assert.deepEqual(target('clip').scope, { kind: 'trecho', rel: raw.rel, start: 10.5, end: 16.25 });
    assert.equal(target('clip').prompts[0].attachments[0].usage, 'audio-de-uso');
    assert.deepEqual(plan.general, []);
    const block = exported.prompt.split('#### Pedido [' + plan.codes.cor + ']')[1].split('#### Pedido')[0];
    for (const expected of ['Preservar o logotipo.', image.rel, 'Usar a cor do fundo.', 'Fonte da transcrição'])
      assert.ok(block.includes(expected), expected);
    assert.ok(!block.includes(video.rel) && !block.includes(music.rel));
    assert.ok(exported.prompt.includes('Áudio de uso'));
    updated.edges = updated.edges.filter((e) => e.from !== 'imagem');
    const changed = await core.exportPrompt(dir, updated);
    const otherPlan = JSON.parse(await readFile(changed.paths.data, 'utf8')).plan;
    assert.deepEqual(otherPlan.targets.find((t) => t.target === 'frame').prompts[0].attachments, []);
  });

  // Ciclos, cartões ausentes e pastas de trabalho preexistentes não podem apagar conteúdo.
  const other = await core.createBoard({ name: 'Site' });
  const dest = other.board.folder;
  await mkdir(path.join(dest, 'curadoria'));
  await writeFile(path.join(dest, 'curadoria', 'texto.md'), 'arquivo do usuário');
  const site = await core.exportPrompt(dest, {
    ...other.board,
    projectType: 'site',
    nodes: current.nodes,
    edges: [edge('pedido', 'skill'), edge('skill', 'pedido')],
  });
  assert.ok(site.warnings.some((w) => w.includes('ausentes')));
  assert.ok(site.prompt.includes('curadoria-nex-frame/'));
  assert.equal(await readFile(path.join(dest, 'curadoria', 'texto.md'), 'utf8'), 'arquivo do usuário');
});
