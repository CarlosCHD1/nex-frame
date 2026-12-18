(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const esc = (value) =>
    String(value == null ? '' : value).replace(
      /[&<>"']/g,
      (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
    );
  const baseName = (value) =>
    String(value || '')
      .split(/[\\/]/)
      .pop() || '';
  const stem = (value) => baseName(value).replace(/\.[^.]+$/, '');

  const el = (name) => document.getElementById('cz' + name);
  const els = {
    view: $('#curadorView'),
    canvas: el('Canvas'),
    plane: el('Plane'),
    nodes: el('Nodes'),
    toasts: $('#toasts'),
    newName: el('NewName'),
    existingPath: el('ExistingPath'),
    existingWrap: el('ExistingWrap'),
    newCreate: el('NewCreate'),
    newRoot: el('NewRoot'),
    newModal: el('NewModal'),
    refModal: el('RefModal'),
    refTarget: el('RefTarget'),
    refFile: el('RefFile'),
    refUrl: el('RefUrl'),
    refCancel: el('RefCancel'),
    refAddLink: el('RefAddLink'),
  };
  const types = {
    nota: 'Texto',
    instrucao: 'Prompt',
    entrega: 'Entrega',
    skill: 'Skill',
    grupo: 'Tema',
    arquivo: 'Arquivo',
  };
  const icons = {
    nota: 'text',
    instrucao: 'note',
    entrega: 'export',
    skill: 'spark',
    grupo: 'grid',
    imagem: 'image',
    video: 'film',
    audio: 'wave',
    documento: 'note',
  };
  const roles = {
    '': 'Sem papel',
    bruto: 'Material bruto',
    referencia: 'Referência',
    estilo: 'Estilo visual',
    roteiro: 'Roteiro',
    trilha: 'Trilha',
    voz: 'Ditado',
    proibido: 'Não usar',
    apoio: 'Apoio',
    entrega: 'Entrega',
  };
  const papers = {
    '': '#ffffff',
    amber: '#fff1b6',
    blue: '#deedff',
    green: '#dcf5e8',
    rose: '#ffe4eb',
    gray: '#eeeeed',
    orange: '#ffe6d3',
  };
  const colorNames = {
    '': 'Branco',
    amber: 'Amarelo',
    blue: 'Azul',
    green: 'Verde',
    rose: 'Rosa',
    orange: 'Laranja',
    gray: 'Cinza',
  };
  const sides = ['right', 'left', 'bottom', 'top'];
  const sideNames = { right: 'Direita', left: 'Esquerda', bottom: 'Baixo', top: 'Cima' };
  const sideOf = (value) => (sides.includes(value) ? value : '');
  const sizes = {
    nota: [280, 166],
    instrucao: [364, 212],
    entrega: [300, 170],
    grupo: [600, 420],
    skill: [264, 136],
    imagem: [304, 256],
    video: [392, 256],
    audio: [300, 112],
    documento: [240, 126],
  };
  const state = { newDir: '', info: null, boards: [], inventory: [], voice: false, busy: false, refTarget: '' };
  const cssPx = (value) => value + 'px';
  const nodeById = (id) => board?.nodes.find((n) => n.id === id);
  const childrenOf = (id) => board.nodes.filter((n) => n.groupId === id);
  const card = (n) => n && els.nodes.querySelector('[data-id="' + CSS.escape(n.id) + '"]');
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const post = (route, body) => api(route, { method: 'POST', body: JSON.stringify(body) });
  const active = () => document.body.classList.contains('view-curador');
  const isInput = (target) => target.closest('input,textarea,select,[contenteditable]');
  const clock = (s) => {
    const ms = Math.round(s * 1000);
    return (
      [Math.floor(ms / 60e3), Math.floor(ms / 1000) % 60].map((v) => String(v).padStart(2, '0')).join(':') +
      '.' +
      String(ms % 1000).padStart(3, '0')
    );
  };
  let board,
    selected,
    edge,
    tool = 'select',
    gesture,
    linking,
    linkSide = '',
    hotPort = null,
    space = false,
    recording;
  let undo = [],
    redo = [],
    revision = 0,
    saved = 0,
    saving,
    timer;
  let penColor = '#ff4d0d',
    penWidth = 4;
  const marks = new Map();

  function make(tag, className, content) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (content != null) item.textContent = content;
    return item;
  }

  function button(parent, name, title, fn, caption = '') {
    const b = make('button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    if (name) b.innerHTML = icon(name);
    if (caption) b.append(make('span', '', caption));
    b.onclick = fn;
    parent.append(b);
    return b;
  }

  function status(msg = 'Salvo', mode = '') {
    el('Status').textContent = msg;
    el('SaveBtn').className = mode;
  }

  function failure(err) {
    toast(err.message || String(err), 'error');
  }

  async function task(fn) {
    if (state.busy || recording) return toast('Conclua a operação atual primeiro.');
    state.busy = true;
    try {
      await fn();
    } catch (e) {
      failure(e);
    } finally {
      state.busy = false;
    }
  }

  async function api(path, options = {}) {
    const response = await fetch(`/api/curador/${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok || !data || data.ok === false) {
      throw new Error((data && data.error) || `Falha (${response.status})`);
    }
    return data;
  }

  function toast(message, kind = '') {
    if (!els.toasts) return;
    const item = document.createElement('div');
    item.className = `toast${kind ? ` toast--${kind}` : ''}`;
    item.innerHTML = '<svg class="icon"><use href="#i-info"/></svg><span></span>';
    item.querySelector('span').textContent = message;
    els.toasts.append(item);
    requestAnimationFrame(() => item.classList.add('show'));
    setTimeout(() => {
      item.classList.remove('show');
      setTimeout(() => item.remove(), 260);
    }, 4200);
  }

  function formatSize(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }

  function fileUrl(rel) {
    return `/api/curador/file?dir=${encodeURIComponent(board ? board.folder : '')}&rel=${encodeURIComponent(rel)}`;
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }

  /* ------------------------------------------------------------------ */
  /* novo quadro / abrir pasta                                           */
  /* ------------------------------------------------------------------ */

  function radioValues() {
    return $$('input[name="czNewWhere"]');
  }

  function openNewModal(mode = 'default') {
    els.newName.value = '';
    state.newDir = '';
    els.existingPath.textContent = 'Nenhuma pasta escolhida';
    els.existingWrap.hidden = mode !== 'existing';
    for (const radio of radioValues())
      radio.checked = radio.value === (mode === 'existing' ? 'existing' : 'default');
    els.newRoot.textContent = (state.info && state.info.root) || 'Documents\\Nex-Curador\\Quadros';
    els.newCreate.textContent = mode === 'existing' ? 'Abrir pasta' : 'Criar quadro';
    els.newModal.hidden = false;
    setTimeout(() => els.newName.focus(), 40);
  }

  async function chooseFolder() {
    try {
      const data = await api('pick-folder', { method: 'POST', body: '{}' });
      if (!data.path) return;
      state.newDir = data.path;
      els.existingPath.textContent = data.path;
      for (const radio of radioValues()) radio.checked = radio.value === 'existing';
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function flow(nodes, startX, startY, maxWidth) {
    let x = startX;
    let y = startY;
    let rowHeight = 0;
    for (const node of nodes) {
      if (x > startX && x + node.w > startX + maxWidth) {
        x = startX;
        y += rowHeight + 18;
        rowHeight = 0;
      }
      node.x = x;
      node.y = y;
      x += node.w + 18;
      rowHeight = Math.max(rowHeight, node.h);
    }
    return y + rowHeight;
  }

  function tidy() {
    if (!board) return;
    checkpoint();
    const nodes = board.nodes;
    const groups = nodes.filter((node) => node.type === 'grupo');
    const loose = nodes.filter((node) => node.type !== 'grupo' && !node.groupId);
    let groupY = 80;
    for (const group of groups) {
      group.x = 80;
      group.y = groupY;
      const kids = childrenOf(group.id);
      const bottom = flow(kids, group.x + 22, group.y + 68, 720);
      const widest = kids.reduce((max, node) => Math.max(max, node.x + node.w), group.x + 340);
      group.w = Math.max(640, widest - group.x + 22);
      group.h = Math.max(320, bottom - group.y + 20);
      groupY = group.y + group.h + 60;
    }
    flow(loose, 80, groups.length ? groupY : 80, 1400);

    refresh();
    fit();
    changed();
  }

  // A resposta de uma gravação nunca substitui objetos que ainda estão sendo editados.
  function changed() {
    revision++;
    status('Pendente', 'pending');
    clearTimeout(timer);
    timer = setTimeout(() => save().catch(failure), 650);
  }

  async function save() {
    clearTimeout(timer);
    if (saving) await saving;
    while (board && saved < revision) {
      if (saving) {
        await saving;
        continue;
      }
      const version = revision;
      status('Salvando…', 'pending');
      saving = post('save', { dir: board.folder, board })
        .then((data) => {
          saved = version;
          board.updatedAt = data.board.updatedAt;
          if (saved === revision) status();
        })
        .catch((err) => {
          status('Tentar salvar', 'failed');
          throw err;
        })
        .finally(() => {
          saving = null;
        });
      await saving;
    }
  }

  function historyButtons() {
    el('Undo').disabled = !undo.length;
    el('Redo').disabled = !redo.length;
  }

  function checkpoint() {
    undo.push(JSON.stringify(board));
    if (undo.length > 50) undo.shift();
    redo = [];
    historyButtons();
  }

  function restore(back = true) {
    const src = back ? undo : redo;
    if (!src.length || gesture || state.busy || recording) return;
    (back ? redo : undo).push(JSON.stringify(board));
    const viewport = board.viewport;
    Object.assign(board, JSON.parse(src.pop()), { viewport });
    select();
    refresh();
    changed();
    historyButtons();
  }

  async function listBoards() {
    const data = await api('boards');
    state.boards = data.boards;
    el('BoardSelect').replaceChildren();
    el('Recent').replaceChildren();
    for (const item of state.boards) {
      el('BoardSelect').add(new Option(item.name, item.dir));
      if (el('Recent').childElementCount < 8)
        button(el('Recent'), '', item.dir, () => openBoard(item.dir), item.name);
    }
    if (board) el('BoardSelect').value = board.folder;
  }

  function openBoard(dir, name) {
    if (board) el('BoardSelect').value = board.folder;
    return task(async () => {
      await save();
      els.view.inert = true;
      try {
        const data = dir ? await post('open', { dir }) : await post('create', { name });
        pauseAll();
        els.nodes.replaceChildren();
        board = data.board;
        state.inventory = data.inventory;
        undo = [];
        redo = [];
        revision = saved = 0;
        marks.clear();
        historyButtons();
        localStorage.setItem('nexcurador.lastDir', board.folder);
        el('Head').hidden = el('Body').hidden = false;
        el('Empty').hidden = el('NewModal').hidden = true;
        el('Path').textContent = board.folder;
        mode('select');
        select();
        refresh();
        status();
        await listBoards();
      } finally {
        els.view.inert = false;
      }
      els.canvas.focus({ preventScroll: true });
    });
  }

  async function onShow() {
    if (board) {
      view();
      return;
    }
    if (state.initializing) return;
    state.initializing = true;
    try {
      const [info, tools] = await Promise.all([api('info'), api('tools')]);
      state.info = info;
      el('ProjectType').replaceChildren(...Object.entries(info.projectTypes).map(([k, v]) => new Option(v, k)));
      state.voice = tools.voice;
      el('SkillList').replaceChildren(...tools.skills.map((s) => new Option(s, s)));
      await listBoards();
      const last = localStorage.getItem('nexcurador.lastDir');
      const dir =
        new URLSearchParams(location.search).get('czDir') ||
        state.boards.find((b) => b.dir === last)?.dir ||
        (state.boards.length === 1 && state.boards[0].dir);
      if (dir) await openBoard(dir);
    } catch (e) {
      failure(e);
    } finally {
      state.initializing = false;
      el('Empty').hidden = !!board;
    }
  }

  function refresh() {
    el('ProjectType').value = board.projectType || 'livre';
    el('Format').value = board.format || '';
    el('Context').value = board.contexto;
    el('Rules').value = board.instrucoes;
    // Reusar o player preserva a posição e a reprodução ao criar ou ligar cartões.
    for (const item of [...els.nodes.children]) {
      if (!nodeById(item.dataset.id)) item.remove();
    }
    for (const n of board.nodes) {
      if (!card(n)) els.nodes.append(nodeElement(n));
      update(n);
    }
    view();
    wires();
    ink();
    hint();
    selection();
    if (!el('FolderPanel').hidden) filesPanel();
  }

  function hint() {
    el('Hint').hidden = !!(board.nodes.length || board.strokes.length || tool !== 'select' || linking);
  }

  function filesPanel() {
    const list = el('FileList');
    list.replaceChildren();
    const files = state.inventory.filter((f) => !/^(contexto|instrucoes)\.md$/i.test(f.rel));
    const linked = (f) => board.nodes.find((n) => n.file?.rel === f.rel);
    const loose = files.filter((f) => !linked(f) && !/^saida\//i.test(f.rel));
    if (loose.length)
      button(
        list,
        'plus',
        'Adicionar todos',
        () => {
          closePanels();
          placeFiles(loose);
        },
        'Adicionar todos (' + loose.length + ')',
      );
    for (const f of files) {
      const n = linked(f);
      const b = button(
        list,
        icons[f.kind],
        f.rel + ' · ' + formatSize(f.size),
        () => {
          closePanels();
          if (n) {
            center(n);
            select(n);
          } else placeFiles([f]);
        },
        f.name,
      );
      b.insertAdjacentHTML('beforeend', icon(n ? 'expand' : 'plus'));
    }
    if (!files.length) list.append(make('p', '', 'Nenhum arquivo ainda.'));
  }

  function world(clientX, clientY) {
    const r = els.canvas.getBoundingClientRect(),
      { x, y, z } = board.viewport;
    return { x: (clientX - r.left - x) / z, y: (clientY - r.top - y) / z };
  }
  function middle() {
    const r = els.canvas.getBoundingClientRect();
    return world(r.left + r.width / 2, r.top + r.height / 2);
  }
  function view() {
    const { x, y, z } = board.viewport;
    els.plane.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    els.plane.style.setProperty('--inv', 1 / z);
    el('ZoomLabel').textContent = Math.round(z * 100) + '%';
    const grid = 24 * z * Math.pow(2, Math.round(-Math.log2(z)));
    els.canvas.style.backgroundSize = `${grid}px ${grid}px`;
    els.canvas.style.backgroundPosition = `${x}px ${y}px`;
    positionActions();
  }
  function zoom(value, e) {
    const v = board.viewport;
    const focus = e ? world(e.clientX, e.clientY) : middle();
    const next = clamp(value, 0.05, 5);
    v.x += focus.x * (v.z - next);
    v.y += focus.y * (v.z - next);
    v.z = next;
    view();
    changed();
  }
  function center(n, z = board.viewport.z) {
    board.viewport = {
      x: els.canvas.clientWidth / 2 - (n.x + n.w / 2) * z,
      y: els.canvas.clientHeight / 2 - (n.y + n.h / 2) * z,
      z,
    };
    view();
    changed();
  }
  function bounds() {
    let x = Infinity,
      y = Infinity,
      r = -Infinity,
      b = -Infinity;
    const include = (a, d) => {
      x = Math.min(x, a);
      y = Math.min(y, d);
      r = Math.max(r, a);
      b = Math.max(b, d);
    };
    for (const n of board.nodes) {
      include(n.x, n.y);
      include(n.x + n.w, n.y + n.h);
    }
    for (const s of board.strokes) for (const p of inkPoints(s)) include(...p);
    return isFinite(x) ? { x, y, w: Math.max(1, r - x), h: Math.max(1, b - y) } : null;
  }
  function fit() {
    const box = bounds();
    if (!box) {
      board.viewport = { x: 0, y: 0, z: 1 };
      view();
      changed();
      return;
    }
    center(
      box,
      clamp(Math.min((els.canvas.clientWidth - 190) / box.w, (els.canvas.clientHeight - 172) / box.h), 0.05, 1.25),
    );
  }
  function positionActions() {
    const bar = el('Actions');
    if (!selected || bar.hidden) return;
    const { x, y, z } = board.viewport,
      n = batch.length ? region(batch) : selected;
    const left = x + (n.x + n.w / 2) * z - bar.offsetWidth / 2;
    const top = y + n.y * z - bar.offsetHeight - 14;
    const bottom = y + (n.y + n.h) * z + 14;
    bar.style.left = cssPx(clamp(left, 8, els.canvas.clientWidth - bar.offsetWidth - 8));
    bar.style.top = cssPx(
      clamp(
        top < 4 && bottom + bar.offsetHeight < els.canvas.clientHeight ? bottom : top,
        8,
        els.canvas.clientHeight - bar.offsetHeight - 8,
      ),
    );
    bar.style.visibility =
      bottom < 0 || top > els.canvas.clientHeight || x + (n.x + n.w) * z < 0 || x + n.x * z > els.canvas.clientWidth
        ? 'hidden'
        : '';
  }

  // Só usar cotovelos quando uma curva atravessaria um terceiro cartão.
  function detour(a, b, near) {
    const mid = (n, axis) => (axis === 'x' ? n.x + n.w / 2 : n.y + n.h / 2);
    const clear = ([x, y], [p, q]) =>
      !near.some(
        (n) =>
          Math.max(x, p) > n.x - 10 &&
          Math.min(x, p) < n.x + n.w + 10 &&
          Math.max(y, q) > n.y - 10 &&
          Math.min(y, q) < n.y + n.h + 10,
      );
    const routes = [];
    for (const axis of ['x', 'y']) {
      const across = axis === 'x',
        length = across ? 'w' : 'h',
        other = across ? 'y' : 'x';
      const coords = (u, v) => (across ? [u, v] : [v, u]);
      const start = mid(a, other),
        end = mid(b, other);
      const candidates = [(mid(a, axis) + mid(b, axis)) / 2];
      for (const n of [a, b, ...near.slice(0, 8)]) candidates.push(n[axis] - 40, n[axis] + n[length] + 40);
      for (const c of candidates) {
        const sa = Math.sign(c - mid(a, axis)),
          sb = Math.sign(c - mid(b, axis));
        const u = mid(a, axis) + sa * (a[length] / 2 + 4),
          v = mid(b, axis) + sb * (b[length] / 2 + 7);
        if ((c - u) * sa < 14 || (c - v) * sb < 14) continue;
        const points = [coords(u, start), coords(c, start), coords(c, end), coords(v, end)];
        if (!points.slice(1).every((p, i) => clear(points[i], p))) continue;
        if (sa === sb && Math.abs(end - start) < (a[across ? 'h' : 'w'] + b[across ? 'h' : 'w']) / 2) continue;
        const dist = Math.abs(c - u) + Math.abs(c - v) + Math.abs(end - start);
        routes.push({ points, dist });
      }
    }
    const route = routes.sort((u, v) => u.dist - v.dist)[0];
    if (!route) return null;
    const pts = route.points;
    let d = 'M' + pts[0],
      x,
      y,
      longest = 0;
    const towards = (p, q) => {
      const k = Math.min(0.4, 14 / Math.max(1, Math.hypot(q[0] - p[0], q[1] - p[1])));
      return [p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])];
    };
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1],
        q = pts[i];
      const length = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (length > longest) {
        longest = length;
        x = (p[0] + q[0]) / 2;
        y = (p[1] + q[1]) / 2;
      }
      d += i === pts.length - 1 ? ' L' + q : ` L${towards(q, p)} Q${q} ${towards(q, pts[i + 1])}`;
    }
    return { d, x, y };
  }

  // Ponto e normal de saída de um lado do cartão. Os fios podem sair e chegar
  // por qualquer lado; sem lado definido o caminho continua automático.
  function sidePoint(n, side, gap = 4) {
    if (side === 'left') return { x: n.x - gap, y: n.y + n.h / 2, dx: -1, dy: 0 };
    if (side === 'right') return { x: n.x + n.w + gap, y: n.y + n.h / 2, dx: 1, dy: 0 };
    if (side === 'top') return { x: n.x + n.w / 2, y: n.y - gap, dx: 0, dy: -1 };
    return { x: n.x + n.w / 2, y: n.y + n.h + gap, dx: 0, dy: 1 };
  }
  function facingSide(n, point) {
    const dx = point.x - (n.x + n.w / 2),
      dy = point.y - (n.y + n.h / 2);
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'bottom' : 'top';
  }
  const oppositeSide = { right: 'left', left: 'right', bottom: 'top', top: 'bottom' };
  function curvedPath(s, t) {
    const distance = Math.hypot(t.x - s.x, t.y - s.y);
    const k = Math.min(640, Math.max(36, distance * 0.42));
    const c1 = { x: s.x + s.dx * k, y: s.y + s.dy * k };
    const c2 = { x: t.x + t.dx * k, y: t.y + t.dy * k };
    return {
      d: `M${s.x} ${s.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${t.x} ${t.y}`,
      // Ponto médio real da curva, para o rótulo acompanhar o fio.
      x: (s.x + 3 * c1.x + 3 * c2.x + t.x) / 8,
      y: (s.y + 3 * c1.y + 3 * c2.y + t.y) / 8,
    };
  }
  function pathFor(a, b, link = null) {
    const fixedFrom = sideOf(link?.fromSide),
      fixedTo = sideOf(link?.toSide);
    if (fixedFrom || fixedTo) {
      const from =
        fixedFrom ||
        (fixedTo
          ? facingSide(a, sidePoint(b, fixedTo, 0))
          : facingSide(a, { x: b.x + b.w / 2, y: b.y + b.h / 2 }));
      // Na prévia do fio o destino ainda é um ponto sem tamanho: chega pelo lado oposto.
      const to =
        fixedTo || (b.w || b.h ? facingSide(b, sidePoint(a, from, 0)) : oppositeSide[from]);
      return curvedPath(sidePoint(a, from, 4), sidePoint(b, to, 7));
    }
    if (b.id && a.id && board.nodes.length > 2) {
      const near = board.nodes.filter(
        (n) =>
          n !== a &&
          n !== b &&
          n.type !== 'grupo' &&
          n.x < Math.max(a.x + a.w, b.x + b.w) + 64 &&
          n.x + n.w > Math.min(a.x, b.x) - 64 &&
          n.y < Math.max(a.y + a.h, b.y + b.h) + 64 &&
          n.y + n.h > Math.min(a.y, b.y) - 64,
      );
      if (near.length) {
        const rerouted = detour(a, b, near);
        if (rerouted) return rerouted;
      }
    }
    const u = a.x + a.w / 2,
      v = a.y + a.h / 2,
      p = b.x + b.w / 2,
      q = b.y + b.h / 2;
    const horizontal = Math.abs(p - u) - (a.w + b.w) / 2 >= Math.abs(q - v) - (a.h + b.h) / 2;
    const dx = horizontal ? Math.sign(p - u) : 0,
      dy = horizontal ? 0 : Math.sign(q - v);
    const x1 = u + dx * (a.w / 2 + 4),
      y1 = v + dy * (a.h / 2 + 4);
    const x2 = p - dx * (b.w / 2 + 7),
      y2 = q - dy * (b.h / 2 + 7);
    const k = Math.max(28, Math.abs(horizontal ? x2 - x1 : y2 - y1) * 0.48);
    return {
      d: `M${x1} ${y1} C${x1 + dx * k} ${y1 + dy * k} ${x2 - dx * k} ${y2 - dy * k} ${x2} ${y2}`,
      x: (x1 + x2) / 2,
      y: (y1 + y2) / 2,
    };
  }
  function wires(point) {
    const lines = board.edges.map((e) => {
      const a = nodeById(e.from),
        b = nodeById(e.to);
      if (!a || !b) return '';
      const { d, x, y } = pathFor(a, b, e);
      return `<g class="cz-wire-group ${e === edge ? 'active' : ''}" data-edge="${esc(e.id)}">
        <path class="hit" d="${d}" fill="none" stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"/>
        <path class="wire" d="${d}" marker-end="url(#czArrow)"/>
        <text x="${x}" y="${y - 5}" text-anchor="middle">${esc(e.label)}</text></g>`;
    });
    if (linking && point) {
      const { d } = pathFor(linking, { ...point, w: 0, h: 0 }, { fromSide: linkSide });
      lines.push(`<path d="${d}" fill="none" stroke="#ff4d0d" stroke-width="2" stroke-dasharray="6 4"/>`);
    }
    el('Lines').innerHTML = lines.join('');
    if (!gesture && !point) promptMetadata();
  }
  function connect(from, to, label = 'aplica-se a', link = null) {
    if (!from || !to || from === to) return;
    const found = board.edges.find((e) => e.from === from.id && e.to === to.id);
    if (found) {
      if (link?.fromSide) found.fromSide = sideOf(link.fromSide);
      if (link?.toSide) found.toSide = sideOf(link.toSide);
      return found;
    }
    if (board.edges.length >= 1200) {
      toast('O quadro já tem 1.200 ligações.');
      return;
    }
    const item = { id: uid('e'), from: from.id, to: to.id, label, note: '' };
    if (link?.fromSide) item.fromSide = sideOf(link.fromSide);
    if (link?.toSide) item.toSide = sideOf(link.toSide);
    board.edges.push(item);
    return item;
  }
  function finishLink(a, b, fromSide = '', toSide = '') {
    if (!a || !b || a === b) return;
    checkpoint();
    const relation = connect(a, b, 'aplica-se a', { fromSide, toSide });
    select(null, relation);
    changed();
  }
  function inkRect(n, aspect) {
    if (!n || !aspect) return n;
    const w = Math.min(n.w, (n.h - 35) * aspect),
      h = w / aspect;
    return { x: n.x + (n.w - w) / 2, y: n.y + 35 + (n.h - 35 - h) / 2, w, h };
  }

  function inkPoints(stroke) {
    const n = inkRect(nodeById(stroke.nodeId), stroke.aspect);
    return n ? stroke.points.map(([x, y]) => [n.x + (n.w * x) / 10000, n.y + (n.h * y) / 10000]) : stroke.points;
  }
  function lineInk(stroke) {
    const p = inkPoints(stroke);
    return `<polyline data-stroke="${esc(stroke.id)}" points="${p.join(' ')}" fill="none" stroke="${stroke.color}" stroke-width="${stroke.width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  function ink() {
    el('Ink').innerHTML = board.strokes.map(lineInk).join('');
  }

  function mode(next) {
    tool = next;
    linking = null;
    linkSide = '';
    markHotPort(null);
    els.canvas.classList.remove('linking');
    els.canvas.dataset.tool = next;
    el('Pens').hidden = !['pen', 'erase'].includes(tool);
    for (const id of ['Select', 'Hand', 'Pen', 'Erase']) {
      const on = id.toLowerCase() === tool;
      el(id).classList.toggle('active', on);
      el(id).setAttribute('aria-pressed', on);
    }
    select();
  }

  function closePanels() {
    for (const name of ['Menu', 'Inspector', 'FolderPanel']) el(name).hidden = true;
    closePalettes();
  }
  function closePalettes() {
    for (const palette of $$('.cz-palette', els.nodes)) palette.hidden = true;
    for (const item of els.nodes.children) item.classList.remove('palette-open');
    markHotPort(null);
  }
  function togglePalette(n) {
    if (!n) return;
    const item = card(n),
      palette = item && $('.cz-palette', item);
    if (!palette) return;
    const open = palette.hidden;
    closePanels();
    if (open) {
      palette.hidden = false;
      item.classList.add('palette-open');
    }
  }
  function markHotPort(port) {
    if (hotPort === port) return;
    hotPort?.classList.remove('hot');
    hotPort = port;
    hotPort?.classList.add('hot');
  }

  let batch = [];
  function selectBatch(items) {
    const unique = [...new Set(items)];
    if (unique.length < 2) return select(unique[0]);
    closePanels();
    batch = unique;
    selected = unique.at(-1);
    edge = linking = null;
    linkSide = '';
    markHotPort(null);
    els.canvas.classList.remove('linking');
    selection();
    wires();
  }

  function region(nodes) {
    const x = Math.min(...nodes.map((n) => n.x)),
      y = Math.min(...nodes.map((n) => n.y));
    return {
      x,
      y,
      w: Math.max(...nodes.map((n) => n.x + n.w)) - x,
      h: Math.max(...nodes.map((n) => n.y + n.h)) - y,
    };
  }

  function groupBatch() {
    if (!batch.length || batch.some((n) => n.type === 'grupo')) return;
    const box = region(batch);
    if (box.w > 5944 || box.h > 5900 || board.nodes.length >= 800)
      return toast('Aproxime os cartões para criar o tema.');
    checkpoint();
    const group = create('grupo', middle(), { x: box.x - 28, y: box.y - 62, w: box.w + 56, h: box.h + 90 });
    for (const n of batch) n.groupId = group.id;
    refresh();
    select(group);
    changed();
    editTitle(group);
  }

  function alignBatch(vertical) {
    const box = region(batch);
    const axis = vertical ? 'y' : 'x';
    let cursor = box[axis];
    checkpoint();
    for (const n of [...batch].sort((a, b) => a[axis] - b[axis])) {
      n.x = vertical ? box.x : cursor;
      n.y = vertical ? cursor : box.y;
      cursor += (vertical ? n.h : n.w) + 108;
    }
    refresh();
    changed();
    const aligned = region(batch);
    center(
      aligned,
      clamp(
        Math.min((els.canvas.clientWidth - 180) / aligned.w, (els.canvas.clientHeight - 172) / aligned.h),
        0.05,
        board.viewport.z,
      ),
    );
  }

  function boxSelect(g, p) {
    const x = Math.min(g.p.x, p.x),
      y = Math.min(g.p.y, p.y),
      w = Math.abs(p.x - g.p.x),
      h = Math.abs(p.y - g.p.y);
    const rect = el('Marquee');
    rect.hidden = false;
    Object.assign(rect.style, { left: cssPx(x), top: cssPx(y), width: cssPx(w), height: cssPx(h) });
    const items = board.nodes.filter(
      (n) => n.type !== 'grupo' && n.x + n.w > x && n.y + n.h > y && n.x < x + w && n.y < y + h,
    );
    selectBatch(items);
    el('Actions').hidden = true;
  }

  function noteStyle(n) {
    if (n.type !== 'nota') return {};
    const value = n.text.trim();
    if (/^#[a-f0-9]{6}$/i.test(value)) return { hex: value };
    if (/^https?:\/\/[^\s]+$/i.test(value)) {
      try {
        const url = new URL(value);
        if (!url.username && !url.password) return { url };
      } catch {
        /* texto em edição */
      }
    }
    return {};
  }

  function notePreview(n, copy) {
    const { url, hex } = noteStyle(n);
    if (!url && !hex) {
      copy.textContent = n.text || n.note;
      return;
    }
    copy.replaceChildren();
    if (url) {
      const open = make('a', 'cz-web', url.hostname.replace(/^www\./, ''));
      open.href = url.href;
      open.target = '_blank';
      open.rel = 'noreferrer noopener';
      open.draggable = false;
      open.insertAdjacentHTML('beforeend', icon('open'));
      copy.append(open, make('span', 'cz-url', url.pathname + url.search + url.hash));
    } else {
      const swatch = make('input', 'cz-swatch');
      swatch.type = 'color';
      swatch.value = hex;
      swatch.setAttribute('aria-label', 'Alterar cor');
      const name = make('span', 'cz-hex', hex.toUpperCase());
      let dirty = false;
      swatch.oninput = () => {
        if (!dirty) checkpoint();
        dirty = true;
        n.text = swatch.value.toUpperCase();
        name.textContent = n.text;
        changed();
      };
      swatch.onchange = () => {
        dirty = false;
      };
      copy.append(swatch, name);
    }
  }

  function select(n = null, e = null) {
    batch = [];
    closePanels();
    selected = n;
    edge = e;
    linking = null;
    linkSide = '';
    markHotPort(null);
    els.canvas.classList.remove('linking');
    if (!board) return;
    selection();
    wires();
    hint();
    if (edge) inspect();
  }
  function selection() {
    els.canvas.classList.toggle('batch', batch.length > 1);
    const ids = new Set(batch.map((n) => n.id));
    for (const item of els.nodes.children)
      item.classList.toggle('selected', ids.has(item.dataset.id) || item.dataset.id === selected?.id);
    actions();
  }

  const attachmentTypes = {
    imagem: ['image', 'Imagem', 'Anexar imagem de referência'],
    video: ['film', 'Vídeo', 'Anexar vídeo de referência'],
    audio: ['music', 'Áudio', 'Anexar áudio para usar no projeto'],
  };
  function promptTools(item, id) {
    const bar = make('div', 'cz-prompt-tools');
    bar.onmousedown = (e) => {
      if (item.contains(document.activeElement)) e.preventDefault();
    };
    const mic = button(
      bar,
      'mic',
      'Ditar neste prompt',
      () => {
        const n = nodeById(id);
        if (!n) return;
        if (recording && recording.promptId !== id) return toast('Encerre o ditado em andamento primeiro.');
        if (selected !== n) select(n);
        if (!recording) edit(n);
        voice(n);
      },
      'Ditar',
    );
    mic.className = 'cz-dictate';
    for (const [kind, [symbol, caption, title]] of Object.entries(attachmentTypes)) {
      const b = button(
        bar,
        symbol,
        title,
        () => {
          if (state.busy || recording) return toast('Conclua a operação atual primeiro.');
          const input = make('input');
          input.type = 'file';
          input.multiple = true;
          input.accept = Object.entries(state.info.extensions || {})
            .filter(([, k]) => k === kind)
            .map(([ext]) => '.' + ext)
            .join(',');
          input.onchange = () => attachFiles(id, Array.from(input.files), kind);
          input.click();
        },
        caption,
      );
      b.dataset.attach = kind;
      b.append(make('b'));
    }
    item.append(bar);
  }

  function promptMetadata() {
    const nodes = new Map(board.nodes.map((n) => [n.id, n]));
    const incoming = new Map(),
      targets = new Map();
    for (const e of board.edges) {
      const from = nodes.get(e.from),
        to = nodes.get(e.to);
      if (e.label === 'origina') continue;
      if (from?.file && from.role !== 'voz' && to?.type === 'instrucao') {
        if (!incoming.has(to.id)) incoming.set(to.id, []);
        incoming.get(to.id).push(from.file);
      }
      if (from?.type === 'instrucao' && to?.capture) {
        if (!targets.has(from.id)) targets.set(from.id, []);
        targets.get(from.id).push(to);
      }
    }
    for (const item of $$('.cz-node[data-type="instrucao"]', els.nodes)) {
      const id = item.dataset.id;
      const captures = targets.get(id) || [];
      const label = $('small', item);
      const c = captures[0]?.capture;
      label.textContent =
        captures.length > 1
          ? captures.length + ' capturas'
          : c
            ? c.kind === 'frame'
              ? 'Frame · ' + clock(c.start)
              : clock(c.start) + ' – ' + clock(c.end)
            : '';
      label.title = captures.map((n) => n.capture.rel + ' · ' + n.title).join('\n');
      const files = incoming.get(id) || [];
      for (const b of $$('[data-attach]', item)) {
        const kind = b.dataset.attach;
        const attached = files.filter((f) => f.kind === kind);
        $('b', b).textContent = attached.length || '';
        b.title = [attachmentTypes[kind][2], ...attached.map((f) => f.name)].join('\n');
        b.setAttribute('aria-label', b.title);
      }
    }
  }

  function showDictation(id, active) {
    const item = card(nodeById(id));
    if (!item) return;
    item.classList.toggle('dictating', active);
    for (const mic of $$('.cz-dictate, .cz-mic', item)) {
      const prompt = mic.classList.contains('cz-dictate');
      mic.classList.toggle('recording', active);
      mic.title = active
        ? prompt
          ? 'Parar e transcrever neste prompt'
          : 'Parar e transcrever neste cartão'
        : prompt
          ? 'Ditar neste prompt'
          : 'Ditar neste cartão';
      mic.setAttribute('aria-label', mic.title);
      const use = $('use', mic);
      if (use) use.setAttribute('href', active ? '#i-square' : '#i-mic');
      const span = $('span', mic);
      if (span) span.textContent = active ? 'Parar' : 'Ditar';
    }
  }

  function beginDictation(n) {
    if (!n) return;
    if (recording) {
      if (recording.promptId === n.id) {
        if (recording.state === 'recording') recording.stop();
        return;
      }
      return toast('Encerre o ditado em andamento primeiro.', 'warn');
    }
    if (state.busy) return toast('Conclua a operação atual primeiro.');
    if (!state.voice) return toast('Whisper indisponível. Configure o Python local em NEX_WHISPER_PYTHON.', 'warn');
    voice(n);
  }

  function nodeElement(n) {
    const item = make('article', 'cz-node');
    item.dataset.id = n.id;
    item.dataset.type = n.type;
    const head = make('div', 'cz-node-head');
    head.innerHTML = icon(icons[n.file?.kind || n.type] || 'note') + '<strong></strong><small></small>';
    $('strong', head).title = 'Clique duas vezes para editar o título';
    const paint = button(head, '', 'Mudar a cor do cartão', () => togglePalette(nodeById(n.id)));
    paint.classList.add('cz-paint');
    paint.innerHTML = '<span class="cz-paint-dot"></span>';
    if (!n.file && n.type !== 'instrucao') {
      const mic = button(head, 'mic', 'Ditar neste cartão', () => beginDictation(nodeById(n.id)));
      mic.classList.add('cz-mic');
    }
    button(head, 'info', 'Detalhes e instruções', () => {
      select(nodeById(n.id));
      inspect();
    });
    item.append(head);
    const file = n.file;
    if (file) {
      const media = make('div', 'media');
      const link = make('a', '', file.name);
      link.href = fileUrl(file.rel);
      link.target = '_blank';
      link.rel = 'noopener';
      if (['video', 'imagem', 'audio'].includes(file.kind)) {
        const player = make(file.kind === 'imagem' ? 'img' : file.kind);
        player.draggable = false;
        if (file.kind === 'imagem') player.alt = n.title;
        else {
          player.controls = true;
          player.preload = 'metadata';
          player.playsInline = true;
          player.addEventListener('play', () => pauseAll(player));
          player.addEventListener('loadedmetadata', () => {
            const live = nodeById(n.id);
            if (live?.playhead > 0 && Number.isFinite(player.duration))
              player.currentTime = Math.min(live.playhead, player.duration);
          });
          const remember = () => {
            const live = nodeById(n.id);
            if (live && card(live) === item && Math.abs((live.playhead || 0) - player.currentTime) > 0.005) {
              live.playhead = player.currentTime;
              changed();
            }
          };
          player.addEventListener('pause', remember);
          player.addEventListener('seeked', remember);
        }
        player.onerror = () => {
          link.textContent = 'Mídia indisponível no navegador · Abrir arquivo';
          link.classList.add('problem');
          media.append(link);
        };
        player.src = link.href;
        media.append(player);
      } else media.append(link);
      item.append(media);
    } else {
      const copy = make('div', 'copy');
      copy.dataset.hint =
        n.type === 'grupo'
          ? 'Clique duas vezes para descrever o tema'
          : n.type === 'skill'
            ? 'Escolha uma skill'
            : 'Clique duas vezes para escrever';
      if (n.type === 'instrucao') copy.dataset.hint = 'Clique duas vezes para escrever ou use o microfone';
      item.append(copy);
      if (n.type === 'instrucao') promptTools(item, n.id);
    }
    for (const side of sides) {
      const port = button(item, '', 'Arraste para ligar ou clique e escolha o destino', null);
      port.className = 'cz-port cz-port-' + side;
      port.dataset.side = side;
      port.title =
        'Arraste para ligar pela ' + sideNames[side].toLowerCase() + ' · ou clique e escolha o destino';
      port.setAttribute('aria-label', port.title);
    }
    const palette = make('div', 'cz-palette');
    palette.hidden = true;
    palette.setAttribute('role', 'group');
    palette.setAttribute('aria-label', 'Cor do cartão');
    for (const [value, label] of Object.entries(colorNames)) {
      const swatch = button(palette, '', label, null);
      swatch.classList.add('cz-color');
      swatch.dataset.color = value;
      const name = value === '' && n.type === 'grupo' ? 'Padrão' : label;
      swatch.title = name;
      swatch.setAttribute('aria-label', 'Cor ' + name.toLowerCase());
      swatch.style.setProperty('--swatch', papers[value] || (n.type === 'grupo' ? '#e6e3dc' : '#ffffff'));
      swatch.onclick = (event) => {
        event.stopPropagation();
        const live = nodeById(n.id);
        if (!live) return;
        checkpoint();
        live.color = value;
        update(live);
        closePalettes();
        changed();
      };
    }
    item.append(palette);
    for (const corner of ['nw', 'ne', 'se', 'sw']) {
      const handle = make('span', 'cz-handle');
      handle.dataset.corner = corner;
      Object.assign(handle.style, {
        left: corner.includes('w') ? '0' : '100%',
        top: corner.includes('n') ? '0' : '100%',
        cursor: corner + '-resize',
      });
      item.append(handle);
    }
    return item;
  }
  function geometry(n) {
    Object.assign(card(n).style, { left: cssPx(n.x), top: cssPx(n.y), width: cssPx(n.w), height: cssPx(n.h) });
  }
  function update(n) {
    const item = card(n);
    geometry(n);
    const paper = papers[n.color] || (n.type === 'grupo' ? '#e6e3dc' : '#ffffff');
    item.style.setProperty('--paper', paper);
    $('strong', item).textContent = (n.type === 'skill' && n.skill ? '$' + n.skill : n.title) || types[n.type];
    if (n.type !== 'instrucao')
      $('small', item).textContent = n.role && n.role !== 'referencia' ? roles[n.role] : '';
    const dot = $('.cz-paint-dot', item);
    if (dot) dot.style.background = paper;
    for (const swatch of $$('.cz-color', item)) {
      const on = (swatch.dataset.color || '') === (n.color || '');
      swatch.classList.toggle('active', on);
      swatch.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    item.title = n.note || '';
    const copy = $('.copy', item);
    if (!copy) return;
    if (n.type === 'skill')
      copy.dataset.hint = n.skill ? 'Clique duas vezes para definir como usar' : 'Escolha uma skill';
    if (copy.tagName !== 'TEXTAREA') notePreview(n, copy);
    Object.assign(copy.style, {
      fontSize: cssPx(n.fontSize || 18),
      fontWeight: n.bold ? '700' : '400',
      textAlign: n.align || 'left',
    });
  }
  function editTitle(n) {
    if (!n) return;
    const item = card(n),
      strong = item && $('.cz-node-head strong', item);
    if (!strong || $('.cz-title', item)) return;
    const input = make('input', 'cz-title');
    input.type = 'text';
    input.maxLength = 200;
    input.setAttribute('aria-label', 'Título do cartão');
    input.placeholder = types[n.type] || 'Título';
    const original = n.title || '';
    input.value = original;
    strong.hidden = true;
    strong.after(input);
    let first = true,
      done = false;
    const finish = () => {
      if (done) return;
      done = true;
      const live = nodeById(n.id);
      if (live) {
        const value = input.value.trim() || types[live.type] || 'Cartão';
        const dirty = live.title !== value;
        live.title = value;
        update(live);
        if (dirty || !first) {
          actions();
          changed();
        }
      }
      input.remove();
      strong.hidden = false;
    };
    input.oninput = () => {
      if (first) {
        checkpoint();
        first = false;
      }
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        input.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        input.value = original;
        input.blur();
      }
    };
    input.onblur = finish;
    input.focus({ preventScroll: true });
    input.select();
  }
  function edit(n) {
    if (!n || n.file) {
      if (n) inspect();
      return;
    }
    const old = $('.copy', card(n));
    if (!old || old.tagName === 'TEXTAREA') return;
    const field = make('textarea', 'copy');
    field.setAttribute('aria-label', 'Texto do cartão');
    if (n.type === 'instrucao') {
      field.placeholder = 'Digite ou dite o que deve mudar…';
      field.setAttribute('aria-label', 'Texto do prompt');
    } else if (n.type === 'grupo') {
      field.placeholder = 'Descreva o tema, o que entra e o que fica de fora…';
      field.setAttribute('aria-label', 'Descrição do tema');
    } else if (n.type === 'skill') {
      field.placeholder = 'Como usar esta skill…';
      field.setAttribute('aria-label', 'Como usar a skill');
    }
    field.value = n.text;
    field.maxLength = 20000;
    let first = true;
    field.oninput = () => {
      if (first) {
        checkpoint();
        first = false;
      }
      n.text = field.value;
      changed();
    };
    field.onblur = () => {
      field.replaceWith(old);
      const live = nodeById(n.id);
      if (live && card(live)) update(live);
    };
    old.replaceWith(field);
    update(n);
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }

  function create(type, at, attrs = {}) {
    const defaults = sizes[attrs.file?.kind || type] || sizes.documento;
    const w = attrs.w ?? defaults[0],
      h = attrs.h ?? defaults[1];
    const n = {
      id: uid('n'),
      type,
      w,
      h,
      x: at.x - w / 2,
      y: at.y - h / 2,
      title: types[type],
      text: '',
      note: '',
      role: '',
      color: { instrucao: 'amber', skill: 'blue', entrega: 'green' }[type] || '',
      groupId: '',
      fontSize: 18,
      align: 'left',
      bold: false,
      skill: '',
      ...attrs,
    };
    if (board.nodes.length >= 800) throw new Error('Limite de 800 cartões atingido.');
    board.nodes.push(n);
    return n;
  }

  function beside(n, kind) {
    const [w, h] = sizes[kind];
    const at = { x: n.x + n.w + 126 + w / 2, y: n.y + n.h / 2 };
    while (
      board.nodes.some(
        (i) =>
          i.type !== 'grupo' &&
          Math.abs(i.x + i.w / 2 - at.x) < (w + i.w) / 2 + 10 &&
          Math.abs(i.y + i.h / 2 - at.y) < (h + i.h) / 2 + 10,
      )
    )
      at.y += h + 42;
    return at;
  }
  function reveal(n, parent) {
    const { x, y, z } = board.viewport;
    if (
      x + n.x * z < 68 ||
      x + (n.x + n.w) * z > els.canvas.clientWidth - 20 ||
      y + n.y * z < 60 ||
      y + (n.y + n.h) * z > els.canvas.clientHeight - 42
    ) {
      if (!parent) center(n, Math.min(z, 1));
      else {
        const box = { x: Math.min(parent.x, n.x), y: Math.min(parent.y, n.y) };
        box.w = Math.max(parent.x + parent.w, n.x + n.w) - box.x;
        box.h = Math.max(parent.y + parent.h, n.y + n.h) - box.y;
        center(
          box,
          Math.max(
            0.05,
            Math.min(z, (els.canvas.clientWidth - 180) / box.w, (els.canvas.clientHeight - 160) / box.h),
          ),
        );
      }
    }
  }
  function add(type, at, parent = null, forward = false, attrs = {}, fromSide = '') {
    if (board.nodes.length >= 800) return toast('Limite de cartões atingido.');
    if (parent && board.edges.length >= 1200) return toast('Limite de ligações atingido.');
    mode('select');
    checkpoint();
    if (!parent && !at && atPoint(middle())) at = beside(atPoint(middle()), type);
    const n = create(type, at || (parent ? beside(parent, type) : middle()), attrs);
    if (parent) {
      const side = sideOf(fromSide);
      if (forward === 'origina' || (forward && type !== 'skill' && type !== 'instrucao'))
        connect(parent, n, forward === 'origina' ? 'origina' : 'aplica-se a', side ? { fromSide: side } : null);
      else connect(n, parent, 'aplica-se a', side ? { toSide: side } : null);
    }
    refresh();
    select(n);
    reveal(n, parent);
    changed();
    if (type === 'skill') {
      inspect();
      $('#czInspector input')?.focus();
    } else if (type === 'grupo') {
      editTitle(n);
    } else if (!noteStyle(n).url && !noteStyle(n).hex) edit(n);
    return n;
  }

  function removeSelected() {
    if (!selected && !edge) return;
    checkpoint();
    if (selected) {
      const ids = new Set((batch.length ? batch : [selected]).map((n) => n.id));
      for (const child of board.nodes) if (ids.has(child.groupId)) child.groupId = '';
      board.nodes = board.nodes.filter((n) => !ids.has(n.id));
      board.edges = board.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to));
      board.strokes = board.strokes.filter((s) => !ids.has(s.nodeId));
    } else board.edges = board.edges.filter((e) => e !== edge);
    select();
    refresh();
    changed();
  }

  function duplicate(n) {
    checkpoint();
    const copy = { ...n, id: uid('n'), x: n.x + 42, y: n.y + 42 };
    if (board.nodes.length >= 800) return toast('Limite de cartões atingido.');
    board.nodes.push(copy);
    board.strokes.push(
      ...board.strokes.filter((s) => s.nodeId === n.id).map((s) => ({ ...s, id: uid('s'), nodeId: copy.id })),
    );
    refresh();
    select(copy);
    changed();
  }

  function beginLink(n, side = '') {
    select(n);
    linking = n;
    linkSide = sideOf(side);
    els.canvas.classList.add('linking');
    el('Actions').hidden = true;
  }
  function actions() {
    const bar = el('Actions'),
      n = selected;
    bar.replaceChildren();
    bar.hidden = !n || tool !== 'select' || !!linking;
    if (bar.hidden) return;
    const addAction = (name, title, fn, caption) => button(bar, name, title, fn, caption);
    if (batch.length) {
      bar.append(make('span', 'cz-count', batch.length + ' cartões'));
      if (!batch.some((item) => item.type === 'grupo')) {
        addAction('', 'Organizar em linha', () => alignBatch(false), 'Linha');
        addAction('', 'Organizar em coluna', () => alignBatch(true), 'Coluna');
        addAction('grid', 'Agrupar em um tema (Ctrl+G)', groupBatch, 'Agrupar');
      }
      addAction('trash', 'Remover a seleção do quadro', removeSelected);
      positionActions();
      return;
    }
    const kind = n.file?.kind;
    if (kind === 'video') {
      addAction('camera', 'Capturar frame atual (C)', () => frame(n), 'Frame');
      const mark = marks.get(n.id);
      addAction(
        'range',
        mark == null ? 'Marcar início do trecho (A)' : 'Concluir trecho (B)',
        () => range(n),
        mark == null ? 'Trecho' : 'B · ' + clock(mark),
      );
      if (mark != null)
        addAction('x', 'Cancelar trecho', () => {
          marks.delete(n.id);
          actions();
        });
    }
    if (kind === 'audio') addAction('wave', 'Transcrever áudio', () => transcript(n), 'Transcrever');
    if (kind === 'video' && !n.capture) {
      addAction(
        '',
        'Alternar entre vídeo bruto e referência',
        () => {
          checkpoint();
          n.role = n.role === 'bruto' ? 'referencia' : 'bruto';
          update(n);
          actions();
          changed();
        },
        n.role === 'bruto' ? 'Bruto' : 'Referência',
      ).classList.toggle('active', n.role === 'bruto');
    }
    if (n.file)
      addAction(
        'text',
        'Escrever prompt ligado a este cartão',
        () => add('instrucao', null, n),
        n.capture ? 'Prompt' : '',
      );
    else if (n.type !== 'grupo') {
      addAction('pen', 'Editar o texto', () => {
        closePanels();
        edit(n);
      });
      const font = (delta) => {
        checkpoint();
        n.fontSize = clamp((n.fontSize || 18) + delta, 10, 120);
        update(n);
        changed();
      };
      addAction('', 'Diminuir fonte', () => font(-2), 'A−');
      addAction('', 'Aumentar fonte', () => font(2), 'A+');
      addAction(
        '',
        'Negrito',
        () => {
          checkpoint();
          n.bold = !n.bold;
          update(n);
          actions();
          changed();
        },
        'N',
      ).classList.toggle('active', n.bold);
    }
    addAction('link', 'Conectar a outro cartão', () => beginLink(n));
    addAction(
      'upload',
      'Adicionar referência a este cartão (arquivo do PC ou link da web)',
      () => openReference(n),
      'Referência',
    );
    addAction('info', 'Editar detalhes', () => inspect());
    addAction('trash', 'Remover do quadro', removeSelected);
    positionActions();
  }

  function inspect() {
    const n = selected,
      e = edge,
      pane = el('Inspector');
    if (!n && !e) return;
    closePanels();
    pane.replaceChildren();
    pane.hidden = false;
    const row = make('div', 'cz-row');
    row.append(make('h3', '', e ? 'Ligação' : types[n.type]));
    button(row, 'x', 'Fechar', () => (pane.hidden = true));
    pane.append(row);
    function field(label, obj, key, options = {}) {
      const wrap = make('label', '', label);
      const ctrl = make(options.values ? 'select' : options.rows ? 'textarea' : 'input');
      if (options.values)
        for (const [value, text] of Object.entries(options.values)) ctrl.add(new Option(text, value));
      if (options.rows) ctrl.rows = options.rows;
      ctrl.dataset.field = key;
      ctrl.value = obj[key] || '';
      ctrl.maxLength = options.max || 200;
      ctrl.placeholder = options.placeholder || '';
      let dirty = false;
      ctrl.onfocus = () => (dirty = false);
      ctrl.oninput = () => {
        if (!dirty) {
          checkpoint();
          dirty = true;
        }
        obj[key] = key === 'skill' ? ctrl.value.replace(/^\$+/, '').trim() : ctrl.value;
        if (n) update(n);
        if (e) wires();
        changed();
      };
      wrap.append(ctrl);
      pane.append(wrap);
      return ctrl;
    }
    if (e) {
      const title = (n) =>
        n.skill ? '$' + n.skill : n.title === types[n.type] && n.text ? n.text.slice(0, 65) : n.title;
      pane.append(make('p', '', title(nodeById(e.from)) + ' → ' + title(nodeById(e.to))));
      const relations = [...new Set([e.label, ...state.info.relations])];
      field('Relação', e, 'label', { values: Object.fromEntries(relations.map((v) => [v, v])) });
      const sideValues = { '': 'Automático', right: 'Direita', left: 'Esquerda', bottom: 'Baixo', top: 'Cima' };
      field('Sai pelo lado', e, 'fromSide', { values: sideValues });
      field('Chega pelo lado', e, 'toSide', { values: sideValues });
      field('O que fazer nesta ligação?', e, 'note', {
        rows: 4,
        max: 1200,
        placeholder: 'Use a paleta desta imagem só neste trecho.',
      });
      button(
        pane,
        'undo',
        'Inverter sentido',
        () => {
          checkpoint();
          [e.to, e.from] = [e.from, e.to];
          wires();
          inspect();
          changed();
        },
        'Inverter',
      );
      button(pane, 'trash', 'Remover ligação', removeSelected, 'Remover ligação');
      return;
    }
    if (n.type === 'skill') {
      const input = field('Skill para a IA executar', n, 'skill', {
        placeholder: 'Busque ou escreva o nome',
        max: 180,
      });
      input.setAttribute('list', 'czSkillList');
      pane.append(make('p', '', 'A IA recebe a skill e os cartões ligados a ela no prompt exportado.'));
    } else field('Título', n, 'title');
    if (n.file) {
      pane.append(make('p', '', n.file.rel + ' · ' + formatSize(n.file.size)));
      if (n.capture) {
        const c = n.capture;
        pane.append(make('p', '', c.rel + ' · ' + clock(c.start) + (c.end == null ? '' : ' – ' + clock(c.end))));
        const source = nodeById(c.source);
        if (source)
          button(
            pane,
            'play',
            'Localizar original',
            () => {
              center(source);
              select(source);
              const video = $('video', card(source));
              if (video) {
                video.pause();
                video.currentTime = c.start;
              }
            },
            'Ver no original',
          );
      }
      field('Papel no projeto', n, 'role', { values: roles });
      if (n.file.kind === 'video')
        button(pane, 'wave', 'Transcrever fala', () => transcript(n), 'Transcrever fala');
    }
    if (!n.file && n.type !== 'grupo') {
      field(n.type === 'skill' ? 'Como usar' : 'Texto', n, 'text', { rows: 5, max: 20000 });
      field('Alinhamento', n, 'align', { values: { left: 'Esquerda', center: 'Centro', right: 'Direita' } });
    }
    field('Instruções para a IA', n, 'note', {
      rows: 3,
      max: 6000,
      placeholder: 'O que aproveitar, mudar ou evitar?',
    });
    const groups = board.nodes.filter((i) => i.type === 'grupo');
    if (n.type !== 'grupo' && groups.length)
      field('Tema', n, 'groupId', {
        values: { '': 'Sem tema', ...Object.fromEntries(groups.map((i) => [i.id, i.title])) },
      });
    field('Cor do cartão', n, 'color', {
      values: {
        '': 'Branco',
        amber: 'Amarelo',
        blue: 'Azul',
        green: 'Verde',
        rose: 'Rosa',
        orange: 'Laranja',
        gray: 'Cinza',
      },
    });
    button(pane, 'copy', 'Duplicar cartão', () => duplicate(n), 'Duplicar');
    button(pane, 'trash', 'Remover do quadro', removeSelected, 'Remover do quadro');
    if (/^(referencias|saida)\//i.test(n.file?.rel || '')) {
      const del = make('details');
      del.append(make('summary', '', 'Arquivo no disco'));
      button(
        del,
        'trash',
        'Excluir arquivo da pasta',
        () =>
          task(async () => {
            if (!confirm('Apagar definitivamente ' + n.file.rel + ' da pasta? Esta ação não pode ser desfeita.'))
              return;
            await post('delete-file', { dir: board.folder, rel: n.file.rel });
            state.inventory = state.inventory.filter((f) => f.rel !== n.file.rel);
            for (const item of board.nodes.filter((i) => i.file?.rel === n.file.rel)) {
              selected = item;
              removeSelected();
            }
            undo = [];
            redo = [];
            historyButtons();
            await save();
          }),
        'Excluir arquivo da pasta',
      );
      pane.append(del);
    }
  }

  function menu(anchor, from = null, at = null, side = '') {
    const box = el('Menu'),
      r = els.canvas.getBoundingClientRect();
    if (!from && !box.hidden) {
      box.hidden = true;
      return;
    }
    closePanels();
    box.replaceChildren();
    const option = (name, title, fn) =>
      button(
        box,
        name,
        title,
        () => {
          box.hidden = true;
          fn();
        },
        title,
      );
    if (from) option('text', 'Texto', () => add('nota', at, from, true, {}, side));
    for (const type of ['instrucao', 'skill', 'entrega', 'grupo']) {
      option(icons[type], types[type], () => add(type, at, from, true, {}, side));
    }
    if (!from) {
      option('circle', 'Amostra de cor', () =>
        add('nota', null, null, false, { title: 'Cor', role: 'estilo', text: '#FF4D0D', w: 190, h: 154 }),
      );
      option('download', 'Puxar do disco', () => importLocal('pick-files'));
      option('folder', 'Importar pasta', () => importLocal('folder'));
      option('grid', 'Organizar cartões', () => tidy());
      option('copy', 'Copiar caminho', () => copy(board.folder));
    }
    box.hidden = false;
    box.style.left = cssPx(clamp(anchor.x - r.left, 8, r.width - box.offsetWidth - 8));
    box.style.top = cssPx(clamp(anchor.y - r.top, 8, r.height - box.offsetHeight - 8));
  }

  function atPoint(p) {
    const hits = board.nodes.filter((n) => p.x >= n.x && p.y >= n.y && p.x <= n.x + n.w && p.y <= n.y + n.h);
    return (
      (hits.includes(selected) && selected.type !== 'grupo' && selected) ||
      hits.reverse().find((n) => n.type !== 'grupo') ||
      hits[0]
    );
  }
  // Acha uma porta perto do ponteiro, em coordenadas do quadro. Usar geometria
  // evita depender do pointer capture, que redireciona os eventos para o canvas.
  function portAt(p, exceptId = '') {
    const threshold = 14 / board.viewport.z;
    let best = null,
      bestDistance = threshold;
    for (const n of board.nodes) {
      if (n.id === exceptId) continue;
      for (const side of sides) {
        const at = sidePoint(n, side, 6 / board.viewport.z);
        const distance = Math.hypot(at.x - p.x, at.y - p.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { node: n, side };
        }
      }
    }
    return best;
  }
  function portElement(n, side) {
    return card(n)?.querySelector('.cz-port[data-side="' + side + '"]') || null;
  }
  function eraseAt(p) {
    const paths = el('Ink').children;
    for (let i = paths.length - 1; i >= 0; i--) {
      const line = paths[i],
        prev = line.getAttribute('stroke-width');
      line.setAttribute('stroke-width', Number(prev) + 14 / board.viewport.z);
      const hit = line.isPointInStroke(new DOMPoint(p.x, p.y));
      line.setAttribute('stroke-width', prev);
      if (hit) {
        if (!gesture.mutated) checkpoint();
        gesture.mutated = true;
        board.strokes.splice(i, 1);
        line.remove();
        hint();
      }
    }
  }

  function draw(p) {
    const { stroke, n } = gesture;
    const xy = n ? [((p.x - n.x) * 10000) / n.w, ((p.y - n.y) * 10000) / n.h] : [p.x, p.y];
    stroke.points.push(xy.map((v) => Math.round(v * 100) / 100));
    if (stroke.points.length === 1) stroke.points.push([xy[0] + 0.01, xy[1] + 0.01]);
    const line = el('Ink').lastElementChild;
    const sample = el('Ink').createSVGPoint();
    sample.x = p.x;
    sample.y = p.y;
    if (!line.points.numberOfItems) {
      const dot = el('Ink').createSVGPoint();
      dot.x = p.x + 0.01;
      dot.y = p.y + 0.01;
      line.points.appendItem(dot);
    }
    line.points.appendItem(sample);
  }

  function pointerDown(e) {
    if (e.button > 1 || gesture || !board) return;
    const p = world(e.clientX, e.clientY),
      item = e.target.closest('.cz-node');
    const n = nodeById(item?.dataset.id);
    const start = (kind, extra = {}) => {
      e.preventDefault();
      if (document.activeElement !== els.canvas) els.canvas.focus({ preventScroll: true });
      els.canvas.setPointerCapture(e.pointerId);
      gesture = { kind, p, id: e.pointerId, x: e.clientX, y: e.clientY, ...extra };
    };
    if (tool === 'hand' || space || e.button === 1) {
      start('pan', { v: { ...board.viewport } });
    } else if (tool === 'erase') {
      start('erase');
      eraseAt(p);
    } else if (tool === 'pen') {
      const owner = atPoint(p);
      const player = owner && $('img,video', card(owner));
      const aspect =
        player && (player.videoWidth || player.naturalWidth) / (player.videoHeight || player.naturalHeight);
      if (player?.tagName === 'VIDEO') {
        player.pause();
        owner.playhead = player.currentTime;
      }
      checkpoint();
      const stroke = {
        id: uid('s'),
        nodeId: owner?.id || '',
        aspect: aspect || 0,
        time: player?.currentTime ?? null,
        points: [],
        color: penColor,
        width: penWidth / board.viewport.z,
      };
      board.strokes.push(stroke);
      start('draw', { stroke, n: inkRect(owner, aspect), mutated: true });
      el('Ink').insertAdjacentHTML('beforeend', lineInk(stroke));
      draw(p);
      hint();
    } else if (linking) {
      e.preventDefault();
      const a = linking,
        side = linkSide;
      const targetSide = e.target.closest('.cz-port')?.dataset.side || '';
      select();
      if (n) finishLink(a, n, side, targetSide);
      else menu({ x: e.clientX, y: e.clientY }, a, p, side);
    } else if (n) {
      if (isInput(e.target)) return;
      if (e.target.closest('.cz-palette')) return;
      if (e.target.closest('.cz-paint')) {
        state.click = null;
        return;
      }
      if (e.shiftKey && !e.target.closest('.cz-handle,.cz-port,button,a')) {
        e.preventDefault();
        const prev = batch.length ? batch : selected ? [selected] : [];
        selectBatch(prev.includes(n) ? prev.filter((item) => item !== n) : [...prev, n]);
        return;
      }
      if (e.target.closest('.cz-port')) {
        const side = e.target.closest('.cz-port').dataset.side;
        beginLink(n, side);
        start('link', { n, side });
      } else if (e.target.dataset.corner) {
        start('resize', { n, corner: e.target.dataset.corner, original: { ...n } });
      } else {
        if (selected !== n && !batch.includes(n)) select(n);
        else closePanels();
        const video = e.target.closest('video');
        if (e.target.closest('audio,a,button') || (video && e.clientY > video.getBoundingClientRect().bottom - 52))
          return;
        const picked = batch.length ? batch : [n];
        const items = [...new Set(picked.flatMap((i) => (i.type === 'grupo' ? [i, ...childrenOf(i.id)] : [i])))];
        const area = e.target.closest('.cz-node-head strong')
          ? 'title'
          : e.target.closest('.copy')
            ? 'body'
            : 'card';
        start('move', { n, video, area, items: items.map((obj) => ({ obj, x: obj.x, y: obj.y })) });
      }
    } else if (e.shiftKey) {
      select();
      start('marquee');
    } else if (e.target.closest('[data-edge]')) {
      const id = e.target.closest('[data-edge]').dataset.edge;
      select(
        null,
        board.edges.find((i) => i.id === id),
      );
    } else {
      select();
      start('pan', { v: { ...board.viewport } });
    }
  }

  function pointerMove(e) {
    if (!board) return;
    const g = gesture,
      p = world(e.clientX, e.clientY);
    if (linking) {
      wires(p);
      $('.cz-node.target')?.classList.remove('target');
      const hit = portAt(p, linking.id);
      const target = hit?.node || atPoint(p);
      if (target && target !== linking) card(target)?.classList.add('target');
      markHotPort(hit ? portElement(hit.node, hit.side) : null);
    }
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (g.kind === 'marquee') return boxSelect(g, p);
    if (g.kind === 'draw') {
      draw(p);
      return;
    }
    if (g.kind === 'erase') {
      eraseAt(p);
      return;
    }
    if (!g.moved && Math.hypot(dx, dy) < 3) return;
    if (!g.moved && ['move', 'resize'].includes(g.kind)) {
      checkpoint();
      g.mutated = true;
    }
    g.moved = true;
    if (g.kind === 'link') return;
    if (g.kind === 'pan') {
      board.viewport.x = g.v.x + dx;
      board.viewport.y = g.v.y + dy;
      els.canvas.classList.add('dragging');
      view();
      return;
    }
    const z = board.viewport.z;
    if (g.kind === 'move') {
      els.canvas.classList.add('dragging');
      for (const { obj, x, y } of g.items) {
        obj.x = clamp(x + dx / z, -500000, 500000);
        obj.y = clamp(y + dy / z, -500000, 500000);
        geometry(obj);
      }
    } else if (g.kind === 'resize') {
      const { n, original: o, corner } = g,
        west = corner.includes('w'),
        north = corner.includes('n');
      n.w = clamp(o.w + (west ? -dx : dx) / z, 120, 6000);
      n.h = clamp(o.h + (north ? -dy : dy) / z, 90, 6000);
      if (e.shiftKey) n.h = clamp((n.w * o.h) / o.w, 90, 6000);
      n.x = o.x + (west ? o.w - n.w : 0);
      n.y = o.y + (north ? o.h - n.h : 0);
      geometry(n);
    }
    wires();
    ink();
    positionActions();
  }
  function pointerUp(e) {
    const g = gesture;
    if (!g || g.id !== e.pointerId) return;
    gesture = null;
    if (g.kind === 'marquee') {
      el('Marquee').hidden = true;
      selection();
      return;
    }
    els.canvas.classList.remove('dragging');
    $('.cz-node.target')?.classList.remove('target');
    if (g.mutated || (g.moved && g.kind === 'pan')) changed();
    if (e.type === 'pointercancel') {
      select();
      return;
    }
    if (g.kind === 'link' && g.moved) {
      const p = world(e.clientX, e.clientY),
        hit = portAt(p, g.n.id),
        target = hit?.node || atPoint(p),
        targetSide = hit?.side || '';
      select();
      if (target) finishLink(g.n, target, g.side, targetSide);
      else menu({ x: e.clientX, y: e.clientY }, g.n, p, g.side);
    }
    if (!g.moved && g.kind === 'move' && g.video) {
      if (g.video.paused) g.video.play().catch(failure);
      else g.video.pause();
    }
    // O pointer capture redireciona o clique para o plano. Detectar o duplo clique
    // pelas coordenadas impede que uma reprodução ou um arrasto crie texto.
    if (!g.moved && !g.video && ['move', 'pan'].includes(g.kind) && tool === 'select' && !space && e.button === 0) {
      const old = state.click;
      if (
        old &&
        old.n === g.n &&
        performance.now() - old.time < 380 &&
        Math.hypot(old.x - e.clientX, old.y - e.clientY) < 5
      ) {
        state.click = null;
        if (g.n) {
          if (batch.length) select(g.n);
          const live = nodeById(g.n.id) || g.n;
          if (g.area === 'title') editTitle(live);
          else if (live.file) inspect();
          else if (live.type === 'grupo') {
            const copy = $('.copy', card(live));
            if (g.area === 'body' || copy?.tagName === 'TEXTAREA') edit(live);
            else editTitle(live);
          } else edit(live);
        } else add('nota', g.p);
      } else state.click = { x: e.clientX, y: e.clientY, n: g.n, time: performance.now() };
    } else state.click = null;
  }

  function pauseAll(except) {
    for (const media of $$('audio,video', els.nodes)) if (media !== except) media.pause();
  }

  async function upload(file, name = file.name, origin = 'arraste') {
    const result = await api('upload?dir=' + encodeURIComponent(board.folder), {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'x-file-name': encodeURIComponent(name),
        'x-origin': encodeURIComponent(origin),
      },
      body: file,
    });
    state.inventory = result.inventory;
    return result.file;
  }

  function fileNode(file, at, attrs = {}) {
    return create('arquivo', at, { file, title: stem(file.name), role: 'referencia', ...attrs });
  }
  function canAttach(id) {
    const prompt = nodeById(id);
    if (prompt?.type !== 'instrucao') throw new Error('O prompt foi removido. Confira os arquivos na pasta.');
    if (board.nodes.length >= 800 || board.edges.length >= 1200)
      throw new Error('Limite de cartões ou ligações atingido.');
    return prompt;
  }

  function placeLinkedAsset(target, file, dictation = false) {
    const audio = file.kind === 'audio';
    const [w, h] = audio ? sizes.audio : [256, 184];
    const x = target.x + target.w + 126;
    // Distribui os anexos acima e abaixo da linha do cartão sem cobrir outros cartões.
    let y = target.y + (target.h - h) / 2;
    const column = board.nodes.filter((n) => n.type !== 'grupo' && n.x < x + w + 12 && n.x + n.w > x - 12);
    const overlaps = (top) => column.some((n) => n.y < top + h + 12 && n.y + n.h > top - 12);
    if (overlaps(y)) {
      const slots = column.flatMap((n) => [n.y + n.h + 28, n.y - h - 28]);
      y = slots.sort((a, b) => Math.abs(a - y) - Math.abs(b - y)).find((top) => !overlaps(top));
    }
    const asset = fileNode(
      file,
      { x: x + w / 2, y: y + h / 2 },
      { w, h, role: dictation ? 'voz' : audio ? 'trilha' : 'referencia' },
    );
    if (dictation) asset.title = 'Ditado';
    connect(asset, target, dictation ? 'origina' : audio ? 'áudio de uso' : 'referência');
    return asset;
  }
  function linkFile(id, file, dictation = false) {
    return placeLinkedAsset(canAttach(id), file, dictation);
  }
  // O ditado direto no cartão vale para qualquer cartão de texto, inclusive temas.
  function linkDictation(id, file) {
    const target = nodeById(id);
    if (!target) throw new Error('O cartão foi removido. Confira o quadro.');
    if (board.nodes.length >= 800 || board.edges.length >= 1200)
      throw new Error('Limite de cartões ou ligações atingido.');
    return placeLinkedAsset(target, file, true);
  }

  function attachFiles(id, files, expected) {
    if (!files.length) return;
    return task(async () => {
      const prompt = canAttach(id);
      let added = 0;
      let failed = '';
      for (const f of files) {
        const kind = state.info.extensions?.[f.name.split('.').pop().toLowerCase()];
        if (!attachmentTypes[kind] || (expected && kind !== expected)) {
          failed = state.info.extensions
            ? 'Escolha uma mídia compatível com o botão ou solte a mídia no prompt.'
            : 'Reinicie o Nex-Frame para atualizar os anexos.';
          continue;
        }
        try {
          canAttach(id);
          progress('Anexando ' + f.name);
          const file = await upload(f);
          if (!added) checkpoint();
          linkFile(id, file);
          added++;
        } catch (err) {
          failed = err.message;
        } finally {
          progress();
        }
      }
      if (added) {
        refresh();
        if (selected === prompt) {
          const neighbors = board.edges
            .filter((e) => e.to === id || e.from === id)
            .map((e) => nodeById(e.to === id ? e.from : e.to))
            .filter((n) => n?.file);
          const box = region([prompt, ...neighbors]);
          if (box.w <= 1650 && box.h <= 970) reveal(box, prompt);
        }
        changed();
        await save();
      }
      if (failed) failure(new Error(failed));
    });
  }

  async function dictateInto(id, file) {
    checkpoint();
    const audio = linkDictation(id, file);
    refresh();
    changed();
    await save();
    progress('Transcrevendo no computador…');
    try {
      const { text } = await post('transcribe', { dir: board.folder, rel: audio.file.rel });
      // Ler o texto atual só agora. A pessoa pode continuar escrevendo ou trocar de cartão.
      const target = nodeById(id);
      if (!target || !board.edges.some((e) => e.from === audio.id && e.to === id && e.label === 'origina'))
        return toast('O ditado foi desvinculado. Nenhum texto foi alterado.');
      if (!text.trim()) return toast('Não consegui reconhecer a fala. O áudio foi salvo no quadro.');
      const value = target.text + (target.text && !/\s$/.test(target.text) ? ' ' : '') + text.trim();
      if (value.length > 20000)
        throw new Error('O ditado excede o espaço deste cartão. O áudio foi salvo no quadro.');
      checkpoint();
      target.text = value;
      const field =
        $('textarea.copy', card(target)) ||
        (selected === target && !el('Inspector').hidden && $('#czInspector [data-field="text"]'));
      if (field) {
        const { selectionStart: a, selectionEnd: b, value: old } = field;
        field.value = value;
        if (a !== old.length || b !== a) field.setSelectionRange(a, b);
        else field.scrollTop = field.scrollHeight;
      }
      update(target);
      changed();
      await save();
      if (selected !== target) toast('Ditado acrescentado ao cartão.');
    } finally {
      progress();
    }
  }

  function placeFiles(files, at) {
    if (!files.length) return;
    mode('select');
    checkpoint();
    const first = !board.nodes.length,
      point = at || middle();
    const cols = Math.ceil(Math.sqrt(files.length));
    let last;
    for (const [i, file] of files.entries()) {
      if (board.nodes.length >= 800) {
        toast('Limite atingido. Os demais arquivos estão na pasta.');
        break;
      }
      const pos =
        !at && !first
          ? beside(board.nodes.at(-1), file.kind)
          : { x: point.x + (i % cols) * 438, y: point.y + Math.floor(i / cols) * 310 };
      last = fileNode(file, pos);
    }
    refresh();
    select(last);
    changed();
    if (files.length > 1) fit();
    else if (last && !at) reveal(last);
    return last;
  }
  function importFiles(files, at) {
    return task(async () => {
      const added = [];
      for (const f of files) {
        status('Copiando…', 'pending');
        try {
          added.push(await upload(f));
        } catch (e) {
          failure(e);
        }
      }
      if (added.length) {
        placeFiles(added, at);
        await save();
      } else status();
    });
  }
  function importLocal(route, paths, at) {
    return task(async () => {
      if (route === 'folder') {
        const { path } = await post('pick-folder', {});
        if (!path) return;
        route = 'import-paths';
        paths = [path];
      }
      const data = await post(route, { dir: board.folder, paths });
      state.inventory = data.inventory;
      if (!data.canceled && !data.files.length) return toast('Nenhum arquivo encontrado.');
      placeFiles(data.files, at);
      await save();
    });
  }
  function referenceUrl(value) {
    let text = String(value || '').trim();
    if (!text) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = 'https://' + text;
    try {
      const url = new URL(text);
      if (!/^https?:$/i.test(url.protocol) || url.username || url.password) return '';
      return url.href;
    } catch {
      return '';
    }
  }
  function openReference(n) {
    const live = nodeById(n?.id);
    if (!live) return;
    closePanels();
    state.refTarget = live.id;
    els.refTarget.textContent = `A referência fica ligada a "${live.title}" e entra no prompt como material de consulta.`;
    els.refUrl.value = '';
    els.refModal.hidden = false;
    setTimeout(() => els.refUrl.focus(), 30);
  }
  function closeReference() {
    state.refTarget = '';
    els.refModal.hidden = true;
  }
  function placeReferences(files, target) {
    const live = nodeById(target.id);
    if (!live || !files.length) return [];
    checkpoint();
    const linked = [];
    for (const file of files) {
      if (board.nodes.length >= 800 || board.edges.length >= 1200) {
        toast('Limite de cartões ou ligações atingido.');
        break;
      }
      const asset = fileNode(file, beside(live, file.kind));
      connect(asset, live, 'referência');
      linked.push(asset);
    }
    if (!linked.length) return [];
    refresh();
    select(live);
    reveal(linked.at(-1), live);
    changed();
    return linked;
  }
  function referenceFromPc(targetId) {
    return task(async () => {
      if (!nodeById(targetId)) return;
      const data = await post('pick-files', { dir: board.folder });
      state.inventory = data.inventory;
      if (data.canceled) return;
      if (!data.files.length) return toast('Nenhum arquivo encontrado.');
      const target = nodeById(targetId);
      if (!target) return;
      status('Ligando referências…', 'pending');
      const linked = placeReferences(data.files, target);
      await save();
      status();
      if (linked.length)
        toast(
          linked.length === 1 ? 'Referência ligada ao cartão.' : `${linked.length} referências ligadas ao cartão.`,
        );
    });
  }
  async function referenceFromLink(targetId, value) {
    const href = referenceUrl(value);
    if (!href) return toast('Digite um link válido começando por http:// ou https://.', 'error');
    const target = nodeById(targetId);
    if (!target) return;
    if (board.nodes.length >= 800 || board.edges.length >= 1200)
      return toast('Limite de cartões ou ligações atingido.');
    let title = 'Link de referência';
    try {
      title = new URL(href).hostname.replace(/^www\./, '') || title;
    } catch {
      /* usa o título padrão */
    }
    checkpoint();
    const asset = create('nota', beside(target, 'nota'), {
      title: title.slice(0, 200),
      role: 'referencia',
      text: href,
      w: 264,
      h: 148,
    });
    connect(asset, target, 'referência');
    refresh();
    select(nodeById(target.id));
    reveal(asset, nodeById(target.id));
    changed();
    await save();
    toast('Link ligado como referência.');
  }
  function pasteText(text, at) {
    const paths = text
      .trim()
      .split(/\r?\n/)
      .map((t) => t.trim().replace(/^"|"$/g, ''));
    if (paths.every((p) => /^[A-Za-z]:[\\/]/.test(p))) importLocal('import-paths', paths, at);
    else if (text.trim()) {
      const { url, hex } = noteStyle({ type: 'nota', text });
      if (url) add('nota', at, null, false, { title: 'Link', role: 'referencia', text: url.href, h: 134 });
      else if (hex)
        add('nota', at, null, false, { title: 'Cor', role: 'estilo', text: hex.toUpperCase(), w: 190, h: 154 });
      else {
        const parts = text.match(/[\s\S]{1,20000}/g) || [];
        for (const [i, part] of parts.entries()) add('nota', i ? null : at, null, false, { text: part });
      }
    }
  }

  function capture(n, kind, start, end = null) {
    return { source: n.id, rel: n.file.rel, kind, start, end };
  }
  function resultCard(n, file, c, title) {
    if (!nodeById(n.id)) return placeFiles([file]);
    if (board.nodes.length >= 800) return toast('Captura salva na pasta. Limite de cartões atingido.');
    checkpoint();
    const result = fileNode(file, beside(n, file.kind), { title, capture: c });
    connect(n, result, 'origina');
    refresh();
    select(result);
    reveal(result, n);
    changed();
  }
  function frame(n) {
    task(async () => {
      const video = $('video', card(n));
      if (video.readyState < 2 || video.seeking) throw new Error('Espere o frame aparecer e tente de novo.');
      video.pause();
      const at = video.currentTime,
        canvas = make('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('O navegador não conseguiu capturar este frame.');
      const file = await upload(blob, 'frame-' + Math.round(at * 1000) + '.png', n.file.rel);
      resultCard(n, file, capture(n, 'frame', at), 'Frame · ' + clock(at));
    });
  }
  function range(n) {
    const video = $('video', card(n));
    if (video.readyState < 1) return toast('Espere o vídeo carregar.');
    const end = video.currentTime,
      start = marks.get(n.id);
    if (start == null) {
      marks.set(n.id, end);
      actions();
      toast('Início em ' + clock(end) + '. Avance o vídeo e marque B.');
      return;
    }
    if (end - start < 0.04) return toast('Avance o vídeo para marcar o fim do trecho.');
    video.pause();
    task(async () => {
      progress('Criando trecho…');
      try {
        const data = await post('clip', { dir: board.folder, rel: n.file.rel, start, end });
        state.inventory = data.inventory;
        marks.delete(n.id);
        resultCard(n, data.file, capture(n, 'trecho', start, end), 'Trecho · ' + clock(start) + ' – ' + clock(end));
      } finally {
        progress();
      }
    });
  }
  function progress(text = '', stop = null) {
    const bar = el('Recording');
    clearInterval(state.progressTimer);
    bar.hidden = !text;
    bar.textContent = text;
    if (text && !stop) {
      const start = Date.now();
      state.progressTimer = setInterval(() => {
        bar.textContent = text + ' · ' + clock((Date.now() - start) / 1000).slice(0, -4);
      }, 1000);
    }
    bar.disabled = !stop;
    bar.onclick = stop ? () => stop() : null;
    el('Voice').classList.toggle('active', !!stop);
  }
  async function speechCard(n, target) {
    progress('Transcrevendo no computador…');
    try {
      const { text } = await post('transcribe', { dir: board.folder, rel: n.file.rel });
      const background = !active() || isInput(document.activeElement);
      let last;
      for (const part of text.match(/[\s\S]{1,20000}/g) || []) {
        const live = nodeById(n.id);
        const attrs = { text: part, title: 'Prompt de voz' };
        if (background) {
          checkpoint();
          last = create('instrucao', live ? beside(live, 'instrucao') : middle(), attrs);
          els.nodes.append(nodeElement(last));
          update(last);
          if (live) connect(live, last, 'origina');
          changed();
        } else last = add('instrucao', null, live, 'origina', attrs);
        if (!last) return;
        if (target && nodeById(target.id)) connect(last, target);
        wires();
      }
      if (last) {
        await save();
        if (background) toast('O prompt de voz foi salvo no quadro.');
      }
    } finally {
      progress();
    }
  }
  function transcript(n) {
    return task(() => speechCard(n));
  }

  async function voice(forced = null) {
    if (recording) {
      if (recording.state === 'recording') recording.stop();
      return;
    }
    if (state.busy) return;
    if (!state.voice) return toast('Whisper indisponível. Configure o Python local em NEX_WHISPER_PYTHON.', 'warn');
    const target = forced || selected;
    pauseAll();
    let stream;
    state.busy = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream),
        chunks = [];
      if (target && !target.file && (forced || target.type === 'instrucao')) rec.promptId = target.id;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(tick);
        if (rec.promptId) showDictation(rec.promptId, false);
        recording = null;
        progress();
        if (!chunks.length) return toast('Nenhum áudio gravado.');
        await task(async () => {
          const file = await upload(
            new Blob(chunks, { type: rec.mimeType }),
            'ditado-' + Date.now() + '.weba',
            'microfone',
          );
          if (rec.promptId) return dictateInto(rec.promptId, file);
          const n = placeFiles([file]);
          if (!n) return;
          n.role = 'voz';
          n.title = 'Ditado';
          update(n);
          changed();
          await save();
          await speechCard(n, target);
        });
      };
      rec.start(1000);
      recording = rec;
      if (rec.promptId) showDictation(rec.promptId, true);
      const start = Date.now();
      const show = () =>
        progress('Parar e transcrever · ' + clock((Date.now() - start) / 1000).slice(0, -4), voice);
      const tick = setInterval(show, 500);
      show();
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      toast('Não foi possível gravar. Verifique a permissão do microfone.', 'error');
    } finally {
      state.busy = false;
    }
  }

  // Composição local para o agente ver os traços sobre o conteúdo dos cartões.
  function preview() {
    const b = bounds() || { x: 0, y: 0, w: 480, h: 270 };
    const canvas = make('canvas'),
      scale = Math.min(2, 3600 / Math.max(b.w + 80, b.h + 80));
    canvas.width = Math.ceil((b.w + 80) * scale);
    canvas.height = Math.ceil((b.h + 80) * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fcfbf9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.translate(40 - b.x, 40 - b.y);
    for (const e of board.edges) {
      const { d, x, y } = pathFor(nodeById(e.from), nodeById(e.to), e);
      ctx.strokeStyle = '#968a7d';
      ctx.lineWidth = 2;
      ctx.stroke(new Path2D(d));
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      const length = path.getTotalLength(),
        tip = path.getPointAtLength(length),
        base = path.getPointAtLength(Math.max(0, length - 12));
      const angle = Math.atan2(tip.y - base.y, tip.x - base.x);
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-12, -6);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fillStyle = '#968a7d';
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#514638';
      ctx.font = '13px Segoe UI';
      ctx.textAlign = 'center';
      ctx.fillText(e.label, x, y - 6);
    }
    for (const n of [...board.nodes].sort((a, b) => Number(b.type === 'grupo') - Number(a.type === 'grupo'))) {
      const { x, y, w, h } = n;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fillStyle = n.type === 'grupo' ? '#ededed80' : papers[n.color] || 'white';
      ctx.fill();
      ctx.strokeStyle = '#ded8d0';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#332f2a';
      ctx.font = '600 13px Segoe UI';
      ctx.textAlign = 'left';
      ctx.fillText(n.skill ? '$' + n.skill : n.title, x + 12, y + 23, w - 24);
      const media = $('img,video', card(n));
      const { hex } = noteStyle(n);
      if (hex) {
        ctx.fillStyle = hex;
        ctx.fillRect(x + 12, y + 38, w - 24, h - 70);
        ctx.fillStyle = '#38332e';
        ctx.fillText(hex, x + 12, y + h - 10);
      } else if (media) {
        const mw = media.videoWidth || media.naturalWidth,
          mh = media.videoHeight || media.naturalHeight;
        if (mw && mh && (media.tagName === 'IMG' || media.readyState >= 2)) {
          const s = Math.min(w / mw, (h - 35) / mh);
          ctx.drawImage(media, x + (w - mw * s) / 2, y + 35 + (h - 35 - mh * s) / 2, mw * s, mh * s);
        }
      } else {
        const size = n.fontSize || 18;
        ctx.font = `${n.bold ? 'bold ' : ''}${size}px Segoe UI`;
        ctx.textAlign = n.align || 'left';
        let pos = y + 40 + size;
        const left = n.align === 'center' ? x + w / 2 : n.align === 'right' ? x + w - 14 : x + 14;
        for (const line of (n.text || n.note || n.file?.name || '').split('\n')) {
          let segment = '';
          for (const word of line.split(' ')) {
            if (segment && ctx.measureText(segment + word).width > w - 28) {
              ctx.fillText(segment, left, pos);
              pos += size * 1.36;
              segment = '';
            }
            segment += word + ' ';
          }
          ctx.fillText(segment, left, pos);
          pos += size * 1.36;
          if (pos > y + h) break;
        }
      }
      ctx.restore();
    }
    for (const s of board.strokes) {
      ctx.beginPath();
      ctx.lineWidth = s.width;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = s.color;
      for (const p of inkPoints(s)) ctx.lineTo(...p);
      ctx.stroke();
    }
    const data = canvas.toDataURL('image/png');
    if (data.length <= 32000000) return data;
    const small = make('canvas');
    small.width = Math.ceil(canvas.width / 2);
    small.height = Math.ceil(canvas.height / 2);
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL('image/png');
  }

  function exportBoard() {
    return task(async () => {
      pauseAll();
      els.view.inert = true;
      try {
        await save();
        const media = $$('img,video', els.nodes);
        await Promise.race([
          Promise.all(
            media.map((m) =>
              m.tagName === 'IMG'
                ? m.decode().catch(() => {})
                : (m.readyState >= 2 && !m.seeking) || m.error
                  ? null
                  : new Promise((resolve) => {
                      m.addEventListener(m.seeking ? 'seeked' : 'loadeddata', resolve, { once: true });
                      m.addEventListener('error', resolve, { once: true });
                    }),
            ),
          ),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
        await save();
        const result = await post('export', { dir: board.folder, preview: preview() });
        el('ExportMeta').textContent = result.paths.folder;
        const count = board.nodes.length,
          connections = board.edges.length;
        const issues = result.warnings || [];
        if (!state.info.extensions && board.nodes.some((n) => n.type === 'instrucao'))
          issues.push(
            'Servidor antigo. Salve o quadro, use o atalho Parar Nex-Frame e reabra o app para exportar os anexos por pedido.',
          );
        el('ExportTitle').textContent = issues.length ? 'Exportado com pendências' : 'Pasta pronta para a IA';
        el('ExportSummary').className = issues.length ? 'warning' : '';
        el('ExportSummary').textContent = issues.length
          ? issues.join(' · ')
          : [
              state.info.projectTypes[board.projectType],
              count + (count === 1 ? ' cartão' : ' cartões'),
              connections + (connections === 1 ? ' ligação' : ' ligações'),
            ].join('  /  ');
        el('PromptText').textContent = result.prompt;
        el('CopyRequest').onclick = () => copy(result.request);
        $('#czExportModal details').open = false;
        el('ExportModal').hidden = false;
      } finally {
        els.view.inert = false;
      }
    });
  }
  async function copy(value) {
    toast((await copyText(value)) ? 'Copiado.' : 'Não foi possível copiar.');
  }

  function wire() {
    for (const b of $$('#czTools button')) b.removeAttribute('title');
    const on = (id, fn) => (el(id).onclick = fn);
    const revealFolder = () => post('open-folder', { dir: board.folder }).catch(failure);
    on('NewBtn', () => openNewModal());
    on('EmptyCreate', () => openNewModal());
    on('EmptyOpen', () => openNewModal('existing'));
    on('NewCancel', () => (el('NewModal').hidden = true));
    on('ChooseFolderBtn', chooseFolder);
    on('NewCreate', async () => {
      if (radioValues().some((r) => r.checked && r.value === 'existing')) {
        if (!state.newDir) await chooseFolder();
        if (state.newDir) openBoard(state.newDir);
      } else {
        const name = el('NewName').value.trim();
        if (name) openBoard('', name);
        else el('NewName').focus();
      }
    });
    for (const radio of radioValues())
      radio.onchange = () => {
        el('ExistingWrap').hidden = radio.value !== 'existing';
        el('NewCreate').textContent = radio.value === 'existing' ? 'Abrir pasta' : 'Criar quadro';
      };
    el('BoardSelect').onchange = (e) => openBoard(e.target.value);
    on('SaveBtn', () => save().catch(failure));
    on('ExportBtn', exportBoard);
    on('ExportClose', () => (el('ExportModal').hidden = true));
    on('ExportFolder', revealFolder);
    on('CopyPrompt', () => copy(el('PromptText').textContent));
    on('CopyPromptPath', () => copy(el('ExportMeta').textContent));
    for (const modal of [el('NewModal'), el('ExportModal')])
      modal.onmousedown = (e) => {
        if (e.target === modal) modal.hidden = true;
      };
    els.refModal.onmousedown = (e) => {
      if (e.target === els.refModal) closeReference();
    };
    on('RefCancel', closeReference);
    on('RefFile', () => {
      const id = state.refTarget;
      closeReference();
      if (id) referenceFromPc(id);
    });
    on('RefAddLink', () => {
      const id = state.refTarget;
      if (!id) return;
      const href = referenceUrl(els.refUrl.value);
      if (!href) return toast('Digite um link válido começando por http:// ou https://.', 'error');
      closeReference();
      referenceFromLink(id, href);
    });
    els.refUrl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        el('RefAddLink').click();
      }
    };
    on('Folder', () => {
      const open = el('FolderPanel').hidden;
      select();
      if (open) {
        el('FolderPanel').hidden = false;
        filesPanel();
        el('Refresh').click();
      }
    });
    on('Refresh', async () => {
      const current = board;
      try {
        const data = await api('inventory?dir=' + encodeURIComponent(current.folder));
        if (current === board) {
          state.inventory = data.files;
          filesPanel();
        }
      } catch (e) {
        failure(e);
      }
    });
    on('FolderClose', closePanels);
    on('CopyPath', () => copy(board.folder));
    on('RevealSide', revealFolder);
    for (const [id, key] of [
      ['ProjectType', 'projectType'],
      ['Format', 'format'],
      ['Context', 'contexto'],
      ['Rules', 'instrucoes'],
    ]) {
      let dirty = false;
      el(id).onfocus = () => (dirty = false);
      el(id).oninput = () => {
        if (!dirty) checkpoint();
        dirty = true;
        board[key] = el(id).value;
        changed();
      };
    }
    on('Select', () => mode('select'));
    on('Hand', () => mode('hand'));
    on('ImportBtn', () => el('FileInput').click());
    el('FileInput').onchange = (e) => {
      const files = Array.from(e.target.files);
      e.target.value = '';
      if (files.length) importFiles(files);
    };
    on('Text', () => add(selected?.capture ? 'instrucao' : 'nota', null, selected));
    on('Skill', () => add('skill', null, selected));
    on('Voice', () => voice());
    on('Pen', () => mode(tool === 'pen' ? 'select' : 'pen'));
    on('Erase', () => mode(tool === 'erase' ? 'pen' : 'erase'));
    on('FinishPen', () => mode('select'));
    for (const [color, label] of Object.entries({
      '#ff4d0d': 'Laranja',
      '#24211f': 'Preto',
      '#2170ed': 'Azul',
      '#138450': 'Verde',
      '#ffffff': 'Branco',
    })) {
      const b = button(el('Colors'), '', label, () => {
        penColor = color;
        for (const choice of el('Colors').children) choice.classList.toggle('active', choice === b);
        mode('pen');
      });
      b.style.background = color;
      b.classList.toggle('active', color === penColor);
    }
    el('Width').oninput = (e) => (penWidth = Number(e.target.value));
    on('More', () => {
      const r = el('More').getBoundingClientRect();
      menu({ x: r.right + 14, y: r.top - 120 });
    });
    on('Undo', () => restore());
    on('Redo', () => restore(false));
    on('ZoomIn', () => zoom(board.viewport.z * 1.2));
    on('ZoomOut', () => zoom(board.viewport.z / 1.2));
    on('ZoomLabel', () => zoom(1));
    on('Fit', fit);

    els.canvas.addEventListener('pointerdown', pointerDown, true);
    els.canvas.addEventListener('pointermove', pointerMove);
    els.canvas.addEventListener('pointerup', pointerUp);
    els.canvas.addEventListener('pointercancel', pointerUp);
    els.canvas.addEventListener(
      'wheel',
      (e) => {
        if (e.target.closest('textarea') && !e.ctrlKey) return;
        e.preventDefault();
        if (gesture) return;
        zoom(board.viewport.z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.035 : 0.0016)), e);
      },
      { passive: false },
    );
    const dropPrompt = (e) => e.target.closest('.cz-node[data-type="instrucao"]');
    function showDrop(item, visible) {
      if (state.dropTarget !== item) {
        state.dropTarget?.classList.remove('target');
        state.dropTarget = item;
        item?.classList.add('target');
      }
      el('Drop').hidden = !visible;
      if (visible) el('Drop').textContent = item ? 'Solte para anexar ao prompt' : 'Solte para adicionar ao quadro';
    }
    els.view.ondragover = (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (board) showDrop(e.dataTransfer.types.includes('Files') ? dropPrompt(e) : null, true);
    };
    els.view.ondragleave = (e) => {
      if (!els.view.contains(e.relatedTarget)) showDrop(null, false);
    };
    els.view.ondrop = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      showDrop(null, false);
      const prompt = dropPrompt(e);
      const files = Array.from(e.dataTransfer.files),
        text = e.dataTransfer.getData('text/plain');
      if (!board) await openBoard('', 'Novo quadro');
      if (!board) return;
      const at = world(e.clientX, e.clientY);
      if (files.length && prompt) return attachFiles(prompt.dataset.id, files);
      if (files.length) importFiles(files, at);
      else pasteText(text, at);
    };
    document.addEventListener('paste', (e) => {
      if (!active() || !board || !el('ExportModal').hidden || !el('NewModal').hidden) return;
      const files = Array.from(e.clipboardData.files);
      const target =
        dropPrompt(e)?.dataset.id ||
        (!isInput(e.target) && selected?.type === 'instrucao' && !batch.length && selected.id);
      if (files.length && target) {
        e.preventDefault();
        return attachFiles(target, files);
      }
      if (isInput(e.target)) return;
      e.preventDefault();
      if (files.length) importFiles(files);
      else pasteText(e.clipboardData.getData('text/plain'));
    });
    window.addEventListener('resize', () => {
      if (board && active()) view();
    });
    window.addEventListener('keydown', (e) => {
      if (!active()) return;
      const key = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey;
      if (!el('NewModal').hidden || !el('ExportModal').hidden) {
        if (key === 'escape') el('NewModal').hidden = el('ExportModal').hidden = true;
        if (key === 'enter' && e.target === el('NewName')) el('NewCreate').click();
        return;
      }
      if (!el('RefModal').hidden) {
        if (key === 'escape') closeReference();
        return;
      }
      if (!board || els.view.inert) return;
      if (key === 'escape') {
        document.activeElement.blur();
        if (recording) voice();
        else mode('select');
        return;
      }
      if (ctrl && key === 's') {
        e.preventDefault();
        save().catch(failure);
        return;
      }
      if (isInput(e.target) || gesture || e.altKey) return;
      if (
        !ctrl &&
        selected?.file?.kind === 'video' &&
        ['arrowleft', 'arrowright'].includes(key) &&
        !e.target.closest('video')
      ) {
        e.preventDefault();
        const player = $('video', card(selected));
        player.pause();
        if (Number.isFinite(player.duration))
          player.currentTime = clamp(
            player.currentTime + (key === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30),
            0,
            player.duration,
          );
        return;
      }
      if (ctrl) {
        if (key === 'a') {
          e.preventDefault();
          mode('select');
          selectBatch(board.nodes.filter((n) => n.type !== 'grupo'));
        }
        if (key === 'g') {
          e.preventDefault();
          groupBatch();
        }
        if (key === 'z' || key === 'y') {
          e.preventDefault();
          restore(key === 'z' && !e.shiftKey);
        }
        if (key === 'd' && selected && !batch.length) {
          e.preventDefault();
          duplicate(selected);
        }
        return;
      }
      if (key === ' ' && e.target.closest('audio,video')) return;
      if (key === ' ') {
        e.preventDefault();
        space = true;
        els.canvas.dataset.tool = 'hand';
        return;
      }
      if (e.repeat) return;
      if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        removeSelected();
      }
      if (key === 'enter' && selected && !e.target.closest('button')) {
        e.preventDefault();
        edit(selected);
      }
      if (recording && key !== 'm') return;
      const shortcuts = { v: 'Select', h: 'Hand', t: 'Text', p: 'Pen', e: 'Erase', m: 'Voice', f: 'Fit' };
      if (shortcuts[key]) {
        e.preventDefault();
        el(shortcuts[key]).click();
      }
      if (selected?.file?.kind === 'video' && key === 'c') frame(selected);
      if (selected?.file?.kind === 'video' && (key === 'a' || key === 'b')) {
        if (key === 'a') marks.delete(selected.id);
        if (key === 'a' || marks.has(selected.id)) range(selected);
      }
    });
    const release = () => {
      space = false;
      els.canvas.dataset.tool = tool;
    };
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') release();
    });
    window.addEventListener('blur', release);
    window.addEventListener('beforeunload', (e) => {
      if (revision === saved && !state.busy && !recording) return;
      e.preventDefault();
      e.returnValue = '';
    });
    document.addEventListener('nexframe:view', (e) => {
      if (e.detail?.view === 'curador') onShow();
      else {
        pauseAll();
        if (recording?.state === 'recording') recording.stop();
        if (board) save().catch(failure);
      }
    });
  }

  function init() {
    if (!/^(localhost|127\.0\.0\.1|::1|\[::1\])$/i.test(location.hostname)) {
      $('#curadorTab').hidden = true;
      return;
    }
    wire();
    const query = new URLSearchParams(location.search);
    if (query.has('czDir') || query.get('view') === 'curador' || location.hash === '#curador')
      window.NexFrameViews?.setView('curador');
    else if (active()) onShow();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
