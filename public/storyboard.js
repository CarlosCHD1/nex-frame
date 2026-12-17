/* =========================================================
   Nex-Frame — Storyboard
   Vídeo -> takes reais -> sketch -> estilo -> folha.
   O chat/MCP gera; o modo automático usa a chave OpenAI do PC.
   ========================================================= */
(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = (value) => String(value).padStart(2, '0');

  function fmt(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const total = Math.floor(seconds);
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  }

  function slug(value) {
    return (
      String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-.]+|[-.]+$/g, '')
        .slice(0, 80) || 'storyboard'
    );
  }

  function shortHash(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  const els = {
    frameTab: $('#frameTab'),
    storyboardTab: $('#storyboardTab'),
    storyboardView: $('#storyboardView'),
    empty: $('#sbEmpty'),
    body: $('#sbBody'),
    videoBtn: $('#sbVideoBtn'),
    chooseBtn: $('#sbChooseBtn'),
    videoInput: $('#sbVideoInput'),
    video: $('#sbVideo'),
    canvas: $('#sbCanvas'),
    settingsBtn: $('#sbSettingsBtn'),
    publishBtn: $('#sbPublishBtn'),
    autoBtn: $('#sbAutoBtn'),
    styleBtn: $('#sbStyleBtn'),
    styleInput: $('#sbStyleInput'),
    styles: $('#sbStyles'),
    shots: $('#sbShots'),
    aspect: $('#sbAspect'),
    direction: $('#sbDirection'),
    status: $('#sbStatus'),
    grid: $('#sbGrid'),
    sampleBtn: $('#sbSampleBtn'),
    sheetBtn: $('#sbSheetBtn'),
    mcpBtn: $('#sbMcpBtn'),
    refreshBtn: $('#sbRefreshBtn'),
    planBtn: $('#sbPlanBtn'),
    sketchBtn: $('#sbSketchBtn'),
    styleApplyBtn: $('#sbStyleApplyBtn'),
    autoStatus: $('#sbAutoStatus'),
    keyPill: $('#sbKeyPill'),
    cost: $('#sbCost'),
    social: $('#sbSocial'),
    socialHook: $('#sbSocialHook'),
    socialCaption: $('#sbSocialCaption'),
    socialCta: $('#sbSocialCta'),
    settingsModal: $('#sbSettingsModal'),
    closeSettings: $('#sbCloseSettings'),
    key: $('#sbKey'),
    keyStatus: $('#sbKeyStatus'),
    baseUrl: $('#sbBaseUrl'),
    planModel: $('#sbPlanModel'),
    imageModel: $('#sbImageModel'),
    quality: $('#sbQuality'),
    settingsFrames: $('#sbSettingsFrames'),
    settingsCost: $('#sbSettingsCost'),
    testKey: $('#sbTestKey'),
    saveSettings: $('#sbSaveSettings'),
    detailModal: $('#sbDetailModal'),
    detailTitle: $('#sbDetailTitle'),
    detailMeta: $('#sbDetailMeta'),
    detailImage: $('#sbDetailImage'),
    detailScript: $('#sbDetailScript'),
    detailOnScreen: $('#sbDetailOnScreen'),
    detailPrompt: $('#sbDetailPrompt'),
    detailNote: $('#sbDetailNote'),
    kindTabs: $('#sbKindTabs'),
    copyFramePrompt: $('#sbCopyFramePrompt'),
    uploadFrame: $('#sbUploadFrame'),
    frameInput: $('#sbFrameInput'),
    deleteFrame: $('#sbDeleteFrame'),
    saveFrame: $('#sbSaveFrame'),
    closeDetail: $('#sbCloseDetail'),
    toasts: $('#toasts'),
  };

  const state = {
    video: null,
    videoFile: null,
    objectUrl: null,
    duration: 0,
    width: 0,
    height: 0,
    projectKey: null,
    projectId: null,
    frames: [],
    styles: [],
    settings: { shots: 4, aspect: '9:16', direction: '', cadence: 5 },
    social: { hook: '', caption: '', cta: '' },
    published: null,
    selectedId: null,
    detailKind: 'sketch',
    openai: null,
    busy: false,
  };

  const DB = {
    _promise: null,
    open() {
      if (!this._promise) {
        this._promise = new Promise((resolve, reject) => {
          const request = indexedDB.open('nexframe-storyboard', 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'key' });
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      }
      return this._promise;
    },
    async get(key) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction('projects', 'readonly');
        const request = transaction.objectStore('projects').get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    },
    async put(value) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction('projects', 'readwrite');
        transaction.objectStore('projects').put(value);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
      });
    },
  };

  function toast(message, error = false) {
    if (els.status) {
      els.status.textContent = message;
      els.status.classList.toggle('is-error', Boolean(error));
    }
    if (!els.toasts) return;
    els.toasts.innerHTML = '';
    const element = document.createElement('div');
    element.className = `toast${error ? ' toast--error' : ''}`;
    element.textContent = message;
    els.toasts.append(element);
    requestAnimationFrame(() => element.classList.add('show'));
    setTimeout(() => {
      element.classList.remove('show');
      setTimeout(() => element.remove(), 260);
    }, 4200);
  }

  function setStatus(text, error = false) {
    if (!els.status) return;
    els.status.textContent = text;
    els.status.classList.toggle('is-error', Boolean(error));
  }

  function readFileDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Falha ao ler o arquivo'));
      reader.readAsDataURL(file);
    });
  }

  async function toDataUrl(src) {
    if (!src) return '';
    if (String(src).startsWith('data:')) return String(src);
    const response = await fetch(src);
    if (!response.ok) throw new Error(`Imagem ${response.status}`);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Falha ao ler imagem'));
      reader.readAsDataURL(blob);
    });
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* fallback */
    }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }

  function projectIdFor(file) {
    const name = String(file?.name || state.video?.name || 'video');
    const size = Number(file?.size || state.video?.size || 0);
    const modified = Number(file?.lastModified || state.video?.lastModified || 0);
    return `${slug(name.replace(/\.[^.]+$/, ''))}-${shortHash(`${name}|${size}|${modified}`)}`;
  }

  function cadenceFor(duration) {
    return clamp(Math.ceil((Number(duration) || 0) / 5), 1, 30);
  }

  async function save() {
    if (!state.projectKey) return;
    try {
      await DB.put({
        key: state.projectKey,
        projectId: state.projectId,
        video: state.video,
        frames: state.frames,
        styles: state.styles,
        settings: state.settings,
        social: state.social,
        published: state.published,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.warn(error);
    }
  }

  function imageFor(frame, kind) {
    if (!frame) return '';
    if (kind === 'styled') return frame.styled || frame.sketch || frame.real || '';
    if (kind === 'sketch') return frame.sketch || frame.real || '';
    return frame.real || '';
  }

  function activeKind(frame) {
    if (frame.styled) return 'styled';
    if (frame.sketch) return 'sketch';
    return 'real';
  }

  function activeImage(frame) {
    return imageFor(frame, frame.active && frame.active !== 'real' ? frame.active : activeKind(frame));
  }

  function kindLabel(kind) {
    return kind === 'styled' ? 'ESTILO' : kind === 'sketch' ? 'SKETCH' : 'REAL';
  }

  function timeRange(frame) {
    return `${fmt(frame.start || 0)}–${fmt(frame.end || 0)}`;
  }

  function sketchPromptFor(frame) {
    const style = state.styles.length
      ? 'Use as imagens de referência anexadas como direção de arte do resultado final, mas este primeiro desenho é um sketch a lápis.'
      : 'Ainda não há imagem de estilo; faça o sketch a lápis.';
    return [
      'Crie um storyboard sketch a lápis, preto e branco, traço solto, papel branco, sem texto, sem legenda, sem cor e sem logotipo.',
      `Quadro ${frame.index} (${fmt(frame.start || 0)}–${fmt(frame.end || 0)}): ${frame.prompt || frame.note || frame.label}.`,
      frame.script ? `Roteiro/fala deste trecho (contexto; não desenhar texto): ${frame.script}` : '',
      frame.onScreenText ? `Texto na tela (não desenhar): ${frame.onScreenText}` : '',
      'Composição vertical 9:16 para Reels/TikTok, simples e legível em miniatura, mantendo o enquadramento e os sujeitos do frame real anexado.',
      style,
      'Não procure arquivos no disco; use o frame real e as referências anexadas.',
    ].filter(Boolean).join('\n');
  }

  function stylePromptFor(frame) {
    const style = state.styles.length
      ? 'Use as imagens de referência de estilo anexadas como alvo visual: paleta, traço, textura, iluminação e acabamento.'
      : 'Não há imagens de estilo anexadas; mantenha o sketch a lápis.';
    return [
      'Refaça este quadro de storyboard no estilo visual das imagens de referência anexadas.',
      `Quadro ${frame.index} (${fmt(frame.start || 0)}–${fmt(frame.end || 0)}): ${frame.prompt || frame.note || frame.label}.`,
      frame.script ? `Roteiro/fala deste trecho (contexto; não desenhar texto): ${frame.script}` : '',
      style,
      'Preserve a composição e os sujeitos do sketch; sem texto, legenda ou logotipo.',
      'Não procure arquivos no disco; use o sketch e as referências anexadas.',
    ].filter(Boolean).join('\n');
  }

  function frameForPrompt(frame, kind) {
    return kind === 'styled' ? stylePromptFor(frame) : sketchPromptFor(frame);
  }

  /* ---------------------------------------------------------
     Vídeo, extração de takes e projeto
     --------------------------------------------------------- */

  function waitVideo(video) {
    return new Promise((resolve, reject) => {
      if (video.readyState >= 1) {
        resolve();
        return;
      }
      const finish = () => {
        cleanup();
        resolve();
      };
      const fail = () => {
        cleanup();
        reject(new Error('Não consegui abrir o vídeo'));
      };
      const cleanup = () => {
        video.removeEventListener('loadedmetadata', finish);
        video.removeEventListener('error', fail);
      };
      video.addEventListener('loadedmetadata', finish);
      video.addEventListener('error', fail);
      setTimeout(finish, 6000);
    });
  }

  function seekVideo(video, time) {
    return new Promise((resolve) => {
      const target = clamp(time, 0, Math.max(0, (video.duration || 0) - 0.05));
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener('seeked', finish);
        resolve();
      };
      video.addEventListener('seeked', finish, { once: true });
      try {
        video.currentTime = target;
      } catch {
        finish();
      }
      setTimeout(finish, 2500);
    });
  }

  function captureFrame(video, width, height) {
    const canvas = els.canvas;
    canvas.width = Math.max(1, width || video.videoWidth || 540);
    canvas.height = Math.max(1, height || video.videoHeight || 960);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.86);
  }

  async function sampleFrames(count) {
    if (!state.videoFile || !state.duration) return [];
    const total = clamp(Math.round(Number(count) || cadenceFor(state.duration)), 1, 30);
    const frames = [];
    setStatus(`Extraindo ${total} take(s) reais (1 a cada ~5 s)…`);
    for (let index = 0; index < total; index += 1) {
      const start = (state.duration * index) / total;
      const end = (state.duration * (index + 1)) / total;
      const target = start + (end - start) * 0.45;
      await seekVideo(els.video, target);
      const real = captureFrame(els.video, state.width, state.height);
      frames.push({
        id: uid(),
        index: index + 1,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        label: `Take ${index + 1}`,
        prompt: '',
        note: '',
        script: '',
        onScreenText: '',
        active: 'real',
        real,
        sketch: null,
        styled: null,
      });
    }
    state.frames = frames;
    return frames;
  }

  async function openVideoFile(file) {
    if (!file) return;
    if (!(file.type || '').startsWith('video/')) {
      toast('Escolha um vídeo (MP4, MOV, WebM…).', true);
      return;
    }
    if (state.frames.length) {
      const ok = window.confirm('Trocar o vídeo reinicia o storyboard deste projeto. Continuar?');
      if (!ok) return;
    }
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = URL.createObjectURL(file);
    state.videoFile = file;
    state.video = {
      name: file.name,
      size: file.size,
      type: file.type || '',
      lastModified: file.lastModified || 0,
    };
    state.projectKey = `${file.name}::${file.size}`;
    state.projectId = projectIdFor(file);
    state.frames = [];
    state.styles = [];
    state.published = null;
    state.social = { hook: '', caption: '', cta: '' };
    state.settings = { shots: 4, aspect: '9:16', direction: '', cadence: 5 };
    els.video.src = state.objectUrl;
    els.video.load();
    setStatus('Abrindo o vídeo…');
    try {
      await waitVideo(els.video);
    } catch (error) {
      toast(error.message, true);
      return;
    }
    state.duration = Number(els.video.duration) || 0;
    state.width = els.video.videoWidth || 0;
    state.height = els.video.videoHeight || 0;
    const restored = await DB.get(state.projectKey);
    let isNewProject = false;
    if (restored && Array.isArray(restored.frames) && restored.frames.length) {
      state.projectId = restored.projectId || state.projectId;
      state.frames = restored.frames;
      state.styles = Array.isArray(restored.styles) ? restored.styles : [];
      state.settings = { ...state.settings, ...(restored.settings || {}) };
      state.social = restored.social || state.social;
      state.published = restored.published || null;
      els.shots.value = String(state.settings.shots || cadenceFor(state.duration));
      els.aspect.value = state.settings.aspect || '9:16';
      els.direction.value = state.settings.direction || '';
      setStatus(`Projeto retomado com ${state.frames.length} quadro(s).`);
    } else {
      isNewProject = true;
      state.settings.shots = cadenceFor(state.duration);
      state.settings.aspect = '9:16';
      els.shots.value = String(state.settings.shots);
      els.aspect.value = state.settings.aspect;
      els.direction.value = '';
      const frames = await sampleFrames(state.settings.shots);
      if (!frames.length) {
        toast('Não consegui extrair frames deste vídeo.', true);
        return;
      }
      setStatus(`${state.frames.length} take(s) reais extraídos. O agente vai analisar o contexto e montar o roteiro.`);
      await save();
    }
    renderAll();
    updateAutoButtons();
    updateCost();
    if (isNewProject && state.openai?.configured) {
      autoStep('plan').catch((error) => toast(error.message, true));
    }
  }

  /* ---------------------------------------------------------
     Render
     --------------------------------------------------------- */

  function renderStyles() {
    els.styles.innerHTML = '';
    state.styles.forEach((style) => {
      const item = document.createElement('div');
      item.className = 'sb-style';
      const image = document.createElement('img');
      image.src = style.data;
      image.alt = style.name || 'Estilo';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.title = 'Remover estilo';
      remove.textContent = '×';
      remove.addEventListener('click', () => {
        state.styles = state.styles.filter((entry) => entry.id !== style.id);
        renderStyles();
        save();
        updateCost();
      });
      item.append(image, remove);
      els.styles.append(item);
    });
  }

  function makeButton(label, handler, className = 'btn btn-quiet') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      handler();
    });
    return button;
  }

  function renderGrid() {
    els.grid.innerHTML = '';
    if (!state.frames.length) {
      const empty = document.createElement('div');
      empty.className = 'sb-empty';
      empty.innerHTML = '<h3>Nenhum quadro ainda</h3><p>Escolha o vídeo e extraia os takes.</p>';
      els.grid.append(empty);
      return;
    }
    state.frames.forEach((frame) => {
      const card = document.createElement('article');
      card.className = 'sb-card';
      const imageWrap = document.createElement('div');
      imageWrap.className = 'sb-card-image';
      const kind = activeKind(frame);
      const img = document.createElement('img');
      img.src = activeImage(frame);
      img.alt = frame.label;
      const badge = document.createElement('span');
      badge.className = `sb-kind is-${kind}`;
      badge.textContent = kindLabel(kind);
      imageWrap.append(img, badge);
      imageWrap.addEventListener('click', () => openDetail(frame.id));

      const body = document.createElement('div');
      body.className = 'sb-card-body';
      const top = document.createElement('div');
      top.className = 'sb-card-top';
      const label = document.createElement('strong');
      label.textContent = `${String(frame.index).padStart(2, '0')} · ${frame.label}`;
      const time = document.createElement('span');
      time.textContent = timeRange(frame);
      top.append(label, time);
      const note = document.createElement('p');
      note.className = 'sb-card-note';
      note.textContent = frame.note || 'Sem observação.';
      const script = document.createElement('p');
      script.className = 'sb-card-script';
      script.textContent = frame.script || frame.prompt || 'Sem roteiro.';
      const onScreen = document.createElement('p');
      onScreen.className = 'sb-card-on-screen';
      onScreen.textContent = frame.onScreenText || '';
      const prompt = document.createElement('p');
      prompt.className = 'sb-card-prompt';
      prompt.textContent = frame.prompt || 'Sem prompt visual.';
      const actions = document.createElement('div');
      actions.className = 'sb-card-actions';
      actions.append(
        makeButton('Abrir', () => openDetail(frame.id), 'btn btn-outline'),
        makeButton('Copiar sketch', async () => {
          const ok = await copyText(sketchPromptFor(frame));
          toast(ok ? 'Pedido de sketch copiado. Anexe o frame real no chat.' : 'Não consegui copiar.', !ok);
        }),
        makeButton('Copiar estilo', async () => {
          const ok = await copyText(stylePromptFor(frame));
          toast(ok ? 'Pedido de estilo copiado. Anexe o sketch e as referências.' : 'Não consegui copiar.', !ok);
        }),
      );
      body.append(top, note, script, onScreen, prompt, actions);
      card.append(imageWrap, body);
      els.grid.append(card);
    });
  }

  function renderSocial() {
    if (!els.social) return;
    const social = state.social || {};
    const has = Boolean(social.hook || social.caption || social.cta);
    els.social.hidden = !has;
    if (!has) return;
    els.socialHook.textContent = social.hook ? `Gancho: ${social.hook}` : '';
    els.socialCaption.textContent = social.caption ? `Legenda: ${social.caption}` : '';
    els.socialCta.textContent = social.cta ? `CTA: ${social.cta}` : '';
  }

  function renderAll() {
    const has = state.frames.length > 0;
    els.empty.hidden = has;
    els.body.hidden = !has;
    els.publishBtn.disabled = !has;
    els.autoBtn.disabled = !has;
    renderStyles();
    renderGrid();
    renderSocial();
    if (state.video) {
      setStatus(`${state.video.name} · ${fmt(state.duration)} · ${state.frames.length} quadro(s) (~5 s cada)`);
    }
  }

  /* ---------------------------------------------------------
     Estilo
     --------------------------------------------------------- */

  async function addStyleFiles(files) {
    for (const file of files) {
      if (state.styles.length >= 3) {
        toast('Máximo de 3 imagens de estilo.', true);
        break;
      }
      if (!(file.type || '').startsWith('image/')) continue;
      const data = await readFileDataUrl(file);
      state.styles.push({ id: uid(), name: file.name, data });
    }
    renderStyles();
    await save();
    updateCost();
  }

  /* ---------------------------------------------------------
     Detalhe do quadro
     --------------------------------------------------------- */

  function setDetailKind(kind) {
    state.detailKind = kind;
    const frame = state.frames.find((item) => item.id === state.selectedId);
    if (!frame) return;
    const src = imageFor(frame, kind);
    els.detailImage.src = src || '';
    els.detailImage.style.visibility = src ? 'visible' : 'hidden';
    [...els.kindTabs.querySelectorAll('button')].forEach((button) => {
      button.classList.toggle('is-active', button.dataset.kind === kind);
    });
  }

  function openDetail(id) {
    const frame = state.frames.find((item) => item.id === id);
    if (!frame) return;
    state.selectedId = id;
    state.detailKind = activeKind(frame);
    els.detailTitle.textContent = `Quadro ${String(frame.index).padStart(2, '0')} — ${frame.label}`;
    els.detailMeta.textContent = `${timeRange(frame)} · vídeo ${state.video ? state.video.name : ''}`;
    els.detailScript.value = frame.script || '';
    els.detailOnScreen.value = frame.onScreenText || '';
    els.detailPrompt.value = frame.prompt || '';
    els.detailNote.value = frame.note || '';
    setDetailKind(state.detailKind);
    els.detailModal.hidden = false;
  }

  function closeDetail() {
    els.detailModal.hidden = true;
    state.selectedId = null;
  }

  function currentFrame() {
    return state.frames.find((frame) => frame.id === state.selectedId) || null;
  }

  async function saveFrameDetail() {
    const frame = currentFrame();
    if (!frame) return;
    frame.script = els.detailScript.value.trim();
    frame.onScreenText = els.detailOnScreen.value.trim();
    frame.prompt = els.detailPrompt.value.trim();
    frame.note = els.detailNote.value.trim();
    await save();
    renderGrid();
    if (state.published?.projectId) {
      try {
        await fetch('/api/storyboard/update-frame', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: state.published.projectId,
            frameId: frame.id,
            script: frame.script,
            onScreenText: frame.onScreenText,
            prompt: frame.prompt,
            note: frame.note,
            active: state.detailKind,
          }),
        });
      } catch {
        /* o publish completo ainda pode ser usado */
      }
    }
    toast('Quadro salvo.');
  }

  async function uploadFrameFile(file) {
    const frame = currentFrame();
    if (!frame || !file) return;
    if (!(file.type || '').startsWith('image/')) {
      toast('Escolha uma imagem.', true);
      return;
    }
    const data = await readFileDataUrl(file);
    frame[state.detailKind] = data;
    frame.active = state.detailKind;
    await save();
    renderGrid();
    setDetailKind(state.detailKind);
    if (state.published?.projectId) {
      try {
        await fetch('/api/storyboard/add-frame', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: state.published.projectId,
            frameId: frame.id,
            kind: state.detailKind,
            imageDataUrl: data,
          }),
        });
      } catch {
        /* o publish completo ainda pode ser usado */
      }
    }
    toast('Imagem do quadro salva.');
  }

  async function deleteFrame() {
    const frame = currentFrame();
    if (!frame) return;
    if (!window.confirm(`Excluir o quadro ${frame.index}?`)) return;
    state.frames = state.frames.filter((item) => item.id !== frame.id);
    state.frames.forEach((item, index) => {
      item.index = index + 1;
    });
    closeDetail();
    await save();
    renderAll();
    if (state.published?.projectId) {
      try {
        await publishStoryboard(true);
      } catch {
        /* ignore */
      }
    }
  }

  async function copyFramePrompt() {
    const frame = currentFrame();
    if (!frame) return;
    const ok = await copyText(frameForPrompt(frame, state.detailKind === 'styled' ? 'styled' : 'sketch'));
    toast(ok ? 'Pedido copiado. Anexe o frame real e as referências no chat.' : 'Não consegui copiar.', !ok);
  }

  /* ---------------------------------------------------------
     Publicação, refresh, MCP
     --------------------------------------------------------- */

  async function publishStoryboard(silent = false) {
    if (!state.frames.length) {
      toast('Extraia os takes antes de publicar.', true);
      return null;
    }
    if (!state.projectId) state.projectId = projectIdFor(state.videoFile);
    setStatus('Publicando storyboard…');
    const frames = [];
    for (const frame of state.frames) {
      frames.push({
        id: frame.id,
        index: frame.index,
        start: frame.start,
        end: frame.end,
        label: frame.label,
        prompt: frame.prompt,
        note: frame.note,
        script: frame.script || '',
        onScreenText: frame.onScreenText || '',
        active: frame.active || activeKind(frame),
        realFrame: frame.real ? await toDataUrl(frame.real) : '',
        sketch: frame.sketch ? await toDataUrl(frame.sketch) : '',
        styled: frame.styled ? await toDataUrl(frame.styled) : '',
      });
    }
    const styles = [];
    for (const style of state.styles) {
      styles.push({ id: style.id, name: style.name, data: await toDataUrl(style.data) });
    }
    const response = await fetch('/api/storyboard/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: state.projectId,
        video: { name: state.video?.name, duration: state.duration, width: state.width, height: state.height },
        prompt: state.settings.direction || '',
        social: {
          ...state.social,
          format: state.settings.aspect || '9:16',
          cadence: 5,
          platforms: ['Reels', 'TikTok', 'Instagram'],
        },
        settings: state.settings,
        styles,
        frames,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    state.published = data.brief;
    state.published.dir = data.dir;
    state.social = data.brief.social || state.social;
    await save();
    els.publishBtn.disabled = false;
    renderSocial();
    if (!silent) toast('Storyboard publicado. O chat/MCP já pode ler.');
    return state.published;
  }

  async function refreshFromServer() {
    if (!state.projectId) return;
    const response = await fetch(`/api/storyboard/brief?project=${encodeURIComponent(state.projectId)}`);
    if (!response.ok) return;
    const data = await response.json();
    const brief = data.brief;
    state.published = brief;
    state.published.dir = data.dir;
    if (brief.video) {
      state.video = state.video || {};
      state.duration = brief.video.duration || state.duration;
      state.width = brief.video.width || state.width;
      state.height = brief.video.height || state.height;
    }
    state.frames = (brief.frames || []).map((frame) => ({
      id: frame.id,
      index: frame.index,
      start: frame.start || 0,
      end: frame.end || 0,
      label: frame.label || `Take ${frame.index}`,
      prompt: frame.prompt || '',
      note: frame.note || '',
      script: frame.script || '',
      onScreenText: frame.onScreenText || '',
      active: frame.active || 'real',
      real: frame.real?.url || '',
      sketch: frame.sketch?.url || '',
      styled: frame.styled?.url || '',
    }));
    state.social = brief.social || { hook: '', caption: '', cta: '' };
    state.styles = (brief.styles || []).map((style) => ({
      id: style.id,
      name: style.name,
      data: style.image?.url || '',
    }));
    await save();
    renderAll();
    setStatus(`Storyboard atualizado · ${state.frames.length} quadros (~5 s cada).`);
  }

  async function copyMcp() {
    try {
      const response = await fetch('/api/mcp-info');
      const data = await response.json();
      const ok = await copyText(JSON.stringify(data.config, null, 2));
      toast(ok ? 'Conexão MCP copiada. Cole no Claude/Antigravity.' : 'Não consegui copiar.', !ok);
    } catch {
      toast('Servidor local indisponível.', true);
    }
  }

  /* ---------------------------------------------------------
     Configurações / OpenAI / automático
     --------------------------------------------------------- */

  async function loadSettings() {
    try {
      const response = await fetch('/api/settings');
      const data = await response.json();
      state.openai = data.openai || null;
    } catch {
      state.openai = null;
    }
    const configured = Boolean(state.openai?.configured);
    els.keyPill.textContent = configured ? 'chave ok' : 'sem chave';
    els.autoStatus.textContent = configured
      ? 'Agente social: 1 quadro a cada ~5 s. Ao subir o vídeo, ele gera o roteiro; sketches/estilo ficam a um clique.'
      : 'Sem chave: o app prepara os frames e o chat/MCP (Claude, GPT, Gemini) monta o roteiro de 5 em 5 s.';
    updateAutoButtons();
  }

  function updateAutoButtons() {
    const ready = state.frames.length > 0 && !state.busy;
    const key = Boolean(state.openai?.configured);
    [els.planBtn, els.sketchBtn, els.styleApplyBtn, els.autoBtn].forEach((button) => {
      if (!button) return;
      button.disabled = !ready || !key;
    });
  }

  async function updateCost() {
    try {
      const count = state.settings.shots || cadenceFor(state.duration);
      const response = await fetch(`/api/storyboard/cost?frames=${count}&quality=${state.openai?.quality || 'low'}`);
      const data = await response.json();
      const text = `Estimativa: ~US$ ${data.total} (${data.frames} quadros de ~5 s: sketch + estilo, qualidade ${data.quality}). O roteiro custa centavos.`;
      if (els.cost) els.cost.textContent = text;
      if (els.settingsCost) els.settingsCost.textContent = text;
    } catch {
      if (els.cost) els.cost.textContent = '';
    }
  }

  async function openSettings() {
    if (!state.openai) await loadSettings();
    els.key.value = '';
    els.key.placeholder = state.openai?.configured ? 'configurada — deixe em branco para manter' : 'sk-...';
    els.baseUrl.value = state.openai?.baseUrl || 'https://api.openai.com/v1';
    els.planModel.value = state.openai?.planModel || 'gpt-4o-mini';
    els.imageModel.value = state.openai?.imageModel || 'gpt-image-2';
    els.quality.value = state.openai?.quality || 'low';
    els.settingsFrames.value = String(state.openai?.frames || state.settings.shots || cadenceFor(state.duration));
    els.keyStatus.textContent = state.openai?.configured
      ? 'Chave configurada neste PC. A chave não é exibida de volta.'
      : 'Nenhuma chave configurada. O modo automático fica desligado.';
    els.keyStatus.className = `sb-key-status${state.openai?.configured ? ' is-ok' : ''}`;
    updateCost();
    els.settingsModal.hidden = false;
    els.key.focus();
  }

  async function saveOpenAISettings() {
    const openai = {
      baseUrl: els.baseUrl.value.trim() || 'https://api.openai.com/v1',
      planModel: els.planModel.value.trim() || 'gpt-4o-mini',
      imageModel: els.imageModel.value.trim() || 'gpt-image-2',
      quality: els.quality.value,
      frames: clamp(Number(els.settingsFrames.value) || cadenceFor(state.duration), 1, 30),
      size: state.settings.aspect === '16:9' ? '1536x1024' : state.settings.aspect === '1:1' ? '1024x1024' : '1024x1536',
    };
    const key = els.key.value.trim();
    if (key) openai.apiKey = key;
    const response = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ openai }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    state.openai = data.openai;
    els.key.value = '';
    els.keyStatus.textContent = 'Configurações salvas.';
    els.keyStatus.className = 'sb-key-status is-ok';
    updateAutoButtons();
    updateCost();
    return true;
  }

  async function testKey() {
    els.keyStatus.textContent = 'Testando…';
    els.keyStatus.className = 'sb-key-status';
    try {
      await saveOpenAISettings();
      const response = await fetch('/api/settings/openai/test', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      const models = Array.isArray(data.ids) ? data.ids : [];
      const imageModels = Array.isArray(data.imageModels) ? data.imageModels : [];
      els.keyStatus.textContent = `Chave válida (${data.models || models.length} modelos). Imagem: ${imageModels.join(', ') || 'nenhum modelo de imagem listado'}.`;
      els.keyStatus.className = 'sb-key-status is-ok';
      await loadSettings();
    } catch (error) {
      els.keyStatus.textContent = `Falha: ${error.message}`;
      els.keyStatus.className = 'sb-key-status is-error';
    }
  }

  async function ensurePublished() {
    if (state.published?.projectId) return state.published;
    return publishStoryboard(true);
  }

  async function autoStep(kind) {
    if (state.busy) return;
    if (!state.openai?.configured) {
      openSettings();
      toast('Configure a chave OpenAI para o modo automático.', true);
      return;
    }
    if (!state.frames.length) {
      toast('Extraia os takes primeiro.', true);
      return;
    }
    state.busy = true;
    updateAutoButtons();
    const labels = { plan: 'Analisando o vídeo e escrevendo o roteiro (1 quadro a cada ~5 s)…', sketches: 'Desenhando os sketches…', style: 'Aplicando o estilo…' };
    setStatus(labels[kind] || 'Gerando…');
    try {
      const published = await ensurePublished();
      if (!published?.projectId) throw new Error('Publique o storyboard primeiro.');
      const response = await fetch(`/api/storyboard/auto/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: published.projectId,
          count: clamp(Number(state.settings.shots) || cadenceFor(state.duration), 1, 30),
          size: state.openai?.size,
          quality: state.openai?.quality,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      await refreshFromServer();
      toast(kind === 'plan' ? 'Roteiro social gerado. Revise os quadros.' : kind === 'sketches' ? 'Sketches gerados.' : 'Estilo aplicado.');
    } catch (error) {
      toast(error.message, true);
    } finally {
      state.busy = false;
      updateAutoButtons();
    }
  }

  async function autoAll() {
    if (state.busy) return;
    if (!state.openai?.configured) {
      openSettings();
      toast('Configure a chave OpenAI para o modo automático.', true);
      return;
    }
    const cost = els.cost ? els.cost.textContent : '';
    if (!window.confirm(`Gerar o storyboard automático agora?\n\n${cost}`)) return;
    state.busy = true;
    updateAutoButtons();
    try {
      await publishStoryboard(true);
      for (const kind of ['plan', 'sketches', ...(state.styles.length ? ['style'] : [])]) {
        setStatus(kind === 'plan' ? 'Plano…' : kind === 'sketches' ? 'Sketches…' : 'Estilo…');
        const response = await fetch(`/api/storyboard/auto/${kind}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: state.published.projectId,
            count: clamp(Number(state.settings.shots) || cadenceFor(state.duration), 1, 30),
            size: state.openai?.size,
            quality: state.openai?.quality,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      }
      await refreshFromServer();
      toast('Storyboard automático pronto.');
    } catch (error) {
      toast(error.message, true);
    } finally {
      state.busy = false;
      updateAutoButtons();
    }
  }

  /* ---------------------------------------------------------
     Folha do storyboard
     --------------------------------------------------------- */

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  async function downloadSheet() {
    if (!state.frames.length) return;
    setStatus('Montando a folha…');
    const images = await Promise.all(state.frames.map((frame) => loadImage(activeImage(frame))));
    const columns = 2;
    const margin = 48;
    const gap = 24;
    const width = 1600;
    const cellW = Math.floor((width - margin * 2 - gap) / columns);
    const cellH = Math.round(cellW * 0.62);
    const labelH = 66;
    const rows = Math.ceil(state.frames.length / columns);
    const headerH = 110;
    const height = margin * 2 + headerH + rows * (cellH + labelH + gap);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#2E2924';
    ctx.font = '700 38px Inter, system-ui, sans-serif';
    ctx.fillText('Storyboard', margin, margin + 6);
    ctx.fillStyle = '#847A6E';
    ctx.font = '400 20px Inter, system-ui, sans-serif';
    ctx.fillText(`${state.video?.name || 'vídeo'} · ${state.frames.length} quadros`, margin, margin + 44);
    const startY = margin + headerH;
    state.frames.forEach((frame, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = margin + column * (cellW + gap);
      const y = startY + row * (cellH + labelH + gap);
      ctx.fillStyle = '#F6F3ED';
      ctx.fillRect(x, y, cellW, cellH);
      const image = images[index];
      if (image) {
        const scale = Math.min(cellW / image.naturalWidth, cellH / image.naturalHeight);
        const dw = image.naturalWidth * scale;
        const dh = image.naturalHeight * scale;
        ctx.drawImage(image, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
      }
      ctx.strokeStyle = '#DFD5C6';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.fillStyle = '#2E2924';
      ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText(`${String(frame.index).padStart(2, '0')} · ${frame.label}`, x, y + cellH + 24);
      ctx.fillStyle = '#847A6E';
      ctx.font = '400 15px Inter, system-ui, sans-serif';
      ctx.fillText(timeRange(frame), x + cellW - 110, y + cellH + 24);
      if (frame.script) {
        ctx.fillStyle = '#4A453E';
        ctx.font = '400 14px Inter, system-ui, sans-serif';
        ctx.fillText(String(frame.script).slice(0, 95), x, y + cellH + 46);
      }
      if (frame.onScreenText) {
        ctx.fillStyle = '#C13E05';
        ctx.font = '600 13px Inter, system-ui, sans-serif';
        ctx.fillText(`TELA: ${String(frame.onScreenText).slice(0, 55)}`, x, y + cellH + 64);
      }
    });
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${slug(state.video?.name || 'storyboard')}-storyboard.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setStatus('Folha do storyboard baixada.');
  }

  /* ---------------------------------------------------------
     Eventos / init
     --------------------------------------------------------- */

  function setView(view) {
    const story = view === 'storyboard';
    const curador = view === 'curador';
    document.body.classList.toggle('view-storyboard', story);
    document.body.classList.toggle('view-curador', curador);
    els.storyboardView.hidden = !story;
    const curadorView = document.getElementById('curadorView');
    if (curadorView) curadorView.hidden = !curador;
    els.frameTab.classList.toggle('is-active', !story && !curador);
    els.storyboardTab.classList.toggle('is-active', story);
    const curadorTab = document.getElementById('curadorTab');
    if (curadorTab) curadorTab.classList.toggle('is-active', curador);
    if (story || curador) {
      try {
        const video = document.querySelector('#video');
        if (video) video.pause();
      } catch {
        /* ignore */
      }
    }
    document.dispatchEvent(new CustomEvent('nexframe:view', { detail: { view } }));
  }

  function wire() {
    els.frameTab.addEventListener('click', () => setView('frame'));
    els.storyboardTab.addEventListener('click', () => setView('storyboard'));
    const curadorTab = document.getElementById('curadorTab');
    if (curadorTab) curadorTab.addEventListener('click', () => setView('curador'));

    els.videoBtn.addEventListener('click', () => els.videoInput.click());
    els.chooseBtn.addEventListener('click', () => els.videoInput.click());
    els.videoInput.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) await openVideoFile(file);
    });

    els.styleBtn.addEventListener('click', () => els.styleInput.click());
    els.styleInput.addEventListener('change', async (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = '';
      await addStyleFiles(files);
    });

    els.shots.addEventListener('change', async () => {
      state.settings.shots = clamp(Number(els.shots.value) || cadenceFor(state.duration), 1, 30);
      els.shots.value = String(state.settings.shots);
      await save();
      updateCost();
    });
    els.aspect.addEventListener('change', async () => {
      state.settings.aspect = els.aspect.value;
      await save();
    });
    els.direction.addEventListener('change', async () => {
      state.settings.direction = els.direction.value.trim();
      await save();
    });

    els.sampleBtn.addEventListener('click', async () => {
      if (!state.videoFile) return;
      if (state.frames.length && !window.confirm('Regerar os frames reais substitui os quadros atuais. Continuar?')) return;
      state.frames = await sampleFrames(state.settings.shots);
      state.published = null;
      await save();
      renderAll();
      updateAutoButtons();
    });

    els.publishBtn.addEventListener('click', async () => {
      try {
        await publishStoryboard(false);
      } catch (error) {
        toast(error.message, true);
      }
    });
    els.refreshBtn.addEventListener('click', async () => {
      try {
        await refreshFromServer();
      } catch (error) {
        toast(error.message, true);
      }
    });
    els.mcpBtn.addEventListener('click', copyMcp);
    els.sheetBtn.addEventListener('click', downloadSheet);

    els.settingsBtn.addEventListener('click', openSettings);
    els.closeSettings.addEventListener('click', () => {
      els.settingsModal.hidden = true;
    });
    els.settingsModal.addEventListener('mousedown', (event) => {
      if (event.target === els.settingsModal) els.settingsModal.hidden = true;
    });
    els.saveSettings.addEventListener('click', async () => {
      try {
        await saveOpenAISettings();
        toast('Configurações salvas.');
      } catch (error) {
        toast(error.message, true);
      }
    });
    els.testKey.addEventListener('click', testKey);

    els.planBtn.addEventListener('click', () => autoStep('plan'));
    els.sketchBtn.addEventListener('click', () => autoStep('sketches'));
    els.styleApplyBtn.addEventListener('click', () => autoStep('style'));
    els.autoBtn.addEventListener('click', autoAll);

    els.kindTabs.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-kind]');
      if (button) setDetailKind(button.dataset.kind);
    });
    els.saveFrame.addEventListener('click', saveFrameDetail);
    els.copyFramePrompt.addEventListener('click', copyFramePrompt);
    els.uploadFrame.addEventListener('click', () => els.frameInput.click());
    els.frameInput.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) await uploadFrameFile(file);
    });
    els.deleteFrame.addEventListener('click', deleteFrame);
    els.closeDetail.addEventListener('click', closeDetail);
    els.detailModal.addEventListener('mousedown', (event) => {
      if (event.target === els.detailModal) closeDetail();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!els.detailModal.hidden) {
        closeDetail();
        return;
      }
      if (!els.settingsModal.hidden) els.settingsModal.hidden = true;
    });
  }

  async function init() {
    wire();
    setView('frame');
    await loadSettings();
    updateCost();
    renderAll();
    updateAutoButtons();
  }

  window.Storyboard = {
    state,
    els,
    setView,
    openVideoFile,
    sampleFrames,
    addStyleFiles,
    loadSettings,
    renderAll,
    publishStoryboard,
    refreshFromServer,
    autoStep,
    autoAll,
    downloadSheet,
    openSettings,
    saveOpenAISettings,
    DB,
  };

  init().catch((error) => {
    console.error(error);
    setStatus(`Erro no storyboard: ${error.message}`, true);
  });
})();
