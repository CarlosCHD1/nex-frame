/* =========================================================
   Nex-Frame — aplicação
   Tudo roda no navegador. Os arquivos de exportação são
   gravados pelo server.mjs em ./exports.
   ========================================================= */

(function () {
  'use strict';

  /* ---------------------------------------------------------
     Helpers
     --------------------------------------------------------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const pad = (value) => String(value).padStart(2, '0');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function fmt(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`;
  }

  function fmtDate(iso) {
    try {
      return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return iso;
    }
  }

  function stampNow() {
    const now = new Date();
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  }

  function slug(value) {
    return (
      String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-.]+|[-.]+$/g, '')
        .slice(0, 80) || 'feedback'
    );
  }

  function waitEvent(target, name, timeout = 1500) {
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        target.removeEventListener(name, finish);
        resolve();
      };
      target.addEventListener(name, finish, { once: true });
      setTimeout(finish, timeout);
    });
  }

  function dataUrlToBytes(dataUrl) {
    const comma = String(dataUrl).indexOf(',');
    if (comma < 0) throw new Error('Imagem inválida');
    const binary = atob(String(dataUrl).slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  const encoder = new TextEncoder();

  /* ---------------------------------------------------------
     Elementos
     --------------------------------------------------------- */

  const els = {
    video: $('#video'),
    player: $('#player'),
    playerWrap: $('#playerWrap'),
    playerEmpty: $('#playerEmpty'),
    playerFile: $('#playerFile'),
    playerFileName: $('#playerFileName'),
    playBtn: $('#playBtn'),
    seek: $('#seek'),
    markers: $('#markers'),
    timeLabel: $('#timeLabel'),
    muteBtn: $('#muteBtn'),
    fsBtn: $('#fsBtn'),
    captureBtn: $('#captureBtn'),
    captureLabel: $('#captureLabel'),
    captureModes: $('#captureModes'),
    rangeBar: $('#rangeBar'),
    rangeStart: $('#rangeStart'),
    rangeEnd: $('#rangeEnd'),
    rangeMarkA: $('#rangeMarkA'),
    rangeMarkB: $('#rangeMarkB'),
    rangeDuration: $('#rangeDuration'),
    rangeTrackFill: $('#rangeTrackFill'),
    rangeStep: $('#rangeStep'),
    rangeClear: $('#rangeClear'),
    rangeHint: $('#rangeHint'),
    rangeLive: $('#rangeLive'),
    draftRange: $('#draftRange'),
    draftRangeLabel: $('#draftRangeLabel'),
    draftRangeDuration: $('#draftRangeDuration'),
    draftRangeStart: $('#draftRangeStart'),
    draftRangeEnd: $('#draftRangeEnd'),
    draftRangeMarkA: $('#draftRangeMarkA'),
    draftRangeMarkB: $('#draftRangeMarkB'),
    openVideoBtn: $('#openVideoBtn'),
    openVideoBtn2: $('#openVideoBtn2'),
    videoInput: $('#videoInput'),
    exportBtn: $('#exportBtn'),

    feedbackPanel: $('#feedbackPanel'),
    panelEmpty: $('#panelEmpty'),
    panelBody: $('#panelBody'),
    panelTitle: $('#panelTitle'),
    frameTimeBadge: $('#frameTimeBadge'),
    timeBadgeText: $('#timeBadgeText'),
    discardDraftBtn: $('#discardDraftBtn'),

    frameCanvas: $('#frameCanvas'),
    frameBox: $('#frameBox'),
    undoBtn: $('#undoBtn'),
    clearBtn: $('#clearBtn'),
    colors: $('#colors'),
    sentiment: $('#sentiment'),

    noteText: $('#noteText'),
    micBtn: $('#micBtn'),
    micStatus: $('#micStatus'),
    micStatusText: $('#micStatusText'),

    refZone: $('#refZone'),
    refBtn: $('#refBtn'),
    refInput: $('#refInput'),
    refList: $('#refList'),

    audioRefZone: $('#audioRefZone'),
    audioRefBtn: $('#audioRefBtn'),
    audioRefInput: $('#audioRefInput'),
    audioRefList: $('#audioRefList'),

    saveFeedbackBtn: $('#saveFeedbackBtn'),
    saveFeedbackLabel: $('#saveFeedbackLabel'),
    saveHint: $('#saveHint'),

    feedbackList: $('#feedbackList'),
    listEmpty: $('#listEmpty'),
    countPill: $('#countPill'),
    clearAllBtn: $('#clearAllBtn'),
    saveStatus: $('#saveStatus'),
    saveStatusText: $('#saveStatusText'),

    exportModal: $('#exportModal'),
    exportTitle: $('#exportTitle'),
    exportSummary: $('#exportSummary'),
    exportPath: $('#exportPath'),
    exportPathText: $('#exportPathText'),
    copyPathBtn: $('#copyPathBtn'),
    exportPreview: $('#exportPreview'),
    exportPreviewWrap: $('#exportPreviewWrap'),
    copyPromptBtn: $('#copyPromptBtn'),
    copyPromptPathBtn: $('#copyPromptPathBtn'),
    openFolderBtn: $('#openFolderBtn'),
    downloadImageLink: $('#downloadImageLink'),
    downloadPackageBtn: $('#downloadPackageBtn'),
    openBoardBtn: $('#openBoardBtn'),
    openPackageFolderBtn: $('#openPackageFolderBtn'),
    downloadHint: $('#downloadHint'),
    downloadFallback: $('#downloadFallback'),
    frameHint: $('#frameHint'),
    openTabLink: $('#openTabLink'),
    closeModalBtn: $('#closeModalBtn'),

    deviceBtn: $('#deviceBtn'),
    deviceModal: $('#deviceModal'),
    deviceList: $('#deviceList'),
    closeDeviceBtn: $('#closeDeviceBtn'),

    bridgeBtn: $('#bridgeBtn'),
    bridgeModal: $('#bridgeModal'),
    bridgeStatus: $('#bridgeStatus'),
    bridgeProgress: $('#bridgeProgress'),
    bridgeConfig: $('#bridgeConfig'),
    publishBtn: $('#publishBtn'),
    copyMcpBtn: $('#copyMcpBtn'),
    copyBriefPathBtn: $('#copyBriefPathBtn'),
    closeBridgeBtn: $('#closeBridgeBtn'),
    refVideoBtn: $('#refVideoBtn'),
    refVideoInput: $('#refVideoInput'),
    refVideoName: $('#refVideoName'),
    pointRefVideoBtn: $('#pointRefVideoBtn'),
    pointRefVideoBtnLabel: $('#pointRefVideoBtnLabel'),
    pointRefVideoInput: $('#pointRefVideoInput'),
    pointRefVideoEditor: $('#pointRefVideoEditor'),
    pointRefVideoSource: $('#pointRefVideoSource'),
    pointRefVideoPreview: $('#pointRefVideoPreview'),
    pointRefVideoMeta: $('#pointRefVideoMeta'),
    pointRefVideoStart: $('#pointRefVideoStart'),
    pointRefVideoEnd: $('#pointRefVideoEnd'),
    pointRefVideoMarkA: $('#pointRefVideoMarkA'),
    pointRefVideoMarkB: $('#pointRefVideoMarkB'),
    pointRefVideoPlay: $('#pointRefVideoPlay'),
    pointRefVideoTrim: $('#pointRefVideoTrim'),
    pointRefVideoRange: $('#pointRefVideoRange'),
    pointRefVideoNote: $('#pointRefVideoNote'),
    pointRefVideoClip: $('#pointRefVideoClip'),
    pointRefVideoClipPreview: $('#pointRefVideoClipPreview'),
    pointRefVideoClipMeta: $('#pointRefVideoClipMeta'),
    pointRefVideoRemove: $('#pointRefVideoRemove'),
    pointRefVideoStatus: $('#pointRefVideoStatus'),

    audioBtn: $('#audioBtn'),
    audioModal: $('#audioModal'),
    audioBands: $('#audioBands'),
    musicAudio: $('#musicAudio'),
    musicPickBtn: $('#musicPickBtn'),
    musicInput: $('#musicInput'),
    musicName: $('#musicName'),
    audioStartLabel: $('#audioStartLabel'),
    audioEndLabel: $('#audioEndLabel'),
    markStartBtn: $('#markStartBtn'),
    markEndBtn: $('#markEndBtn'),
    audioVolume: $('#audioVolume'),
    audioFadeIn: $('#audioFadeIn'),
    audioFadeOut: $('#audioFadeOut'),
    addAudioBtn: $('#addAudioBtn'),
    audioRangesList: $('#audioRanges'),
    audioHint: $('#audioHint'),
    closeAudioBtn: $('#closeAudioBtn'),

    dictationHint: $('#dictationHint'),

    confirmModal: $('#confirmModal'),
    confirmTitle: $('#confirmTitle'),
    confirmText: $('#confirmText'),
    confirmOk: $('#confirmOk'),
    confirmCancel: $('#confirmCancel'),

    lightbox: $('#lightbox'),
    lightboxImg: $('#lightboxImg'),
    lightboxCaption: $('#lightboxCaption'),
    lightboxClose: $('#lightboxClose'),

    toasts: $('#toasts'),
  };

  const state = {
    file: null,
    objectUrl: null,
    duration: 0,
    width: 0,
    height: 0,
    projectKey: null,
    feedbacks: [],
    draft: null,
    frameImg: null,
    frameToken: 0,
    tool: 'pen',
    color: '#FF4D0D',
    drawing: null,
    scrubbing: false,
    lastExport: null,
    lastPackageDir: null,
    packageProjectRef: null,
    lan: [],
    mic: { recognition: null, listening: false },
    videoFile: null,
    videoHash: '',
    captureMode: 'frame',
    rangeDraft: { start: null, end: null },
    rangeArmed: false,
    previewEnd: null,
    audioRanges: [],
    audioTrack: null,
    audioDraft: { start: 0, end: 0 },
    refVideoFile: null,
    pointRefVideo: null,
    published: null,
    mcpInfo: null,
    publishing: false,
  };

  /* ---------------------------------------------------------
     Toasts e confirmação
     --------------------------------------------------------- */

  function toast(message, options = {}) {
    const kind = options.kind || '';
    const icon = options.icon || (kind === 'error' ? 'i-x' : kind === 'warn' ? 'i-info' : 'i-check');

    // um aviso por vez: evita empilhar sobre os feedbacks
    els.toasts.innerHTML = '';

    const element = document.createElement('div');
    element.className = 'toast' + (kind ? ` toast--${kind}` : '');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#${icon}`);
    svg.append(use);

    const span = document.createElement('span');
    span.textContent = message;
    element.append(svg, span);

    els.toasts.append(element);
    requestAnimationFrame(() => element.classList.add('show'));
    setTimeout(() => {
      element.classList.remove('show');
      setTimeout(() => element.remove(), 280);
    }, options.duration || 4200);
  }

  let confirmResolver = null;

  function confirmDialog({ title = 'Tem certeza?', message = '', confirm = 'Confirmar', cancel = 'Cancelar', danger = false } = {}) {
    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
    }
    return new Promise((resolve) => {
      confirmResolver = resolve;
      els.confirmTitle.textContent = title;
      els.confirmText.textContent = message;
      els.confirmOk.textContent = confirm;
      els.confirmCancel.textContent = cancel;
      els.confirmOk.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
      els.confirmModal.hidden = false;
      setTimeout(() => els.confirmOk.focus(), 30);
    });
  }

  function settleConfirm(value) {
    els.confirmModal.hidden = true;
    const resolve = confirmResolver;
    confirmResolver = null;
    if (resolve) resolve(Boolean(value));
  }

  /* ---------------------------------------------------------
     Estado salvo (IndexedDB)
     --------------------------------------------------------- */

  const DB = {
    _promise: null,
    open() {
      if (!this._promise) {
        this._promise = new Promise((resolve, reject) => {
          if (!('indexedDB' in window)) {
            reject(new Error('IndexedDB indisponível'));
            return;
          }
          const request = indexedDB.open('framefix', 1);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('projects')) {
              db.createObjectStore('projects', { keyPath: 'key' });
            }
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

  function setSaveStatus(text, ok = true) {
    els.saveStatus.hidden = false;
    els.saveStatusText.textContent = text;
    els.saveStatus.classList.toggle('is-busy', /salvando/i.test(text));
    els.saveStatus.classList.toggle('is-error', !ok);
  }

  let persistSeq = 0;

  async function persist() {
    if (!state.projectKey) return;
    const seq = (persistSeq += 1);
    setSaveStatus('salvando…');
    try {
      await DB.put({
        key: state.projectKey,
        video: state.file,
        feedbacks: state.feedbacks,
        audioRanges: state.audioRanges,
        updatedAt: new Date().toISOString(),
      });
      if (seq === persistSeq) setSaveStatus(state.feedbacks.length ? 'salvo' : 'novo projeto');
    } catch (error) {
      console.warn(error);
      setSaveStatus('falha ao salvar', false);
      if (String(error && error.name) === 'QuotaExceededError') {
        toast('O navegador ficou sem espaço local. Exporte o pacote e limpe o projeto.', { kind: 'error', icon: 'i-x' });
      }
    }
  }

  async function restoreProject() {
    if (!state.projectKey) return;
    try {
      const project = await DB.get(state.projectKey);
      const savedAudio = Array.isArray(project?.audioRanges) ? project.audioRanges : [];
      if ((!project || !Array.isArray(project.feedbacks) || !project.feedbacks.length) && !savedAudio.length) {
        setSaveStatus('novo projeto');
        return;
      }
      state.feedbacks = Array.isArray(project.feedbacks) ? project.feedbacks : [];
      state.audioRanges = savedAudio;
      renderList();
      renderAudioBands();
      setSaveStatus('salvo');
      const parts = [];
      if (state.feedbacks.length) parts.push(`${state.feedbacks.length} feedback(s)`);
      if (state.audioRanges.length) parts.push(`${state.audioRanges.length} trecho(s) de trilha`);
      if (parts.length) toast(`Projeto retomado com ${parts.join(' e ')}.`, { icon: 'i-undo' });
    } catch (error) {
      console.warn(error);
      setSaveStatus('sem salvar local', false);
    }
  }

  /* ---------------------------------------------------------
     Vídeo
     --------------------------------------------------------- */

  function updatePlayIcon() {
    const playing = Boolean(state.file) && !els.video.paused;
    const use = els.playBtn.querySelector('use');
    if (use) use.setAttribute('href', playing ? '#i-pause' : '#i-play');
    els.playBtn.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    els.playBtn.title = playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)';
  }

  function updateMuteIcon() {
    const use = els.muteBtn.querySelector('use');
    if (use) use.setAttribute('href', els.video.muted ? '#i-mute' : '#i-volume');
    els.muteBtn.setAttribute('aria-label', els.video.muted ? 'Ativar som' : 'Silenciar');
  }

  function updateTimeLabel() {
    els.timeLabel.textContent = `${fmt(els.video.currentTime)} / ${fmt(state.duration)}`;
  }

  function syncSeek() {
    const duration = state.duration || 0;
    const current = clamp(els.video.currentTime || 0, 0, duration || 0);
    els.seek.value = String(current);
    els.seek.style.setProperty('--pct', duration ? `${(current / duration) * 100}%` : '0%');
    updateTimeLabel();
  }

  function togglePlay() {
    if (!state.file) {
      els.videoInput.click();
      return;
    }
    if (els.video.paused) {
      if (state.previewEnd != null && (els.video.currentTime || 0) >= state.previewEnd - 0.02) state.previewEnd = null;
      els.video.play().catch(() => toast('Não consegui dar play neste vídeo.', { kind: 'error' }));
    } else {
      els.video.pause();
    }
  }

  function step(delta) {
    if (!state.file) return;
    state.previewEnd = null;
    els.video.pause();
    const duration = state.duration || 0;
    els.video.currentTime = clamp((els.video.currentTime || 0) + delta, 0, Math.max(0, duration - 0.001));
    syncSeek();
  }

  async function openVideo(file) {
    if (!file) return;
    const name = file.name || 'video';
    const isVideo =
      (file.type && file.type.startsWith('video/')) ||
      /\.(mp4|m4v|mov|webm|mkv|ogv|avi)$/i.test(name);
    if (!isVideo) {
      toast('Escolha um arquivo de vídeo (MP4, MOV, WebM…).', { kind: 'warn', icon: 'i-film' });
      return;
    }
    if (state.draft && draftHasContent()) {
      const ok = await confirmDialog({
        title: 'Abrir outro vídeo',
        message: 'O feedback que você está escrevendo será descartado.',
        confirm: 'Descartar e abrir',
      });
      if (!ok) return;
    }

    stopMic();
    resetDraft();

    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = URL.createObjectURL(file);
    state.file = { name, size: file.size, type: file.type || '', lastModified: file.lastModified || 0 };
    state.videoFile = file;
    state.videoHash = '';
    state.published = null;
    state.rangeDraft = { start: null, end: null };
    state.rangeArmed = false;
    state.previewEnd = null;
    state.audioRanges = [];
    state.audioTrack = null;
    state.audioDraft = { start: 0, end: 0 };
    state.refVideoFile = null;
    if (els.musicAudio) {
      els.musicAudio.pause();
      els.musicAudio.removeAttribute('src');
      delete els.musicAudio.dataset.rangeId;
    }
    state.feedbacks = [];
    state.projectKey = `${name}::${file.size}`;
    state.duration = 0;
    state.width = 0;
    state.height = 0;

    els.player.classList.add('has-video');
    els.player.classList.remove('is-portrait');
    els.playerWrap.classList.remove('is-portrait');
    els.player.style.removeProperty('--par');
    els.player.style.removeProperty('width');
    els.player.style.removeProperty('height');
    els.playerFileName.textContent = name;
    els.playerFile.hidden = false;
    els.captureBtn.disabled = true;

    els.video.src = state.objectUrl;
    els.video.load();
    els.video.muted = false;
    updateMuteIcon();
    document.title = `${name} — Nex-Frame`;

    renderList();
    els.saveStatus.hidden = true;

    await restoreProject();
  }

  function layoutPlayer() {
    const portrait = Boolean(state.width && state.height && state.height > state.width);
    els.player.classList.toggle('is-portrait', portrait);
    els.playerWrap.classList.toggle('is-portrait', portrait);
    if (portrait) {
      const height = clamp(Math.round(window.innerHeight * 0.66), 360, 640);
      const width = Math.max(220, Math.round(height * (state.width / state.height)));
      els.player.style.height = `${height}px`;
      els.player.style.width = `${width}px`;
    } else {
      els.player.style.width = '';
      els.player.style.height = '';
    }
  }

  function onMetadata() {
    const width = els.video.videoWidth || 0;
    const height = els.video.videoHeight || 0;
    state.duration = Number.isFinite(els.video.duration) ? els.video.duration : 0;
    state.width = width;
    state.height = height;
    els.seek.max = String(state.duration);
    els.captureBtn.disabled = false;
    if (
      (state.rangeDraft.start != null && state.rangeDraft.start > state.duration) ||
      (state.rangeDraft.end != null && state.rangeDraft.end > state.duration)
    ) {
      resetRangeSelection();
    }
    layoutPlayer();
    syncSeek();
    renderMarkers();
    renderAudioBands();
    renderRangeBar();
    renderRangeFlowUI();
    updateRangeLive(true);
  }

  /* ---------------------------------------------------------
     Marcadores na timeline
     --------------------------------------------------------- */

  function renderMarkers() {
    els.markers.innerHTML = '';
    const duration = state.duration || 0;
    if (!duration) return;
    const sorted = state.feedbacks.slice().sort((a, b) => a.time - b.time);

    sorted.forEach((feedback) => {
      const range = pointRange(feedback);
      if (range) {
        const band = document.createElement('div');
        band.className = 'marker-band';
        band.style.left = `${clamp((range.start / duration) * 100, 0, 100)}%`;
        band.style.width = `${clamp((range.duration / duration) * 100, 0.4, 100)}%`;
        band.title = `Trecho ${fmt(range.start)} → ${fmt(range.end)}${feedback.text ? ' · ' + feedback.text.slice(0, 70) : ''}`;
        els.markers.append(band);
      }
    });

    if (state.draft && state.draft.kind === 'range') {
      const range = clampRange(state.draft.start, state.draft.end);
      const band = document.createElement('div');
      band.className = 'marker-band is-draft';
      band.style.left = `${clamp((range.start / duration) * 100, 0, 100)}%`;
      band.style.width = `${clamp((range.duration / duration) * 100, 0.4, 100)}%`;
      band.title = `Trecho em edição: ${fmt(range.start)} → ${fmt(range.end)}`;
      els.markers.append(band);
    }

    sorted.forEach((feedback) => {
      const range = pointRange(feedback);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'marker';
      button.style.left = `${clamp(((range ? range.start : feedback.time) / duration) * 100, 0, 100)}%`;
      button.title = range
        ? `Trecho ${fmt(range.start)} → ${fmt(range.end)}${feedback.text ? ' · ' + feedback.text.slice(0, 70) : ''}`
        : `${fmt(feedback.time)}${feedback.text ? ' · ' + feedback.text.slice(0, 70) : ''}`;
      button.setAttribute('aria-label', range ? `Tocar trecho ${fmt(range.start)} a ${fmt(range.end)}` : `Ir para ${fmt(feedback.time)}`);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        els.video.currentTime = clamp(range ? range.start : feedback.time, 0, duration);
        state.previewEnd = range ? range.end : null;
        syncSeek();
        els.video.play().catch(() => {});
      });
      els.markers.append(button);
    });
  }

  /* ---------------------------------------------------------
     Modo de captura: frame ou trecho A–B
     --------------------------------------------------------- */

  const AUDIO_REF_SLOTS = 4;
  const AUDIO_REF_MAX_BYTES = 30 * 1024 * 1024;

  function pointKind(feedback) {
    return feedback && feedback.kind === 'range' ? 'range' : 'frame';
  }

  function pointRange(feedback) {
    if (!feedback || pointKind(feedback) !== 'range') return null;
    const limit = state.duration || Math.max(Number(feedback.end) || 0, Number(feedback.start) || 0);
    const start = clamp(Number(feedback.start != null ? feedback.start : feedback.time) || 0, 0, limit || 0);
    const end = clamp(Number(feedback.end) || start, start, limit || start);
    if (!(end - start >= 0.05)) return null;
    return { start, end, duration: end - start };
  }

  function clampRange(startValue, endValue) {
    const duration = state.duration || 0;
    const start = clamp(Number(startValue) || 0, 0, duration || Math.max(0, Number(startValue) || 0));
    let end = clamp(Number(endValue) || 0, 0, duration || Math.max(0, Number(endValue) || 0));
    if (end < start + 0.5) end = Math.min(duration || start + 4, start + 4);
    return { start, end, duration: Math.max(0, end - start) };
  }

  let rangeLiveTick = 0;

  function readRangeSelection() {
    const duration = state.duration || 0;
    const limit = duration || Number.MAX_SAFE_INTEGER;
    const read = (value) => {
      if (value == null || value === '') return null;
      return clamp(Number(value) || 0, 0, limit);
    };
    const start = read(state.rangeDraft.start);
    const end = read(state.rangeDraft.end);
    return { start, end, duration: start != null && end != null ? Math.max(0, end - start) : 0 };
  }

  function setRangeSelection(startValue, endValue, options = {}) {
    state.rangeDraft = { start: startValue, end: endValue };
    if (options.armed != null) state.rangeArmed = Boolean(options.armed);
    if (options.updateDraft !== false && state.draft && state.draft.kind === 'range' && startValue != null && endValue != null) {
      const range = clampRange(startValue, endValue);
      state.draft.start = range.start;
      state.draft.end = range.end;
      state.draft.time = range.start;
      state.rangeDraft = { start: range.start, end: range.end };
    }
    renderRangeBar();
    renderRangeFlowUI();
    renderRangeDraft();
    updateRangeLive(true);
    return readRangeSelection();
  }

  function resetRangeSelection() {
    state.rangeArmed = false;
    state.rangeDraft = { start: null, end: null };
    renderRangeBar();
    renderRangeFlowUI();
    updateRangeLive(true);
  }

  function renderRangeBar() {
    if (!els.rangeStart) return;
    const duration = state.duration || 0;
    const selection = readRangeSelection();
    const current = clamp(els.video.currentTime || 0, 0, duration || 0);
    if (document.activeElement !== els.rangeStart) {
      els.rangeStart.max = String(Math.max(0, duration).toFixed(1));
      els.rangeStart.value = selection.start == null ? '' : selection.start.toFixed(1);
    }
    if (document.activeElement !== els.rangeEnd) {
      els.rangeEnd.max = String(Math.max(0, duration).toFixed(1));
      els.rangeEnd.value = selection.end == null ? '' : selection.end.toFixed(1);
      els.rangeEnd.placeholder = state.rangeArmed ? 'B atual' : '—';
    }
    let left = 0;
    let width = 0;
    if (selection.start != null) {
      const visualEnd = selection.end != null ? selection.end : state.rangeArmed ? current : selection.start;
      left = duration ? (selection.start / duration) * 100 : 0;
      width = duration ? ((visualEnd - selection.start) / duration) * 100 : 0;
      els.rangeDuration.textContent =
        selection.end != null
          ? `${selection.duration.toFixed(1)} s`
          : state.rangeArmed
            ? `${fmt(current)} · ${Math.max(0, current - selection.start).toFixed(1)} s`
            : '—';
    } else {
      els.rangeDuration.textContent = '—';
    }
    els.rangeTrackFill.style.left = `${clamp(left, 0, 100)}%`;
    els.rangeTrackFill.style.width = `${clamp(width, 0, 100)}%`;
    if (els.rangeBar) els.rangeBar.classList.toggle('is-armed', state.rangeArmed);
    if (els.rangeClear) {
      els.rangeClear.hidden = Boolean(state.draft) || (selection.start == null && selection.end == null && !state.rangeArmed);
    }
  }

  function renderRangeDraft() {
    if (!els.draftRange) return;
    const active = Boolean(state.draft && state.draft.kind === 'range');
    els.draftRange.hidden = !active;
    if (!active) return;
    const range = clampRange(state.draft.start, state.draft.end);
    state.draft.start = range.start;
    state.draft.end = range.end;
    state.rangeDraft = { start: range.start, end: range.end };
    els.draftRangeLabel.textContent = `${fmt(range.start)} → ${fmt(range.end)}`;
    els.draftRangeDuration.textContent = `${range.duration.toFixed(1)} s`;
    if (document.activeElement !== els.draftRangeStart) els.draftRangeStart.value = range.start.toFixed(1);
    if (document.activeElement !== els.draftRangeEnd) els.draftRangeEnd.value = range.end.toFixed(1);
    els.timeBadgeText.textContent = `${fmt(range.start)} → ${fmt(range.end)}`;
    els.saveHint.textContent = `O trecho ${fmt(range.start)} → ${fmt(range.end)} (${range.duration.toFixed(1)} s) será salvo inteiro.`;
  }

  function renderRangeFlowUI() {
    if (!els.captureLabel) return;
    const selection = readRangeSelection();
    const ready = selection.start != null && selection.end != null && selection.duration >= 0.5;
    const armed = state.captureMode === 'range' && state.rangeArmed && selection.start != null;
    if (els.captureBtn) els.captureBtn.classList.toggle('is-armed', armed);
    if (state.captureMode !== 'range') {
      els.captureLabel.textContent = 'Capturar frame';
      return;
    }
    if (state.draft && state.draft.kind === 'range') {
      els.captureLabel.textContent = 'Capturar outro trecho';
      if (els.rangeStep) els.rangeStep.textContent = `Trecho capturado: ${fmt(selection.start)} → ${fmt(selection.end)}`;
      if (els.rangeHint) els.rangeHint.textContent = 'Revise, escreva e salve no painel. Para trocar, capture outro trecho.';
      return;
    }
    if (armed) {
      els.captureLabel.textContent = 'Fechar trecho em B';
      if (els.rangeStep) els.rangeStep.textContent = `2. Assistindo desde ${fmt(selection.start)} — clique para fechar B`;
      if (els.rangeHint) els.rangeHint.textContent = 'Deixe o vídeo rodar até o fim do trecho e clique de novo. O B é o ponto em que você clicar.';
    } else if (ready) {
      els.captureLabel.textContent = 'Capturar trecho A–B';
      if (els.rangeStep) els.rangeStep.textContent = `Trecho marcado: ${fmt(selection.start)} → ${fmt(selection.end)}`;
      if (els.rangeHint) els.rangeHint.textContent = 'Clique para capturar este trecho, ou ajuste A e B nos campos acima.';
    } else {
      els.captureLabel.textContent = 'Marcar início A';
      if (els.rangeStep) els.rangeStep.textContent = '1. Marque o início A';
      if (els.rangeHint) els.rangeHint.textContent = 'Clique no começo do trecho. O vídeo segue tocando; clique de novo para fechar em B.';
    }
  }

  function updateRangeLive(force = false) {
    if (!els.rangeLive) return;
    const now = performance.now();
    if (!force && now - rangeLiveTick < 100) return;
    rangeLiveTick = now;
    const duration = state.duration || 0;
    if (!duration || state.captureMode !== 'range' || (state.draft && state.draft.kind === 'range')) {
      els.rangeLive.hidden = true;
      return;
    }
    const selection = readRangeSelection();
    if (selection.start == null) {
      els.rangeLive.hidden = true;
      return;
    }
    const end = selection.end != null ? selection.end : state.rangeArmed ? clamp(els.video.currentTime || 0, 0, duration) : null;
    if (end == null || end - selection.start < 0.03) {
      els.rangeLive.hidden = true;
      return;
    }
    els.rangeLive.hidden = false;
    els.rangeLive.style.left = `${clamp((selection.start / duration) * 100, 0, 100)}%`;
    els.rangeLive.style.width = `${clamp(((end - selection.start) / duration) * 100, 0.4, 100)}%`;
  }

  function tickRange() {
    if (state.captureMode !== 'range') return;
    const now = performance.now();
    if (now - rangeLiveTick < 120) return;
    renderRangeBar();
    updateRangeLive(true);
  }

  function setCaptureMode(mode, options = {}) {
    state.captureMode = mode === 'range' ? 'range' : 'frame';
    $$('.capture-mode').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.mode === state.captureMode);
    });
    if (els.rangeBar) els.rangeBar.hidden = state.captureMode !== 'range';
    if (els.panelTitle && !state.draft) {
      els.panelTitle.textContent = state.captureMode === 'range' ? 'Feedback do trecho' : 'Feedback do frame';
    }
    if (state.captureMode === 'frame') {
      state.rangeArmed = false;
    } else if (!options.keepRange) {
      state.rangeArmed = false;
      state.rangeDraft = { start: null, end: null };
    } else if (state.draft && state.draft.kind === 'range') {
      state.rangeDraft = { start: state.draft.start, end: state.draft.end };
      state.rangeArmed = false;
    }
    renderRangeBar();
    renderRangeFlowUI();
    updateRangeLive(true);
    renderMarkers();
  }

  async function chooseCaptureMode(mode) {
    const next = mode === 'range' ? 'range' : 'frame';
    if (state.captureMode === next) return;
    if (state.draft && state.draft.kind !== next) {
      if (draftHasContent()) {
        const ok = await confirmDialog({
          title: next === 'range' ? 'Capturar um trecho' : 'Capturar um frame',
          message: 'O feedback que você está escrevendo será descartado.',
          confirm: 'Descartar',
        });
        if (!ok) return;
      }
      resetDraft();
    }
    setCaptureMode(next);
    if (next === 'range') {
      toast('Modo trecho: clique em "Marcar início A" no começo e de novo em "Fechar trecho em B" no fim.', {
        icon: 'i-range',
        duration: 6000,
      });
    }
  }

  function readRangeInputs() {
    const duration = state.duration || 0;
    const start = els.rangeStart.value.trim() === '' ? null : clamp(Number(els.rangeStart.value) || 0, 0, duration || 0);
    const end = els.rangeEnd.value.trim() === '' ? null : clamp(Number(els.rangeEnd.value) || 0, 0, duration || 0);
    const armed = start != null && (end == null || end <= start);
    setRangeSelection(start, end, { armed });
  }

  function markRangePoint(which) {
    const duration = state.duration || 0;
    const time = clamp(els.video.currentTime || 0, 0, duration || 0);
    const selection = readRangeSelection();
    state.previewEnd = null;
    if (which === 'start') {
      setRangeSelection(time, null, { armed: true });
      return;
    }
    if (selection.start == null) {
      toast('Marque o início A primeiro.', { kind: 'warn', icon: 'i-range' });
      return;
    }
    if (time - selection.start < 0.5) {
      toast('O fim B precisa estar pelo menos 0,5 s depois do início A.', { kind: 'warn', icon: 'i-range' });
      return;
    }
    setRangeSelection(selection.start, time, { armed: false });
  }

  function markDraftRangePoint(which) {
    if (!state.draft || state.draft.kind !== 'range') return;
    const duration = state.duration || 0;
    const time = clamp(els.video.currentTime || 0, 0, duration || 0);
    state.previewEnd = null;
    if (which === 'start') {
      state.draft.start = time;
      if (state.draft.end <= time + 0.5) state.draft.end = Math.min(duration || time + 4, time + 4);
    } else {
      if (time <= state.draft.start + 0.5) {
        toast('O fim B precisa estar pelo menos 0,5 s depois do início A.', { kind: 'warn', icon: 'i-range' });
        return;
      }
      state.draft.end = time;
    }
    state.draft.time = state.draft.start;
    state.rangeDraft = { start: state.draft.start, end: state.draft.end };
    state.rangeArmed = false;
    renderRangeBar();
    renderRangeFlowUI();
    renderRangeDraft();
    updateRangeLive(true);
    renderMarkers();
  }

  function applyDraftRangeInputs() {
    if (!state.draft || state.draft.kind !== 'range') return;
    const duration = state.duration || 0;
    const start = clamp(Number(els.draftRangeStart.value) || 0, 0, duration || 0);
    const end = clamp(Number(els.draftRangeEnd.value) || 0, 0, duration || 0);
    if (end - start < 0.5) {
      toast('O trecho precisa ter pelo menos 0,5 s. Ajuste A e B.', { kind: 'warn', icon: 'i-range' });
      renderRangeDraft();
      return;
    }
    state.draft.start = start;
    state.draft.end = end;
    state.draft.time = start;
    state.rangeDraft = { start, end };
    state.rangeArmed = false;
    renderRangeBar();
    renderRangeFlowUI();
    renderRangeDraft();
    updateRangeLive(true);
    renderMarkers();
  }

  function frameDataUrl(video, maxWidth, type = 'image/png', quality) {
    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    if (!width || !height) return null;
    const scale = Math.min(1, maxWidth / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    try {
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL(type, quality);
    } catch (error) {
      console.warn(error);
      return null;
    }
  }

  async function seekVideo(time) {
    const target = clamp(Number(time) || 0, 0, Math.max(0, (state.duration || 0) - 0.04));
    if (Math.abs((els.video.currentTime || 0) - target) > 0.02) {
      els.video.currentTime = target;
      await waitEvent(els.video, 'seeked', 2200);
    }
    if (els.video.readyState < 2) await waitEvent(els.video, 'loadeddata', 1600);
    return target;
  }

  async function captureRangeStrip(range) {
    const times = [range.start, range.start + range.duration / 2, range.end - 0.04];
    const frames = [];
    for (const time of times) {
      try {
        const at = await seekVideo(time);
        const data = frameDataUrl(els.video, 720, 'image/jpeg', 0.82);
        if (data) frames.push({ t: Math.round(at * 100) / 100, data });
      } catch (error) {
        console.warn('Falha ao capturar frame do trecho:', error);
      }
    }
    return frames;
  }

  /* ---------------------------------------------------------
     Captura e rascunho
     --------------------------------------------------------- */

  function draftHasContent() {
    return (
      Boolean(state.draft) &&
      (els.noteText.value.trim().length > 0 ||
        state.draft.strokes.length > 0 ||
        state.draft.refs.length > 0 ||
        (state.draft.audioRefs || []).length > 0 ||
        Boolean(state.draft.referenceVideo))
    );
  }

  function strokeWidth() {
    return Math.max(4, Math.round(els.frameCanvas.width * 0.007));
  }

  function drawStroke(ctx, stroke) {
    const points = stroke.points || [];
    if (!points.length) return;
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.width || strokeWidth();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'pen') {
      if (points.length === 1) {
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length - 1; i += 1) {
          const midX = (points[i].x + points[i + 1].x) / 2;
          const midY = (points[i].y + points[i + 1].y) / 2;
          ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
        }
        const last = points[points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    } else if (stroke.tool === 'arrow' && points[1]) {
      const a = points[0];
      const b = points[1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length > 3) {
        const angle = Math.atan2(dy, dx);
        const head = Math.max(16, ctx.lineWidth * 4.4);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x - Math.cos(angle) * head * 0.72, b.y - Math.sin(angle) * head * 0.72);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - Math.cos(angle - 0.42) * head, b.y - Math.sin(angle - 0.42) * head);
        ctx.lineTo(b.x - Math.cos(angle + 0.42) * head, b.y - Math.sin(angle + 0.42) * head);
        ctx.closePath();
        ctx.fill();
      }
    } else if (stroke.tool === 'rect' && points[1]) {
      const a = points[0];
      const b = points[1];
      ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (stroke.tool === 'ellipse' && points[1]) {
      const a = points[0];
      const b = points[1];
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const rx = Math.abs(b.x - a.x) / 2;
      const ry = Math.abs(b.y - a.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(rx, 1), Math.max(ry, 1), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function redraw() {
    const canvas = els.frameCanvas;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (state.frameImg && state.frameImg.complete && state.frameImg.naturalWidth) {
      ctx.drawImage(state.frameImg, 0, 0, canvas.width, canvas.height);
    }
    if (state.draft) state.draft.strokes.forEach((stroke) => drawStroke(ctx, stroke));
  }

  function updateToolState() {
    const count = state.draft ? state.draft.strokes.length : 0;
    els.undoBtn.disabled = count === 0;
    els.clearBtn.disabled = count === 0;
  }

  function loadFrame(src) {
    const token = (state.frameToken += 1);
    state.frameImg = null;
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (token !== state.frameToken || !state.draft) return;
      state.frameImg = image;
      els.frameCanvas.width = image.naturalWidth;
      els.frameCanvas.height = image.naturalHeight;
      redraw();
      updateToolState();
    };
    image.onerror = () => toast('Não consegui carregar o frame capturado.', { kind: 'error' });
    image.src = src;
  }

  function startDraft(data) {
    stopMic();
    disposePointRefVideo();
    const kind = data.kind === 'range' ? 'range' : 'frame';
    const initialRange = kind === 'range' ? clampRange(data.start != null ? data.start : data.time, data.end) : null;
    state.draft = {
      ...data,
      kind,
      start: initialRange ? initialRange.start : null,
      end: initialRange ? initialRange.end : null,
      time: initialRange ? initialRange.start : Number(data.frameTime != null ? data.frameTime : data.time) || 0,
      frameTime: Number(data.frameTime != null ? data.frameTime : data.time) || 0,
      rangeFrames: (data.rangeFrames || []).map((item) => ({ ...item })),
      audioRefs: (data.audioRefs || []).map((item) => ({ ...item })),
      strokes: (data.strokes || []).map((stroke) => ({
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        points: (stroke.points || []).map((point) => ({ x: point.x, y: point.y })),
      })),
      refs: (data.refs || []).slice(),
      refInfo: (data.refInfo || []).slice(),
      referenceVideo: data.referenceVideo || null,
      sentiment: data.sentiment === 'keep' ? 'keep' : 'fix',
    };
    if (initialRange) state.rangeDraft = { start: initialRange.start, end: initialRange.end };
    setCaptureMode(kind, { keepRange: true });
    els.panelEmpty.hidden = true;
    els.panelBody.hidden = false;
    els.discardDraftBtn.hidden = false;
    if (els.panelTitle) els.panelTitle.textContent = initialRange ? 'Feedback do trecho' : 'Feedback do frame';
    els.frameTimeBadge.classList.add('is-active');
    els.timeBadgeText.textContent = initialRange
      ? `${fmt(initialRange.start)} → ${fmt(initialRange.end)}`
      : fmt(state.draft.frameTime);
    els.noteText.value = data.text || '';
    els.saveFeedbackLabel.textContent = data.editingId ? 'Salvar alterações' : 'Salvar feedback';
    els.saveHint.textContent = data.editingId
      ? `Editando o feedback de ${initialRange ? `${fmt(initialRange.start)} → ${fmt(initialRange.end)}` : fmt(state.draft.frameTime)}.`
      : initialRange
        ? `O trecho ${fmt(initialRange.start)} → ${fmt(initialRange.end)} (${initialRange.duration.toFixed(1)} s) será salvo inteiro.`
        : `O ponto será salvo com o timecode ${fmt(state.draft.frameTime)}.`;
    setSentiment(state.draft.sentiment);
    renderRefs();
    renderAudioRefs();
    renderPointRefVideo();
    renderRangeDraft();
    loadFrame(data.frame);
    updateToolState();
    autoGrowNote();
    els.dictationHint.hidden = window.isSecureContext;
  }

  function resetDraft() {
    stopMic();
    disposePointRefVideo();
    state.draft = null;
    state.drawing = null;
    state.frameImg = null;
    state.frameToken += 1;
    els.panelBody.hidden = true;
    els.panelEmpty.hidden = false;
    els.discardDraftBtn.hidden = true;
    if (els.panelTitle) {
      els.panelTitle.textContent = state.captureMode === 'range' ? 'Feedback do trecho' : 'Feedback do frame';
    }
    els.frameTimeBadge.classList.remove('is-active');
    els.timeBadgeText.textContent = 'sem frame';
    els.noteText.value = '';
    els.noteText.style.height = '';
    els.saveFeedbackLabel.textContent = 'Salvar feedback';
    els.micStatus.hidden = true;
    els.dictationHint.hidden = true;
    els.refList.innerHTML = '';
    els.refList.hidden = true;
    if (els.audioRefList) {
      els.audioRefList.innerHTML = '';
      els.audioRefList.hidden = true;
    }
    if (els.audioRefInput) els.audioRefInput.value = '';
    if (els.draftRange) els.draftRange.hidden = true;
    if (els.pointRefVideoInput) els.pointRefVideoInput.value = '';
    if (els.pointRefVideoNote) els.pointRefVideoNote.value = '';
    if (els.pointRefVideoStatus) setPointRefStatus('');
    const canvas = els.frameCanvas;
    canvas.width = 0;
    canvas.height = 0;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, 1, 1);
    state.rangeArmed = false;
    state.rangeDraft = { start: null, end: null };
    renderRangeBar();
    renderRangeFlowUI();
    updateRangeLive(true);
    renderMarkers();
  }

  async function captureRangeAt(startValue, endValue) {
    const range = clampRange(startValue, endValue);
    if (range.duration < 0.5) {
      toast('O trecho precisa ter pelo menos 0,5 s.', { kind: 'warn', icon: 'i-range' });
      return;
    }
    if (state.draft && draftHasContent()) {
      const ok = await confirmDialog({
        title: 'Capturar novo trecho',
        message: 'O feedback que você está escrevendo será descartado.',
        confirm: 'Descartar',
      });
      if (!ok) return;
    }

    state.previewEnd = null;
    els.video.pause();
    if (els.video.seeking) await waitEvent(els.video, 'seeked', 2200);
    if (els.video.readyState < 2) await waitEvent(els.video, 'loadeddata', 2500);
    if (els.video.readyState < 2) {
      toast('O vídeo ainda está carregando este ponto. Tente de novo em um instante.', { kind: 'warn' });
      return;
    }

    const current = els.video.currentTime || 0;
    const time = current >= range.start - 0.04 && current <= range.end + 0.04 ? clamp(current, range.start, range.end) : range.start;
    const frameTime = Math.min(time, Math.max(0, (state.duration || time) - 0.04));
    if (Math.abs(frameTime - current) > 0.02) await seekVideo(frameTime);

    const width = els.video.videoWidth || 0;
    const height = els.video.videoHeight || 0;
    if (!width || !height) {
      toast('Ainda não há frame disponível neste ponto.', { kind: 'warn' });
      return;
    }

    const scale = Math.min(1, 1600 / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(els.video, 0, 0, canvas.width, canvas.height);
    } catch (error) {
      console.warn(error);
      toast('Não consegui capturar o frame.', { kind: 'error' });
      return;
    }
    const frame = canvas.toDataURL('image/png');

    toast('Capturando o início, o meio e o fim do trecho…', { icon: 'i-range', duration: 3200 });
    const rangeFrames = await captureRangeStrip(range);
    await seekVideo(frameTime);
    if (!rangeFrames.length) {
      toast('O frame principal foi capturado, mas não consegui os quadros do trecho.', { kind: 'warn', icon: 'i-film' });
    }

    state.rangeArmed = false;
    state.rangeDraft = { start: range.start, end: range.end };
    startDraft({
      kind: 'range',
      time: range.start,
      start: range.start,
      end: range.end,
      frameTime,
      frame,
      rangeFrames,
      strokes: [],
      refs: [],
      audioRefs: [],
      text: '',
      sentiment: 'fix',
      referenceVideo: null,
      editingId: null,
      createdAt: null,
    });
    setTool('pen');
    toast(`Trecho ${fmt(range.start)} → ${fmt(range.end)} capturado (${range.duration.toFixed(1)} s).`, {
      icon: 'i-range',
      duration: 3200,
    });
    if (window.innerWidth < 1180) els.feedbackPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function closeRangeAt(endValue) {
    const selection = readRangeSelection();
    const start = selection.start;
    if (start == null) return;
    const end = clamp(Number(endValue) || 0, 0, state.duration || Number(endValue) || 0);
    if (end - start < 0.5) {
      toast('Ainda é muito curto: deixe passar pelo menos 0,5 s depois do A.', { kind: 'warn', icon: 'i-range' });
      return;
    }
    state.rangeArmed = false;
    state.rangeDraft = { start, end };
    renderRangeBar();
    renderRangeFlowUI();
    updateRangeLive(true);
    await captureRangeAt(start, end);
  }

  async function handleRangeAction() {
    if (!state.file) {
      toast('Abra um vídeo primeiro.', { kind: 'warn', icon: 'i-folder' });
      return;
    }
    if (!state.duration) {
      toast('Espere o vídeo carregar para marcar o trecho.', { kind: 'warn', icon: 'i-film' });
      return;
    }

    state.previewEnd = null;
    const duration = state.duration;
    const current = clamp(els.video.currentTime || 0, 0, duration);
    const selection = readRangeSelection();

    if (state.rangeArmed && selection.start != null) {
      if (current - selection.start < 0.5) {
        if (current < selection.start) {
          els.video.currentTime = selection.start;
          syncSeek();
          els.video.play().catch(() => {});
          toast('O vídeo estava antes do A: voltei para o início do trecho. Deixe rodar e clique de novo.', {
            kind: 'warn',
            icon: 'i-range',
          });
        } else {
          toast('Ainda é muito curto: deixe passar pelo menos 0,5 s depois do A.', { kind: 'warn', icon: 'i-range' });
        }
        return;
      }
      await closeRangeAt(current);
      return;
    }

    if (selection.start != null && selection.end != null) {
      if (selection.duration < 0.5) {
        toast('O trecho precisa ter pelo menos 0,5 s.', { kind: 'warn', icon: 'i-range' });
        return;
      }
      await captureRangeAt(selection.start, selection.end);
      return;
    }

    if (current >= duration - 0.08) {
      toast('O vídeo está no fim. Volte para o ponto onde o trecho começa.', { kind: 'warn', icon: 'i-range' });
      return;
    }

    setRangeSelection(current, null, { armed: true });
    if (els.video.paused) els.video.play().catch(() => {});
    toast(`Início A em ${fmt(current)}. Deixe rodar e clique em "Fechar trecho em B".`, {
      icon: 'i-range',
      duration: 5600,
    });
  }

  function primaryCapture() {
    if (state.captureMode === 'range') return handleRangeAction();
    return captureFrame();
  }

  async function captureFrame() {
    if (!state.file) {
      toast('Abra um vídeo primeiro.', { kind: 'warn', icon: 'i-folder' });
      return;
    }
    if (state.draft && draftHasContent()) {
      const ok = await confirmDialog({
        title: 'Capturar novo frame',
        message: 'O feedback que você está escrevendo será descartado.',
        confirm: 'Descartar',
      });
      if (!ok) return;
    }

    state.previewEnd = null;
    els.video.pause();
    if (els.video.seeking) await waitEvent(els.video, 'seeked', 2200);
    if (els.video.readyState < 2) await waitEvent(els.video, 'loadeddata', 2500);
    if (els.video.readyState < 2) {
      toast('O vídeo ainda está carregando este ponto. Tente de novo em um instante.', { kind: 'warn' });
      return;
    }

    const time = els.video.currentTime || 0;
    const width = els.video.videoWidth || 0;
    const height = els.video.videoHeight || 0;
    if (!width || !height) {
      toast('Ainda não há frame disponível neste ponto.', { kind: 'warn' });
      return;
    }

    const scale = Math.min(1, 1600 / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(els.video, 0, 0, canvas.width, canvas.height);
    } catch (error) {
      console.warn(error);
      toast('Não consegui capturar o frame.', { kind: 'error' });
      return;
    }

    startDraft({
      kind: 'frame',
      time,
      start: null,
      end: null,
      frameTime: time,
      frame: canvas.toDataURL('image/png'),
      rangeFrames: [],
      strokes: [],
      refs: [],
      audioRefs: [],
      text: '',
      sentiment: 'fix',
      referenceVideo: null,
      editingId: null,
      createdAt: null,
    });
    setTool('pen');
    toast(`Frame capturado em ${fmt(time)}.`, { icon: 'i-camera', duration: 2600 });
    if (window.innerWidth < 1180) els.feedbackPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------------------------------------------------
     Desenho no frame
     --------------------------------------------------------- */

  function canvasPoint(event) {
    const rect = els.frameCanvas.getBoundingClientRect();
    const scaleX = els.frameCanvas.width / (rect.width || 1);
    const scaleY = els.frameCanvas.height / (rect.height || 1);
    return {
      x: clamp((event.clientX - rect.left) * scaleX, 0, els.frameCanvas.width),
      y: clamp((event.clientY - rect.top) * scaleY, 0, els.frameCanvas.height),
    };
  }

  function setTool(tool) {
    state.tool = tool;
    $$('.tool[data-tool]').forEach((button) => button.classList.toggle('is-active', button.dataset.tool === tool));
  }

  function setColor(color) {
    state.color = color;
    $$('.swatch').forEach((button) => button.classList.toggle('is-active', button.dataset.color.toUpperCase() === color.toUpperCase()));
  }

  function setSentiment(value) {
    if (!state.draft) return;
    state.draft.sentiment = value === 'keep' ? 'keep' : 'fix';
    $$('.seg-btn').forEach((button) => button.classList.toggle('is-active', button.dataset.sent === state.draft.sentiment));
  }

  function autoGrowNote() {
    const textarea = els.noteText;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(240, Math.max(96, textarea.scrollHeight))}px`;
  }

  function appendNote(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const current = els.noteText.value;
    const separator = current && !/[\s\n]$/.test(current) ? ' ' : '';
    els.noteText.value = current + separator + clean;
    autoGrowNote();
    els.noteText.scrollTop = els.noteText.scrollHeight;
  }

  /* ---------------------------------------------------------
     Referências
     --------------------------------------------------------- */

  function imageFileToDataURL(file, maxSize = 1200) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
          canvas.height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        };
        image.onerror = () => reject(new Error('Imagem ilegível'));
        image.src = String(reader.result);
      };
      reader.onerror = () => reject(reader.error || new Error('Falha ao ler o arquivo'));
      reader.readAsDataURL(file);
    });
  }

  async function addRefFiles(files) {
    if (!state.draft) {
      toast('Capture um frame antes de adicionar uma referência.', { kind: 'warn' });
      return;
    }
    const images = Array.from(files || []).filter((file) => file && (file.type || '').startsWith('image/'));
    if (!images.length) return;
    const slots = Math.max(0, 6 - state.draft.refs.length);
    if (!slots) {
      toast('Máximo de 6 imagens de referência por ponto.', { kind: 'warn' });
      return;
    }
    for (const file of images.slice(0, slots)) {
      try {
        const source = await imageFileToDataURL(file);
        if (!state.draft) return;
        state.draft.refs.push(source);
        state.draft.refInfo.push({ name: file.name, type: file.type || 'image/png', size: file.size || 0 });
        renderRefs();
      } catch (error) {
        console.warn(error);
        toast(`Não consegui ler ${file.name || 'a imagem'}.`, { kind: 'warn' });
      }
    }
  }

  function renderRefs() {
    if (!state.draft) return;
    const list = els.refList;
    list.innerHTML = '';
    state.draft.refs.forEach((source, index) => {
      const info = state.draft.refInfo[index] || {};
      const wrapper = document.createElement('div');
      wrapper.className = 'ref-thumb';

      const image = document.createElement('img');
      image.src = source;
      image.alt = info.name ? `Referência ${index + 1}: ${info.name}` : `Referência ${index + 1}`;
      image.title = info.name || `Referência ${index + 1}`;
      image.addEventListener('click', () => openLightbox(source, info.name || `Referência ${index + 1} · ${fmt(state.draft.time)}`));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'ref-del';
      remove.title = 'Remover referência';
      remove.setAttribute('aria-label', 'Remover referência');
      remove.innerHTML = '<svg class="icon"><use href="#i-x"/></svg>';
      remove.addEventListener('click', (event) => {
        event.stopPropagation();
        state.draft.refs.splice(index, 1);
        state.draft.refInfo.splice(index, 1);
        renderRefs();
      });

      wrapper.append(image, remove);
      list.append(wrapper);
    });
    list.hidden = state.draft.refs.length === 0;
  }

  /* ---------------------------------------------------------
     Áudio de referência (background) do ponto
     --------------------------------------------------------- */

  function audioDuration(dataUrl) {
    return new Promise((resolve) => {
      const audio = new Audio();
      let finished = false;
      const finish = (value) => {
        if (finished) return;
        finished = true;
        audio.removeAttribute('src');
        try {
          audio.load();
        } catch {
          /* ignore */
        }
        resolve(Number.isFinite(value) ? value : 0);
      };
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish(0);
      setTimeout(() => finish(audio.duration), 5000);
      audio.src = dataUrl;
    });
  }

  async function addAudioRefFiles(files) {
    if (!state.draft) {
      toast('Capture um frame ou trecho antes de adicionar um áudio de referência.', { kind: 'warn' });
      return;
    }
    const audios = Array.from(files || []).filter((file) => file && (file.type || '').startsWith('audio/'));
    if (!audios.length) {
      toast('Escolha um arquivo de áudio (MP3, WAV, M4A, OGG…).', { kind: 'warn', icon: 'i-music' });
      return;
    }
    const slots = Math.max(0, AUDIO_REF_SLOTS - (state.draft.audioRefs || []).length);
    if (!slots) {
      toast(`Máximo de ${AUDIO_REF_SLOTS} áudios de referência por ponto.`, { kind: 'warn', icon: 'i-music' });
      return;
    }
    for (const file of audios.slice(0, slots)) {
      if (file.size > AUDIO_REF_MAX_BYTES) {
        toast(`${file.name}: use um áudio de até 30 MB.`, { kind: 'warn', icon: 'i-music' });
        continue;
      }
      try {
        const data = await readFileDataUrl(file);
        const duration = await audioDuration(data);
        if (!state.draft) return;
        state.draft.audioRefs.push({
          id: uid(),
          name: file.name || `audio-${state.draft.audioRefs.length + 1}`,
          type: file.type || 'audio/mpeg',
          size: file.size || 0,
          duration: Math.round(duration * 100) / 100,
          data,
          note: '',
        });
        renderAudioRefs();
        toast(`Áudio "${file.name}" anexado ao ponto.`, { icon: 'i-music' });
      } catch (error) {
        console.warn(error);
        toast(`Não consegui ler ${file.name || 'o áudio'}.`, { kind: 'warn', icon: 'i-music' });
      }
    }
  }

  function audioRefSpanForDraft(ref) {
    const duration = state.duration || 0;
    if (state.draft && state.draft.kind === 'range') {
      return clampRange(state.draft.start, state.draft.end);
    }
    const start = clamp(state.draft ? state.draft.frameTime : els.video.currentTime || 0, 0, duration || 0);
    const length = Math.min(20, Number(ref && ref.duration) || 10);
    return { start, end: clamp(start + Math.max(1, length), 0, duration || start + length) };
  }

  function useAudioRefAsTrack(ref) {
    if (!ref || !state.draft) return;
    if (!state.duration) {
      toast('Espere o vídeo carregar para posicionar o áudio.', { kind: 'warn', icon: 'i-film' });
      return;
    }
    const span = audioRefSpanForDraft(ref);
    const start = Math.round(span.start * 1000) / 1000;
    const end = Math.round(Math.max(span.start + 1, span.end) * 1000) / 1000;
    state.audioRanges.push({
      id: uid(),
      name: ref.name,
      type: ref.type,
      data: ref.data,
      start,
      end,
      volume: 0.55,
      fadeIn: 0.3,
      fadeOut: 0.6,
    });
    state.audioRanges.sort((a, b) => a.start - b.start);
    renderAudioBands();
    renderAudioRangesList();
    persist();
    syncAudio(true);
    toast(`Áudio de referência colocado como trilha de ${fmt(start)} a ${fmt(end)}.`, { icon: 'i-music' });
  }

  function renderAudioRefs() {
    if (!els.audioRefList) return;
    const refs = (state.draft && state.draft.audioRefs) || [];
    els.audioRefList.innerHTML = '';
    refs.forEach((ref) => {
      const item = document.createElement('div');
      item.className = 'audio-ref';

      const head = document.createElement('div');
      head.className = 'audio-ref-head';

      const icon = document.createElement('span');
      icon.className = 'audio-ref-icon';
      icon.innerHTML = '<svg class="icon"><use href="#i-wave"/></svg>';

      const name = document.createElement('div');
      name.className = 'audio-ref-name';
      const strong = document.createElement('strong');
      strong.textContent = ref.name;
      strong.title = ref.name;
      const meta = document.createElement('span');
      meta.textContent = [
        Number(ref.duration) > 0 ? fmt(ref.duration) : 'duração ?',
        Number(ref.size) > 0 ? formatRefBytes(ref.size) : null,
        'background',
      ]
        .filter(Boolean)
        .join(' · ');
      name.append(strong, meta);

      const actions = document.createElement('div');
      actions.className = 'audio-ref-actions';

      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'audio-ref-use';
      use.textContent = state.draft && state.draft.kind === 'range' ? 'Usar no trecho' : 'Usar como trilha';
      use.title = 'Colocar este áudio como trilha do ponto (entra no Brief e no render)';
      use.addEventListener('click', () => useAudioRefAsTrack(ref));

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'icon-act danger';
      remove.title = 'Remover áudio de referência';
      remove.setAttribute('aria-label', 'Remover áudio de referência');
      remove.innerHTML = '<svg class="icon"><use href="#i-trash"/></svg>';
      remove.addEventListener('click', () => {
        if (!state.draft) return;
        state.draft.audioRefs = state.draft.audioRefs.filter((entry) => entry.id !== ref.id);
        renderAudioRefs();
      });

      actions.append(use, remove);
      head.append(icon, name, actions);

      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = ref.data;

      const note = document.createElement('input');
      note.type = 'text';
      note.className = 'audio-ref-note';
      note.placeholder = 'Observação (ex.: só a batida, volume baixo, entra no corte)';
      note.value = ref.note || '';
      note.addEventListener('input', () => {
        const target = state.draft && state.draft.audioRefs.find((entry) => entry.id === ref.id);
        if (target) target.note = note.value;
      });

      item.append(head, audio, note);
      els.audioRefList.append(item);
    });
    els.audioRefList.hidden = refs.length === 0;
  }

  /* ---------------------------------------------------------
     Vídeo de referência do ponto (trecho A–B)
     --------------------------------------------------------- */

  function formatRefBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
    return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  }

  function setPointRefStatus(text, kind = '') {
    if (!els.pointRefVideoStatus) return;
    els.pointRefVideoStatus.textContent = text || '';
    els.pointRefVideoStatus.className = `ref-video-status${kind ? ` is-${kind}` : ''}`;
  }

  function disposePointRefVideo() {
    if (state.pointRefVideo?.objectUrl) {
      try {
        URL.revokeObjectURL(state.pointRefVideo.objectUrl);
      } catch {
        /* ignore */
      }
    }
    state.pointRefVideo = null;
    if (els.pointRefVideoPreview) {
      els.pointRefVideoPreview.pause();
      els.pointRefVideoPreview.removeAttribute('src');
      els.pointRefVideoPreview.dataset.objectUrl = '';
      els.pointRefVideoPreview.load();
    }
    if (els.pointRefVideoClipPreview) {
      els.pointRefVideoClipPreview.pause();
      els.pointRefVideoClipPreview.removeAttribute('src');
      els.pointRefVideoClipPreview.load();
    }
    if (els.pointRefVideoBtnLabel) els.pointRefVideoBtnLabel.textContent = 'Escolher';
    if (els.pointRefVideoEditor) els.pointRefVideoEditor.hidden = true;
    if (els.pointRefVideoSource) els.pointRefVideoSource.hidden = true;
    if (els.pointRefVideoClip) els.pointRefVideoClip.hidden = true;
    if (els.pointRefVideoRange) els.pointRefVideoRange.textContent = '';
    if (els.pointRefVideoMeta) els.pointRefVideoMeta.textContent = '';
    setPointRefStatus('');
  }

  function pointRefSelection() {
    const source = state.pointRefVideo;
    if (!source) return null;
    const start = clamp(Number(source.start) || 0, 0, Math.max(0, source.duration || 0));
    const end = clamp(Number(source.end) || start, start, Math.max(0, source.duration || 0));
    return { start, end, duration: Math.max(0, end - start) };
  }

  function renderPointRefVideo() {
    if (!els.pointRefVideoEditor) return;
    if (!state.draft) {
      disposePointRefVideo();
      return;
    }
    const saved = state.draft.referenceVideo;
    const source = state.pointRefVideo;
    const selection = pointRefSelection();
    const hasAny = Boolean(saved || source);
    els.pointRefVideoBtnLabel.textContent = hasAny ? 'Trocar' : 'Escolher';
    els.pointRefVideoEditor.hidden = !hasAny;
    if (!hasAny) {
      els.pointRefVideoSource.hidden = true;
      els.pointRefVideoClip.hidden = true;
      els.pointRefVideoRange.textContent = '';
      els.pointRefVideoMeta.textContent = '';
      setPointRefStatus('');
      return;
    }

    els.pointRefVideoNote.value = source?.note ?? saved?.note ?? '';

    const preview = els.pointRefVideoPreview;
    els.pointRefVideoSource.hidden = !source;
    if (source) {
      if (preview.dataset.objectUrl !== source.objectUrl) {
        preview.dataset.objectUrl = source.objectUrl;
        preview.src = source.objectUrl;
        preview.load();
      }
      const total = Number(source.duration) || 0;
      els.pointRefVideoStart.max = String(total.toFixed(1));
      els.pointRefVideoEnd.max = String(total.toFixed(1));
      els.pointRefVideoStart.value = selection ? selection.start.toFixed(1) : '0.0';
      els.pointRefVideoEnd.value = selection ? selection.end.toFixed(1) : '0.0';
      els.pointRefVideoMeta.textContent = `${source.file.name} · ${fmt(total)} · o trecho pode ter até 30 s`;
      if (selection) {
        els.pointRefVideoRange.textContent = `Recorte: A ${fmt(selection.start)} → B ${fmt(selection.end)} · ${selection.duration.toFixed(1)} s`;
      }
      const canTrim = Boolean(selection && selection.duration >= 0.5 && selection.duration <= 30 && !source.busy);
      els.pointRefVideoTrim.disabled = !canTrim;
      els.pointRefVideoPlay.disabled = !selection || selection.duration < 0.2;
    }

    if (saved) {
      els.pointRefVideoClip.hidden = false;
      if (els.pointRefVideoClipPreview.src !== saved.dataUrl) {
        els.pointRefVideoClipPreview.src = saved.dataUrl;
      }
      const start = Number(saved.start) || 0;
      const end = Number(saved.end) || 0;
      els.pointRefVideoClipMeta.textContent = `Trecho salvo: A ${fmt(start)} → B ${fmt(end)} · ${Number(saved.duration || end - start).toFixed(1)} s · ${formatRefBytes(saved.size)}`;
      if (!source) {
        els.pointRefVideoRange.textContent = `Trecho de referência: A ${fmt(start)} → B ${fmt(end)} (${Number(saved.duration || end - start).toFixed(1)} s)`;
      }
      setPointRefStatus('Trecho pronto. A IA recebe este vídeo no Brief e no pacote exportado.', 'ok');
    } else {
      els.pointRefVideoClip.hidden = true;
      if (!source) setPointRefStatus('');
    }
  }

  function choosePointReferenceVideo(file) {
    if (!state.draft) {
      toast('Capture um frame antes de adicionar um vídeo de referência.', { kind: 'warn' });
      return;
    }
    if (!file || !(file.type || '').startsWith('video/')) {
      toast('Escolha um vídeo de referência (MP4, MOV, WebM…).', { kind: 'warn', icon: 'i-film' });
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      toast('Vídeo muito grande: use um arquivo de até 200 MB.', { kind: 'warn', icon: 'i-film' });
      return;
    }
    if (state.pointRefVideo?.objectUrl) {
      try {
        URL.revokeObjectURL(state.pointRefVideo.objectUrl);
      } catch {
        /* ignore */
      }
    }
    const objectUrl = URL.createObjectURL(file);
    state.pointRefVideo = {
      file,
      objectUrl,
      duration: 0,
      start: 0,
      end: 0,
      note: state.draft.referenceVideo?.note || '',
      previewing: false,
      busy: false,
    };
    const video = els.pointRefVideoPreview;
    video.dataset.objectUrl = objectUrl;
    video.src = objectUrl;
    video.load();
    const onMeta = () => {
      if (!state.pointRefVideo || state.pointRefVideo.objectUrl !== objectUrl) return;
      const duration = Number(video.duration) || 0;
      state.pointRefVideo.duration = duration;
      state.pointRefVideo.start = 0;
      state.pointRefVideo.end = Math.min(duration, 10);
      renderPointRefVideo();
    };
    video.addEventListener('loadedmetadata', onMeta, { once: true });
    if (video.readyState >= 1) onMeta();
    renderPointRefVideo();
    toast('Vídeo escolhido. Marque A e B e gere o trecho.', { icon: 'i-film' });
  }

  async function trimPointReferenceVideo() {
    const source = state.pointRefVideo;
    if (!source || !state.draft) return;
    const selection = pointRefSelection();
    if (!selection || selection.duration < 0.5) {
      setPointRefStatus('Escolha um trecho de pelo menos 0,5 s.', 'error');
      return;
    }
    if (selection.duration > 30) {
      setPointRefStatus('O trecho pode ter no máximo 30 s.', 'error');
      return;
    }
    source.busy = true;
    source.previewing = false;
    els.pointRefVideoPreview.pause();
    els.pointRefVideoTrim.disabled = true;
    setPointRefStatus('Enviando o vídeo e cortando o trecho…');
    try {
      const result = await uploadFile(
        '/api/reference-trim',
        source.file,
        (ratio) => setPointRefStatus(`Enviando o vídeo… ${Math.round(ratio * 100)}%`),
        { 'X-Start': String(selection.start), 'X-End': String(selection.end) },
      );
      if (!result?.dataUrl) throw new Error(result?.error || 'O servidor não devolveu o trecho');
      state.draft.referenceVideo = {
        ...result,
        start: result.start ?? selection.start,
        end: result.end ?? selection.end,
        duration: result.duration ?? selection.duration,
        note: els.pointRefVideoNote.value.trim(),
      };
      source.note = state.draft.referenceVideo.note;
      setPointRefStatus(`Trecho pronto: ${Number(state.draft.referenceVideo.duration).toFixed(1)} s · ${formatRefBytes(result.size)}.`, 'ok');
      toast('Trecho de referência pronto. Salve o feedback para guardar.', { icon: 'i-film' });
    } catch (error) {
      setPointRefStatus(`Não consegui cortar: ${error.message}`, 'error');
      toast(`Não consegui cortar o trecho: ${error.message}`, { kind: 'error', icon: 'i-x' });
    } finally {
      if (state.pointRefVideo === source) {
        source.busy = false;
        renderPointRefVideo();
      }
    }
  }

  function removePointReferenceVideo() {
    if (state.draft) state.draft.referenceVideo = null;
    disposePointRefVideo();
    renderPointRefVideo();
    toast('Trecho de referência removido.', { icon: 'i-trash' });
  }

  /* ---------------------------------------------------------
     Salvar / editar / excluir feedbacks
     --------------------------------------------------------- */

  function saveFeedback() {
    if (!state.draft) return;
    const text = els.noteText.value.trim();
    const range = state.draft.kind === 'range' ? clampRange(state.draft.start, state.draft.end) : null;
    if (range && range.duration < 0.5) {
      toast('O trecho precisa ter pelo menos 0,5 s. Ajuste A e B.', { kind: 'warn', icon: 'i-range' });
      return;
    }
    if (!text && state.draft.strokes.length === 0 && !(state.draft.audioRefs || []).length) {
      toast(
        range
          ? 'Escreva o que mudar neste trecho, desenhe no frame ou envie um áudio de referência.'
          : 'Escreva o que mudar, desenhe no frame ou envie um áudio de referência.',
        { kind: 'warn', icon: 'i-pen' },
      );
      els.noteText.focus();
      return;
    }

    const now = Date.now();
    const frameTime = Math.round((Number(state.draft.frameTime != null ? state.draft.frameTime : state.draft.time) || 0) * 1000) / 1000;
    const item = {
      id: state.draft.editingId || uid(),
      kind: range ? 'range' : 'frame',
      time: range ? Math.round(range.start * 1000) / 1000 : frameTime,
      start: range ? Math.round(range.start * 1000) / 1000 : null,
      end: range ? Math.round(range.end * 1000) / 1000 : null,
      frameTime,
      text,
      sentiment: state.draft.sentiment === 'keep' ? 'keep' : 'fix',
      frame: state.draft.frame,
      annotated: els.frameCanvas.toDataURL('image/png'),
      strokes: JSON.parse(JSON.stringify(state.draft.strokes)),
      refs: state.draft.refs.slice(),
      refInfo: (state.draft.refInfo || []).slice(),
      audioRefs: JSON.parse(JSON.stringify(state.draft.audioRefs || [])),
      rangeFrames: JSON.parse(JSON.stringify(state.draft.rangeFrames || [])),
      referenceVideo: state.draft.referenceVideo ? JSON.parse(JSON.stringify(state.draft.referenceVideo)) : null,
      createdAt: state.draft.createdAt || now,
      updatedAt: now,
    };

    const index = state.draft.editingId ? state.feedbacks.findIndex((feedback) => feedback.id === state.draft.editingId) : -1;
    if (index >= 0) state.feedbacks[index] = item;
    else state.feedbacks.push(item);
    state.feedbacks.sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0));

    const wasEditing = Boolean(state.draft.editingId);
    resetDraft();
    renderList();
    persist();
    const label = range ? `Trecho ${fmt(item.start)} → ${fmt(item.end)}` : `Feedback de ${fmt(frameTime)}`;
    toast(wasEditing ? `${label} atualizado.` : `${label} salvo.`, { icon: 'i-check' });
    els.video.play().catch(() => {});
  }

  async function editFeedback(feedback) {
    if (state.draft && state.draft.editingId !== feedback.id && draftHasContent()) {
      const ok = await confirmDialog({
        title: 'Editar este feedback',
        message: 'O feedback aberto será descartado.',
        confirm: 'Continuar',
      });
      if (!ok) return;
    }
    const range = pointRange(feedback);
    const frameTime = Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0;
    els.video.pause();
    els.video.currentTime = clamp(frameTime, 0, state.duration || frameTime);
    state.previewEnd = range ? range.end : null;
    syncSeek();
    startDraft({
      kind: range ? 'range' : 'frame',
      time: range ? range.start : frameTime,
      start: range ? range.start : null,
      end: range ? range.end : null,
      frameTime,
      frame: feedback.frame,
      rangeFrames: feedback.rangeFrames || [],
      audioRefs: feedback.audioRefs || [],
      strokes: feedback.strokes || [],
      refs: feedback.refs || [],
      refInfo: feedback.refInfo || [],
      referenceVideo: feedback.referenceVideo || null,
      text: feedback.text || '',
      sentiment: feedback.sentiment || 'fix',
      editingId: feedback.id,
      createdAt: feedback.createdAt,
    });
    if (window.innerWidth < 1180) els.feedbackPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else els.noteText.focus();
  }

  async function deleteFeedback(feedback) {
    const range = pointRange(feedback);
    const ok = await confirmDialog({
      title: 'Excluir feedback',
      message: `Excluir o feedback do ${range ? `trecho ${fmt(range.start)} → ${fmt(range.end)}` : `ponto ${fmt(feedback.time)}`}?`,
      confirm: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    state.feedbacks = state.feedbacks.filter((item) => item.id !== feedback.id);
    if (state.draft && state.draft.editingId === feedback.id) resetDraft();
    renderList();
    persist();
    toast('Feedback excluído.', { icon: 'i-trash' });
  }

  async function clearAll() {
    if (!state.feedbacks.length) return;
    const ok = await confirmDialog({
      title: 'Limpar todos os feedbacks',
      message: `Isso apaga ${state.feedbacks.length} ponto(s) deste vídeo. Não dá para desfazer.`,
      confirm: 'Apagar tudo',
      danger: true,
    });
    if (!ok) return;
    state.feedbacks = [];
    resetDraft();
    renderList();
    persist();
    toast('Feedbacks apagados.');
  }

  function jumpTo(feedback) {
    const range = pointRange(feedback);
    els.video.pause();
    const start = range ? range.start : Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0;
    els.video.currentTime = clamp(start, 0, state.duration || start);
    state.previewEnd = range ? range.end : null;
    syncSeek();
    els.player.scrollIntoView({ behavior: 'smooth', block: 'center' });
    els.video.play().catch(() => {});
  }

  function actionButton(action, icon, label, danger = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-act' + (danger ? ' danger' : '');
    button.dataset.act = action;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg class="icon"><use href="#${icon}"/></svg>`;
    return button;
  }

  function renderList() {
    const items = state.feedbacks.slice().sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0));
    els.feedbackList.innerHTML = '';
    els.countPill.textContent = String(items.length);
    els.listEmpty.hidden = items.length > 0;
    els.exportBtn.disabled = items.length === 0;
    els.clearAllBtn.hidden = items.length === 0;

    items.forEach((feedback, index) => {
      const range = pointRange(feedback);
      const audioRefs = feedback.audioRefs || [];
      const card = document.createElement('article');
      card.className = 'fb-card' + (range ? ' is-range' : '');
      card.dataset.id = feedback.id;

      const thumb = document.createElement('div');
      thumb.className = 'fb-thumb';
      thumb.dataset.act = 'view';
      thumb.title = range ? 'Ampliar o frame do trecho' : 'Ampliar frame';
      const image = document.createElement('img');
      image.src = feedback.annotated || feedback.frame;
      image.alt = range ? `Frame do trecho ${fmt(range.start)}` : `Frame de ${fmt(feedback.time)}`;
      image.loading = 'lazy';
      const indexBadge = document.createElement('span');
      indexBadge.className = 'fb-index';
      indexBadge.textContent = `#${pad(index + 1)}`;
      const timeBadge = document.createElement('span');
      timeBadge.className = 'fb-time';
      timeBadge.textContent = range ? `${fmt(range.start)}–${fmt(range.end)}` : fmt(feedback.time);
      thumb.append(image, indexBadge, timeBadge);

      const main = document.createElement('div');
      main.className = 'fb-main';

      const tags = document.createElement('div');
      tags.className = 'fb-tags';
      const tag = document.createElement('span');
      tag.className = 'tag ' + (feedback.sentiment === 'keep' ? 'keep' : 'adjust');
      tag.textContent = feedback.sentiment === 'keep' ? 'Manter' : 'Ajustar';
      const sub = document.createElement('span');
      sub.className = 'fb-sub';
      const marks = (feedback.strokes || []).length;
      const refs = (feedback.refs || []).length;
      const videoRef = feedback.referenceVideo
        ? `vídeo ref. ${fmt(feedback.referenceVideo.start || 0)}–${fmt(feedback.referenceVideo.end || 0)}`
        : null;
      sub.textContent = [
        marks ? `${marks} marcação${marks > 1 ? 'ões' : ''}` : 'sem marcações',
        refs ? `${refs} referência${refs > 1 ? 's' : ''}` : null,
        audioRefs.length ? `${audioRefs.length} áudio${audioRefs.length > 1 ? 's' : ''}` : null,
        videoRef,
      ]
        .filter(Boolean)
        .join(' · ');
      if (range) {
        const rangeTag = document.createElement('span');
        rangeTag.className = 'tag range';
        rangeTag.textContent = `Trecho · ${range.duration.toFixed(1)} s`;
        tags.append(rangeTag);
      }
      tags.append(tag, sub);

      const text = document.createElement('p');
      text.className = 'fb-text' + (feedback.text ? '' : ' is-empty');
      text.textContent = feedback.text || 'Sem descrição — veja as marcações no frame.';

      main.append(tags, text);

      if (range && (feedback.rangeFrames || []).length > 1) {
        const strip = document.createElement('div');
        strip.className = 'fb-strip';
        feedback.rangeFrames.forEach((item) => {
          const figure = document.createElement('figure');
          const stripImage = document.createElement('img');
          stripImage.src = item.data;
          stripImage.alt = `Trecho em ${fmt(item.t)}`;
          stripImage.loading = 'lazy';
          stripImage.addEventListener('click', () => openLightbox(item.data, `Trecho ${fmt(range.start)} → ${fmt(range.end)} · frame em ${fmt(item.t)}`));
          const caption = document.createElement('figcaption');
          caption.textContent = fmt(item.t);
          figure.append(stripImage, caption);
          strip.append(figure);
        });
        main.append(strip);
      }

      if (refs) {
        const row = document.createElement('div');
        row.className = 'fb-refs';
        feedback.refs.forEach((source, refIndex) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'fb-ref';
          button.title = 'Ampliar referência';
          button.setAttribute('aria-label', `Ampliar referência ${refIndex + 1}`);
          const refImage = document.createElement('img');
          refImage.src = source;
          refImage.alt = `Referência ${refIndex + 1}`;
          refImage.loading = 'lazy';
          button.append(refImage);
          button.addEventListener('click', () => openLightbox(source, `Referência · ${fmt(feedback.time)}`));
          row.append(button);
        });
        main.append(row);
      }

      if (audioRefs.length) {
        const row = document.createElement('div');
        row.className = 'fb-audios';
        audioRefs.forEach((ref) => {
          const chip = document.createElement('span');
          chip.className = 'fb-audio';
          chip.title = `${ref.name}${ref.duration ? ` · ${fmt(ref.duration)}` : ''}${ref.note ? ` · ${ref.note}` : ''}`;
          const icon = document.createElement('svg');
          icon.setAttribute('class', 'icon');
          icon.innerHTML = '<use href="#i-wave"/>';
          const label = document.createElement('span');
          label.textContent = ref.name;
          chip.append(icon, label);
          row.append(chip);
        });
        main.append(row);
      }

      const actions = document.createElement('div');
      actions.className = 'fb-actions';
      actions.append(
        actionButton('jump', 'i-play', range ? `Tocar o trecho ${fmt(range.start)} → ${fmt(range.end)}` : `Ir para ${fmt(feedback.time)}`),
        actionButton('edit', 'i-pen', 'Editar feedback'),
        actionButton('del', 'i-trash', 'Excluir feedback', true),
      );

      card.append(thumb, main, actions);
      els.feedbackList.append(card);
    });

    renderMarkers();
  }

  /* ---------------------------------------------------------
     Microfone (ditado)
     --------------------------------------------------------- */

  const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;

  function setMicUI(live) {
    els.micBtn.classList.toggle('is-live', live);
    els.micBtn.setAttribute('aria-pressed', String(live));
    els.micStatus.hidden = !live;
    if (live) els.micStatusText.textContent = 'Ouvindo… fale à vontade';
  }

  function stopMic() {
    state.mic.listening = false;
    const recognition = state.mic.recognition;
    state.mic.recognition = null;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        /* ignora */
      }
    }
    setMicUI(false);
  }

  function toggleMic() {
    if (!state.draft) {
      toast('Capture um frame antes de ditar.', { kind: 'warn' });
      return;
    }
    if (state.mic.listening) {
      stopMic();
      return;
    }
    if (!window.isSecureContext) {
      els.noteText.focus();
      toast('Neste aparelho o microfone do app precisa de HTTPS. Use o microfone do teclado (Gboard/Siri) no campo de texto.', {
        kind: 'warn',
        icon: 'i-mic',
        duration: 8500,
      });
      return;
    }
    if (!SpeechRecognitionClass) {
      toast('Ditado não é suportado neste navegador. Use o Chrome ou o ditado do Windows (Win+H).', {
        kind: 'warn',
        icon: 'i-mic',
        duration: 6500,
      });
      return;
    }

    const recognition = new SpeechRecognitionClass();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    state.mic.recognition = recognition;
    state.mic.listening = true;

    els.noteText.focus();
    recognition.onstart = () => setMicUI(true);

    recognition.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      if (finalText) appendNote(finalText);
      if (state.mic.listening) {
        els.micStatusText.textContent = interimText ? `Ouvindo: ${interimText}` : 'Ouvindo… fale à vontade';
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech') {
        if (state.mic.listening) els.micStatusText.textContent = 'Ainda ouvindo…';
        return;
      }
      if (event.error === 'aborted') return;
      const messages = {
        'not-allowed': 'Permita o microfone no navegador para ditar.',
        'service-not-allowed': 'Permita o microfone no navegador para ditar.',
        network: 'O ditado precisa de internet. Como alternativa, use o ditado do Windows (Win+H).',
        'audio-capture': 'Nenhum microfone encontrado.',
        'language-not-supported': 'O ditado em português não está disponível neste navegador.',
      };
      toast(messages[event.error] || `Erro no ditado: ${event.error}`, { kind: 'warn', icon: 'i-mic', duration: 6500 });
      stopMic();
    };

    recognition.onend = () => {
      if (!state.mic.listening) {
        setMicUI(false);
        return;
      }
      try {
        recognition.start();
      } catch {
        setTimeout(() => {
          if (!state.mic.listening) return;
          try {
            recognition.start();
          } catch {
            stopMic();
          }
        }, 280);
      }
    };

    try {
      recognition.start();
    } catch (error) {
      console.warn(error);
      state.mic.listening = false;
      setMicUI(false);
      toast('Não consegui iniciar o microfone.', { kind: 'error' });
    }
  }

  /* ---------------------------------------------------------
     Lightbox
     --------------------------------------------------------- */

  function openLightbox(source, caption) {
    if (!source) return;
    els.lightboxImg.src = source;
    els.lightboxImg.alt = caption || 'Imagem ampliada';
    els.lightboxCaption.textContent = caption || '';
    els.lightbox.hidden = false;
    els.lightboxClose.focus();
  }

  function closeLightbox() {
    els.lightbox.hidden = true;
    els.lightboxImg.removeAttribute('src');
  }

  /* ---------------------------------------------------------
     Exportação
     --------------------------------------------------------- */

  function summarizeDrawings(strokes) {
    const counts = {};
    (strokes || []).forEach((stroke) => {
      counts[stroke.tool] = (counts[stroke.tool] || 0) + 1;
    });
    return counts;
  }

  function describeDrawings(drawings) {
    const labels = { pen: 'caneta', arrow: 'seta', rect: 'retângulo', ellipse: 'elipse' };
    return Object.entries(drawings || {})
      .map(([tool, count]) => `${count} ${labels[tool] || tool}`)
      .join(' + ');
  }

  function buildMarkdown(payload) {
    const lines = [];
    lines.push(`# Feedback de vídeo — ${payload.video.file}`, '');
    lines.push(`- **Vídeo:** ${payload.video.file}`);
    lines.push(`- **Duração:** ${payload.video.duration}`);
    if (payload.video.sha256) lines.push(`- **SHA-256 do vídeo:** ${payload.video.sha256}`);
    lines.push(`- **Exportado em:** ${fmtDate(payload.exportedAt)}`);
    lines.push(`- **Pontos:** ${payload.summary.total} (${payload.summary.adjust} para ajustar · ${payload.summary.keep} para manter)`);
    lines.push('');
    lines.push('> Cada ponto indica o instante exato do vídeo — ou um trecho A–B inteiro. O frame anotado mostra, desenhado à mão, o que está errado; as referências mostram o resultado desejado. As imagens são alvo visual; os vídeos A–B são referência de efeitos, não de conteúdo; os áudios são referência de trilha/background.');
    lines.push('');
    lines.push('---');

    payload.issues.forEach((issue) => {
      lines.push('');
      lines.push(`## ${issue.number}. ${issue.timecode} — ${issue.intent === 'keep' ? 'Manter' : 'Ajustar'}`);
      lines.push('');
      if (issue.kind === 'range') {
        lines.push(
          `**Trecho do vídeo:** ${fmt(issue.start)} → ${fmt(issue.end)} (${Number(issue.duration).toFixed(1)} s). O frame anotado é de ${fmt(issue.frameTimeSeconds)} (${Number(issue.frameTimeSeconds).toFixed(1)} s); os quadros de início, meio e fim estão em \`frames/trechos/\`.`,
        );
        lines.push('');
      }
      if (issue.description) {
        lines.push(issue.intent === 'keep' ? '**O que manter:**' : '**O que mudar:**');
        lines.push('');
        issue.description.split(/\n+/).forEach((paragraph) => lines.push(`> ${paragraph.trim()}`));
        lines.push('');
      }
      lines.push(`**Frame anotado:** \`${issue.annotatedFrame}\``);
      lines.push('');
      lines.push(`![Frame anotado em ${issue.timecode}](${issue.annotatedFrame})`);
      lines.push('');
      issue.referenceImages.forEach((reference, index) => {
        lines.push(`**Referência ${index + 1}:** \`${reference}\``);
        lines.push('');
        lines.push(`![Referência ${index + 1}](${reference})`);
        lines.push('');
      });
      (issue.audioRefs || []).forEach((audio, index) => {
        lines.push(
          `**Áudio de referência (background) ${index + 1}:** \`${audio.path}\`` +
            (audio.originalName ? ` (${audio.originalName})` : '') +
            (audio.note ? ` — ${audio.note}` : ' — usar como referência de trilha/ambiência.'),
        );
        lines.push('');
      });
      if (issue.referenceVideo) {
        lines.push(
          `**Vídeo de referência (A–B):** \`${issue.referenceVideo.path}\` — ${fmt(issue.referenceVideo.start)} a ${fmt(issue.referenceVideo.end)}` +
            (issue.referenceVideo.originalName ? ` (original: ${issue.referenceVideo.originalName})` : '') +
            (issue.referenceVideo.note ? ` — copiar os efeitos: ${issue.referenceVideo.note}` : ' — copiar apenas os efeitos do trecho.'),
        );
        lines.push('');
      }
      const drawings = describeDrawings(issue.drawings);
      if (drawings) {
        lines.push(`**Marcações:** ${drawings}`);
        lines.push('');
      }
      lines.push('---');
    });

    lines.push('');
    if (payload.projectReference) {
      lines.push(`**Vídeo de referência do projeto:** \`${payload.projectReference.path}\``);
      lines.push('');
    }
    lines.push('_Gerado pelo Nex-Frame._');
    return lines.join('\n');
  }

  function buildPrompt(payload) {
    const lines = [];
    lines.push('# Prompt para IA de vídeo', '');
    lines.push(`Corrija o vídeo **${payload.video.file}** (duração ${payload.video.duration}) seguindo o feedback abaixo.`);
    if (payload.video.sha256) lines.push(`SHA-256 do vídeo: ${payload.video.sha256}.`);
    if (payload.video.path) lines.push(`Caminho do vídeo no projeto: \`${payload.video.path}\`.`);
    lines.push('');
    lines.push('## Arquivos deste pacote', '');
    lines.push('- `BRIEFING.md` — visão geral do projeto, pasta e como usar.');
    lines.push('- `QUADRO.html` — quadro editável com todos os frames, comentários e referências.');
    lines.push('- `QUADRO.md` / `quadro.json` — quadro em texto e em dados para a IA.');
    lines.push('- `feedback.json` — pontos estruturados: timecode ou trecho A–B, descrição, imagens/vídeos/áudios de referência.');
    lines.push('- `feedback.md` — os mesmos pontos em texto.');
    lines.push(`- \`frames/\` — ${payload.issues.length} frame(s) do vídeo com as marcações feitas à mão.`);
    lines.push('- `frames/trechos/` — quadros do início, meio e fim de cada trecho A–B (quando houver).');
    lines.push('- `referencias/imagens/` — imagens de referência do resultado desejado (alvo visual).');
    lines.push('- `referencias/audios/` — áudios de referência de trilha/background (quando houver).');
    lines.push('- `referencias/videos/` — clipes A–B de referência de efeitos e o vídeo de referência do projeto (quando houver).');
    lines.push('- `referencias/INDICE.md` e `.json` — índice das referências, com nomes originais e trechos.');
    if (payload.sheet) lines.push(`- \`${payload.sheet}\` — folha única com os pontos e o prompt.`);
    lines.push('');
    lines.push('## Regras', '');
    lines.push('1. Altere **somente** os trechos indicados. Preserve enquadramento, movimento de câmera, luz, cor, áudio e duração de todo o restante — inclusive os pontos marcados como “Manter”.');
    lines.push('2. Use o timecode de cada ponto e o frame anotado (`frames/...`) para entender exatamente o que está marcado.');
    lines.push('3. Quando houver imagem de referência (`referencias/imagens/...`), trate-a como alvo visual do resultado.');
    lines.push('4. Mantenha a continuidade entre os planos: o resultado deve parecer o mesmo vídeo, não uma nova geração.');
    lines.push('5. Entregue o vídeo completo, no mesmo formato e na mesma duração, sem as marcações desenhadas.');
    lines.push('6. Quando houver vídeo de referência (`referencias/videos/..._A..._B....mp4`), copie apenas os efeitos do trecho A–B (movimento de câmera, corte, transição, ritmo, cor, textura); não copie o conteúdo do vídeo de referência.');
    lines.push('7. O vídeo original não está copiado no pacote; use o arquivo do projeto, o SHA-256 e o caminho informados no `BRIEFING.md`.');
    lines.push('8. Quando o ponto for um **trecho** (`kind: "range"`, com `start` e `end`), altere o intervalo inteiro entre A e B e mantenha a continuidade nas bordas; use os quadros em `frames/trechos/` para entender o movimento do trecho.');
    lines.push('9. Quando houver **áudio de referência** (`referencias/audios/...`), use-o como referência de trilha/background do ponto — clima, energia e textura — e mantenha a voz/áudio original quando o ponto não pedir troca.');
    lines.push('');
    lines.push('## Pontos de feedback', '');

    payload.issues.forEach((issue) => {
      lines.push(`### ${issue.number}. ${issue.timecode} — ${issue.intent === 'keep' ? 'Manter como está' : 'Ajustar'}`);
      lines.push('');
      if (issue.kind === 'range') {
        lines.push(
          `**Trecho:** ${fmt(issue.start)} → ${fmt(issue.end)} (${Number(issue.duration).toFixed(1)} s). Frame anotado em ${fmt(issue.frameTimeSeconds)} (${Number(issue.frameTimeSeconds).toFixed(1)} s); quadros do trecho em \`frames/trechos/\`.`,
        );
        lines.push('');
      }
      if (issue.description) {
        lines.push(issue.description);
        lines.push('');
      }
      lines.push(`- Frame: \`${issue.annotatedFrame}\``);
      (issue.rangeFrames || []).forEach((frame) => {
        lines.push(`- Quadro do trecho (${frame.timecode}): \`${frame.path}\``);
      });
      issue.referenceImages.forEach((reference, index) => {
        lines.push(`- Referência ${index + 1}: \`${reference}\``);
      });
      (issue.audioRefs || []).forEach((audio, index) => {
        lines.push(
          `- Áudio de referência (background) ${index + 1}: \`${audio.path}\`` +
            (audio.originalName ? ` (original: ${audio.originalName})` : '') +
            (audio.note ? ` — ${audio.note}` : ' — usar como referência de trilha/ambiência.'),
        );
      });
      if (issue.referenceVideo) {
        lines.push(
          `- Vídeo de referência (A–B, ${fmt(issue.referenceVideo.start)}–${fmt(issue.referenceVideo.end)}): \`${issue.referenceVideo.path}\`` +
            (issue.referenceVideo.originalName ? ` (original: ${issue.referenceVideo.originalName})` : '') +
            (issue.referenceVideo.note ? ` — copiar os efeitos: ${issue.referenceVideo.note}` : ' — copiar apenas os efeitos.'),
        );
      }
      const drawings = describeDrawings(issue.drawings);
      if (drawings) lines.push(`- Marcações no frame: ${drawings}`);
      lines.push('');
    });

    if (payload.projectReference) {
      lines.push('## Vídeo de referência do projeto', '');
      lines.push(`- \`${payload.projectReference.path}\``);
      lines.push('- Use este vídeo como referência geral de efeitos do projeto, não como conteúdo a ser copiado.');
      lines.push('');
    }

    lines.push('---', '');
    lines.push('_Gerado pelo Nex-Frame._');
    return lines.join('\n');
  }

  function packageFileBase(name, fallback) {
    return slug(String(name || '').replace(/\.[^.]+$/, '')) || fallback;
  }

  function dataUrlExtension(dataUrl, fallback = 'mp4') {
    const mime = (String(dataUrl || '').match(/^data:([^;,]+)/) || [])[1] || '';
    return (
      {
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/quicktime': 'mov',
        'video/x-matroska': 'mkv',
        'video/ogg': 'ogv',
      }[mime] || fallback
    );
  }

  function dataUrlFileExtension(dataUrl, fallback = 'bin') {
    const mime = (String(dataUrl || '').match(/^data:([^;,]+)/) || [])[1] || '';
    return (
      {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
        'audio/mpeg': 'mp3',
        'audio/mp3': 'mp3',
        'audio/mp4': 'm4a',
        'audio/aac': 'aac',
        'audio/wav': 'wav',
        'audio/x-wav': 'wav',
        'audio/ogg': 'ogg',
        'audio/webm': 'webm',
        'audio/flac': 'flac',
      }[mime] || fallback
    );
  }

  function referenceKindLabel(type) {
    return type === 'image' ? 'imagem' : type === 'audio' ? 'áudio' : 'vídeo';
  }

  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Falha ao ler o arquivo'));
      reader.readAsDataURL(file);
    });
  }

  async function fetchDataUrl(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return fileToDataURL(await response.blob());
  }

  async function collectProjectReference() {
    const refs = state.published?.references || [];
    const video = refs.find((ref) => ref.kind === 'video' || /\.(mp4|mov|webm|mkv)$/i.test(String(ref.file || '')));
    if (video?.url) {
      try {
        return { name: video.name || 'video-referencia.mp4', dataUrl: await fetchDataUrl(video.url) };
      } catch {
        /* tenta o arquivo selecionado abaixo */
      }
    }
    if (state.refVideoFile) {
      try {
        return { name: state.refVideoFile.name || 'video-referencia.mp4', dataUrl: await fileToDataURL(state.refVideoFile) };
      } catch {
        /* sem referencia de projeto */
      }
    }
    return null;
  }

  function buildBriefing(payload) {
    const lines = [];
    lines.push(`# Briefing do projeto — ${payload.video.file}`, '');
    lines.push(`- Pasta: \`${payload.folderName}\``);
    lines.push(`- Vídeo: ${payload.video.file} · ${payload.video.duration} · ${payload.video.width || '?'}×${payload.video.height || '?'}`);
    if (payload.video.sha256) lines.push(`- SHA-256 do vídeo: ${payload.video.sha256}`);
    if (payload.video.path) lines.push(`- Caminho do vídeo no projeto: \`${payload.video.path}\``);
    lines.push(`- Pontos: ${payload.summary.total} (${payload.summary.adjust} ajustar · ${payload.summary.keep} manter)`);
    lines.push(`- Exportado em: ${fmtDate(payload.exportedAt)}`);
    lines.push('');
    lines.push('## O que tem nesta pasta', '');
    lines.push('- `PROMPT-PARA-IA.md` — instruções principais para a IA.');
    lines.push('- `QUADRO.html` — quadro visual editável (abre no navegador, sem Figma/Word).');
    lines.push('- `QUADRO.md` / `quadro.json` — o mesmo quadro em texto e em dados para a IA.');
    lines.push('- `feedback.json` — pontos, referências e caminhos em formato estruturado.');
    lines.push('- `feedback.md` — os mesmos pontos em texto.');
    lines.push('- `frames/` — frame anotado de cada ponto.');
    lines.push('- `frames/trechos/` — quadros de início, meio e fim de cada trecho A–B.');
    lines.push('- `referencias/imagens/` — cópias das imagens de referência.');
    lines.push('- `referencias/audios/` — áudios de referência de background (quando houver).');
    lines.push('- `referencias/videos/` — clipes dos trechos A–B e o vídeo de referência do projeto (quando houver).');
    lines.push('- `referencias/INDICE.md` e `.json` — índice de todas as referências.');
    if (payload.sheet) lines.push(`- \`${payload.sheet}\` — folha única com os pontos e o prompt impresso.`);
    lines.push('');
    lines.push('## Como a IA deve usar', '');
    lines.push('1. Leia o `PROMPT-PARA-IA.md` e o `feedback.json` antes de editar.');
    lines.push('2. Use cada frame de `frames/` e o timecode do ponto para localizar o ajuste. Pontos `kind: "range"` valem para o intervalo `start`–`end` inteiro.');
    lines.push('3. As imagens em `referencias/imagens/` são alvo visual do resultado desejado.');
    lines.push('4. Os áudios em `referencias/audios/` são referência de trilha/background do ponto (clima, energia, textura).');
    lines.push('5. Os vídeos em `referencias/videos/` são referência de EFEITOS (movimento, corte, transição, ritmo, cor, textura); não copie o conteúdo deles.');
    lines.push('6. Preserve o restante do vídeo. Entregue o vídeo completo, sem as marcações desenhadas.');
    lines.push('7. O vídeo original não é copiado nesta pasta; use o arquivo do projeto, o caminho e o SHA-256 acima.');
    lines.push('8. Abra o `QUADRO.html` no navegador para revisar e editar o quadro; baixe o HTML editado e o JSON no próprio quadro.');
    lines.push('');
    lines.push('## Referências', '');
    if (!payload.references.length && !payload.projectReference) {
      lines.push('Nenhuma referência adicional neste projeto.');
    } else {
      payload.references.forEach((ref) => {
        const place = ref.point ? `Ponto ${String(ref.point).padStart(2, '0')} (${ref.timecode})` : 'Projeto';
        let line = `- ${place} — ${referenceKindLabel(ref.type)}: \`${ref.path}\``;
        if (ref.originalName) line += ` (original: ${ref.originalName})`;
        if (ref.type === 'video' && ref.point) line += ` — A ${fmt(ref.start)} a B ${fmt(ref.end)}`;
        if (ref.note) line += ` — ${ref.type === 'audio' ? ref.note : `copiar: ${ref.note}`}`;
        lines.push(line);
      });
    }
    lines.push('');
    lines.push('## Pontos', '');
    payload.issues.forEach((issue) => {
      lines.push(`### ${String(issue.number).padStart(2, '0')}. ${issue.timecode} — ${issue.intent === 'keep' ? 'Manter' : 'Ajustar'}`);
      if (issue.kind === 'range') {
        lines.push(`Trecho: ${fmt(issue.start)} → ${fmt(issue.end)} (${Number(issue.duration).toFixed(1)} s), frame anotado em ${fmt(issue.frameTimeSeconds)} (${Number(issue.frameTimeSeconds).toFixed(1)} s).`);
      }
      if (issue.description) lines.push(issue.description);
      lines.push(`- Frame: \`${issue.annotatedFrame}\``);
      (issue.rangeFrames || []).forEach((frame) => {
        lines.push(`- Quadro do trecho (${frame.timecode}): \`${frame.path}\``);
      });
      issue.referenceItems.forEach((item) => {
        let line = `- ${item.type === 'image' ? 'Imagem' : item.type === 'audio' ? 'Áudio' : 'Vídeo'} de referência: \`${item.path}\``;
        if (item.originalName) line += ` (original: ${item.originalName})`;
        if (item.type === 'video') line += ` — A ${fmt(item.start)} a B ${fmt(item.end)}`;
        if (item.note) line += ` — ${item.type === 'audio' ? item.note : `copiar: ${item.note}`}`;
        lines.push(line);
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  function buildReferenceIndex(payload) {
    const lines = ['# Índice de referências', '', `Projeto: ${payload.video.file}`, ''];
    if (!payload.references.length && !payload.projectReference) {
      lines.push('Nenhuma referência adicional neste projeto.');
      return lines.join('\n');
    }
    payload.references.forEach((ref) => {
      const place = ref.point ? `Ponto ${String(ref.point).padStart(2, '0')} (${ref.timecode})` : 'Projeto';
      let line = `- ${place} — ${referenceKindLabel(ref.type)}: \`${ref.path}\``;
      if (ref.originalName) line += ` — original: ${ref.originalName}`;
      if (ref.type === 'video' && ref.point) line += ` — A ${fmt(ref.start)} a B ${fmt(ref.end)} (${Number(ref.duration || 0).toFixed(1)} s)`;
      if (ref.type === 'audio' && ref.duration) line += ` — ${Number(ref.duration).toFixed(1)} s`;
      if (ref.note) line += ` — ${ref.type === 'audio' ? ref.note : `copiar: ${ref.note}`}`;
      lines.push(line);
    });
    return lines.join('\n');
  }

  function buildReferenceIndexJson(payload) {
    return JSON.stringify(
      {
        project: payload.folderName,
        video: payload.video.file,
        references: payload.references,
        projectReference: payload.projectReference,
      },
      null,
      2,
    );
  }

  function buildExportPayload() {
    const items = state.feedbacks.slice().sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0));
    const videoName = (state.file && state.file.name) || 'video.mp4';
    const folderName = `${slug(videoName.replace(/\.[^.]+$/, ''))}-briefing-${stampNow()}`;
    const entries = [];
    const issues = [];
    const references = [];

    items.forEach((feedback, index) => {
      const number = String(index + 1).padStart(3, '0');
      const range = pointRange(feedback);
      const frameTime = Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0;
      const pointTime = range ? range.start : frameTime;
      const fileTimecode = fmt(range ? range.start : feedback.time).replace(/:/g, '-');
      const timecode = range ? `${fmt(range.start)} → ${fmt(range.end)}` : fmt(feedback.time);
      const framePath = `frames/${number}_${fileTimecode}.png`;
      entries.push({ name: framePath, bytes: dataUrlToBytes(feedback.annotated || feedback.frame) });

      const rangeFrames = [];
      (feedback.rangeFrames || []).forEach((item, frameIndex) => {
        if (!item || !item.data) return;
        const ext = dataUrlFileExtension(item.data, 'jpg');
        const label = ['a', 'm', 'b'][frameIndex] || String(frameIndex + 1);
        const frameFramePath = `frames/trechos/${number}_${fileTimecode}_${label}.${ext}`;
        entries.push({ name: frameFramePath, bytes: dataUrlToBytes(item.data) });
        rangeFrames.push({
          label,
          timecode: fmt(item.t),
          timestampSeconds: Math.round((Number(item.t) || 0) * 100) / 100,
          path: frameFramePath,
        });
      });

      const referenceImages = [];
      const referenceItems = [];
      (feedback.refs || []).forEach((source, refIndex) => {
        const info = (feedback.refInfo || [])[refIndex] || {};
        const base = packageFileBase(info.name, `referencia-${refIndex + 1}`);
        const referencePath = `referencias/imagens/${number}_${fileTimecode}_ref${String(refIndex + 1).padStart(2, '0')}_${base}.png`;
        entries.push({ name: referencePath, bytes: dataUrlToBytes(source) });
        referenceImages.push(referencePath);
        const item = {
          type: 'image',
          path: referencePath,
          originalName: info.name || '',
          originalType: info.type || '',
          size: Number(info.size) || 0,
        };
        referenceItems.push(item);
        references.push({ ...item, point: index + 1, timecode });
      });

      const audioRefs = [];
      (feedback.audioRefs || []).forEach((ref, audioIndex) => {
        if (!ref || !ref.data) return;
        const ext = dataUrlFileExtension(ref.data, 'mp3');
        const base = packageFileBase(ref.name, `audio-${audioIndex + 1}`);
        const audioPath = `referencias/audios/${number}_${fileTimecode}_audio${String(audioIndex + 1).padStart(2, '0')}_${base}.${ext}`;
        entries.push({ name: audioPath, bytes: dataUrlToBytes(ref.data) });
        const item = {
          type: 'audio',
          path: audioPath,
          originalName: ref.name || '',
          originalType: ref.type || '',
          size: Number(ref.size) || 0,
          duration: Number(ref.duration) || 0,
          note: String(ref.note || ''),
        };
        audioRefs.push(item);
        referenceItems.push(item);
        references.push({ ...item, point: index + 1, timecode });
      });

      let referenceVideo = null;
      if (feedback.referenceVideo?.dataUrl) {
        const ref = feedback.referenceVideo;
        const base = packageFileBase(ref.name, 'video-referencia');
        const startLabel = fmt(ref.start).replace(/:/g, '-');
        const endLabel = fmt(ref.end).replace(/:/g, '-');
        const videoPath = `referencias/videos/${number}_${fileTimecode}_A${startLabel}_B${endLabel}_${base}.mp4`;
        entries.push({ name: videoPath, bytes: dataUrlToBytes(ref.dataUrl) });
        referenceVideo = {
          name: ref.name || 'referencia.mp4',
          path: videoPath,
          start: Number(ref.start) || 0,
          end: Number(ref.end) || 0,
          duration: Number(ref.duration) || 0,
          note: String(ref.note || ''),
          sha256: ref.sha256 || '',
          mime: ref.mime || 'video/mp4',
          originalName: ref.name || '',
        };
        const item = {
          type: 'video',
          path: videoPath,
          start: referenceVideo.start,
          end: referenceVideo.end,
          duration: referenceVideo.duration,
          note: referenceVideo.note,
          originalName: referenceVideo.name,
          sha256: referenceVideo.sha256,
        };
        referenceItems.push(item);
        references.push({ ...item, point: index + 1, timecode });
      }

      issues.push({
        number: index + 1,
        kind: range ? 'range' : 'frame',
        timestampSeconds: Math.round(pointTime * 100) / 100,
        timecode,
        start: range ? Math.round(range.start * 100) / 100 : null,
        end: range ? Math.round(range.end * 100) / 100 : null,
        duration: range ? Math.round(range.duration * 100) / 100 : null,
        frameTimeSeconds: Math.round(frameTime * 100) / 100,
        intent: feedback.sentiment === 'keep' ? 'keep' : 'adjust',
        description: feedback.text || '',
        annotatedFrame: framePath,
        rangeFrames,
        referenceImages,
        referenceItems,
        referenceVideo,
        audioRefs,
        drawings: summarizeDrawings(feedback.strokes),
      });
    });

    let projectReference = null;
    if (state.packageProjectRef?.dataUrl) {
      const base = packageFileBase(state.packageProjectRef.name, 'video-referencia-projeto');
      const ext = dataUrlExtension(state.packageProjectRef.dataUrl);
      const projectPath = `referencias/videos/projeto_${base}.${ext}`;
      entries.push({ name: projectPath, bytes: dataUrlToBytes(state.packageProjectRef.dataUrl) });
      projectReference = {
        type: 'video',
        scope: 'projeto',
        name: state.packageProjectRef.name || 'video-referencia.mp4',
        path: projectPath,
        note: 'Referência geral de efeitos do projeto.',
      };
      references.push(projectReference);
    }

    const sheet = state.lastExport?.dataUrl ? 'FOLHA-FEEDBACK.png' : null;
    if (sheet) {
      entries.push({ name: sheet, bytes: dataUrlToBytes(state.lastExport.dataUrl) });
    }

    const payload = {
      source: 'Nex-Frame',
      version: 2,
      folderName,
      exportedAt: new Date().toISOString(),
      video: {
        file: videoName,
        durationSeconds: Math.round((state.duration || 0) * 100) / 100,
        duration: fmt(state.duration),
        width: state.width || null,
        height: state.height || null,
        sha256: state.videoHash || state.published?.video?.sha256 || '',
        path: state.published?.video?.path || '',
        url: state.published?.video?.url || '',
      },
      sheet,
      projectReference,
      references,
      board: 'QUADRO.html',
      instructions:
        'Aplique somente as mudanças descritas em cada ponto. Cada item traz o timecode, o frame anotado e, quando houver, imagens de referência. Quando o ponto for um TRECHO (kind "range", com start/end), altere o intervalo inteiro e preserve a continuidade nas bordas. As imagens em referencias/imagens são alvo visual. Os áudios em referencias/audios são referência de trilha/background do ponto. Os vídeos em referencias/videos são referência de EFEITOS (movimento de câmera, corte, transição, ritmo, cor, textura); nunca copie o conteúdo. Preserve todo o restante do vídeo.',
      summary: {
        total: issues.length,
        adjust: issues.filter((issue) => issue.intent === 'adjust').length,
        keep: issues.filter((issue) => issue.intent === 'keep').length,
        ranges: issues.filter((issue) => issue.kind === 'range').length,
      },
      issues,
    };

    entries.push({ name: 'feedback.json', bytes: encoder.encode(JSON.stringify(payload, null, 2)) });
    entries.push({ name: 'feedback.md', bytes: encoder.encode(buildMarkdown(payload)) });
    entries.push({ name: 'PROMPT-PARA-IA.md', bytes: encoder.encode(buildPrompt(payload)) });
    entries.push({ name: 'QUADRO.html', bytes: encoder.encode(buildBoardHtml(payload)) });
    entries.push({ name: 'QUADRO.md', bytes: encoder.encode(buildBoardMarkdown(payload)) });
    entries.push({ name: 'quadro.json', bytes: encoder.encode(JSON.stringify(payload, null, 2)) });
    entries.push({ name: 'BRIEFING.md', bytes: encoder.encode(buildBriefing(payload)) });
    entries.push({ name: 'referencias/INDICE.md', bytes: encoder.encode(buildReferenceIndex(payload)) });
    entries.push({ name: 'referencias/INDICE.json', bytes: encoder.encode(buildReferenceIndexJson(payload)) });

    return { folderName, entries, payload };
  }

  /* ---------------------------------------------------------
     Quadro editável do projeto (HTML + Markdown + JSON)
     --------------------------------------------------------- */

  function boardEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  function buildBoardMarkdown(payload) {
    const lines = [];
    lines.push(`# Quadro do projeto — ${payload.video.file}`, '');
    lines.push(`- Pasta: \`${payload.folderName}\``);
    lines.push(`- Vídeo: ${payload.video.file} · ${payload.video.duration}`);
    if (payload.video.sha256) lines.push(`- SHA-256: ${payload.video.sha256}`);
    if (payload.video.path) lines.push(`- Caminho: \`${payload.video.path}\``);
    lines.push(`- Pontos: ${payload.summary.total} (${payload.summary.adjust} ajustar · ${payload.summary.keep} manter)`);
    lines.push(`- Exportado: ${fmtDate(payload.exportedAt)}`);
    lines.push('');
    lines.push('> Este quadro reúne os frames anotados, os comentários, as imagens e os vídeos de referência e o prompt. O `QUADRO.html` é a versão visual editável; o `quadro.json` é a versão estruturada.');
    lines.push('');
    payload.issues.forEach((issue) => {
      lines.push(`## ${String(issue.number).padStart(2, '0')}. ${issue.timecode} — ${issue.intent === 'keep' ? 'Manter' : 'Ajustar'}`);
      lines.push('');
      if (issue.kind === 'range') {
        lines.push(`**Trecho:** ${fmt(issue.start)} → ${fmt(issue.end)} (${Number(issue.duration).toFixed(1)} s) · frame em ${fmt(issue.frameTimeSeconds)} (${Number(issue.frameTimeSeconds).toFixed(1)} s)`);
        lines.push('');
      }
      lines.push(issue.description || '(sem comentário)');
      lines.push('');
      lines.push(`- Frame: \`${issue.annotatedFrame}\``);
      (issue.rangeFrames || []).forEach((frame) => {
        lines.push(`- Quadro do trecho (${frame.timecode}): \`${frame.path}\``);
      });
      issue.referenceItems.forEach((item) => {
        let line = `- ${item.type === 'image' ? 'Imagem' : item.type === 'audio' ? 'Áudio' : 'Vídeo'} de referência: \`${item.path}\``;
        if (item.originalName) line += ` (original: ${item.originalName})`;
        if (item.type === 'video') line += ` — A ${fmt(item.start)} a B ${fmt(item.end)}`;
        if (item.note) line += ` — ${item.type === 'audio' ? item.note : `copiar: ${item.note}`}`;
        lines.push(line);
      });
      lines.push('');
    });
    if (payload.projectReference) {
      lines.push('## Vídeo de referência do projeto', '', `- \`${payload.projectReference.path}\``, '');
    }
    lines.push('## Prompt para IA', '', '```text', buildPrompt(payload), '```', '');
    if (payload.sheet) lines.push(`## Folha`, '', `- \`${payload.sheet}\``, '');
    lines.push('_Gerado pelo Nex-Frame._');
    return lines.join('\n');
  }

  function buildBoardHtml(payload) {
    const items = state.feedbacks.slice().sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0));
    const cards = payload.issues.map((issue, index) => {
      const feedback = items[index] || {};
      const frame = feedback.annotated || feedback.frame || '';
      const refs = (feedback.refs || []).map((source, refIndex) => {
        const info = (feedback.refInfo || [])[refIndex] || {};
        return `<figure class="ref"><img src="${boardEscape(source)}" alt="${boardEscape(info.name || 'Referência')}"><figcaption>${boardEscape(info.name || `Referência ${refIndex + 1}`)}</figcaption></figure>`;
      }).join('');
      const strip = issue.kind === 'range' && (feedback.rangeFrames || []).length
        ? `<div class="strip">${feedback.rangeFrames.map((item) => `<figure><img src="${boardEscape(item.data)}" alt="Trecho em ${fmt(item.t)}"><figcaption>${fmt(item.t)}</figcaption></figure>`).join('')}</div>`
        : '';
      const audioBlock = (feedback.audioRefs || []).length
        ? `<div class="audio-block">${feedback.audioRefs.map((ref, audioIndex) => `<figure class="audio-ref"><figcaption>Áudio de referência ${audioIndex + 1}: ${boardEscape(ref.name)}${ref.note ? ` · ${boardEscape(ref.note)}` : ''}</figcaption><audio controls preload="metadata" src="${boardEscape(ref.data)}"></audio></figure>`).join('')}</div>`
        : '';
      const video = feedback.referenceVideo;
      const videoBlock = video?.dataUrl
        ? `<div class="point-video"><video controls preload="metadata" src="${boardEscape(video.dataUrl)}"></video><div class="video-meta">A ${fmt(video.start)} a B ${fmt(video.end)} · ${Number(video.duration || 0).toFixed(1)} s${video.originalName ? ` · original: ${boardEscape(video.originalName)}` : ''}</div><div class="note" contenteditable="true" data-edit="ponto-${issue.number}-video-note" data-label="Efeitos a copiar do vídeo do ponto ${issue.number}">${boardEscape(video.note || 'Descreva o efeito a copiar deste trecho.')}</div></div>`
        : '';
      const drawings = describeDrawings(issue.drawings);
      const rangeLine = issue.kind === 'range'
        ? `<p class="range-line"><b>TRECHO</b> ${fmt(issue.start)} → ${fmt(issue.end)} · ${Number(issue.duration).toFixed(1)} s · frame em ${fmt(issue.frameTimeSeconds)} (${Number(issue.frameTimeSeconds).toFixed(1)} s)</p>`
        : '';
      return `<article class="card" id="ponto-${issue.number}">
        <div class="card-head"><span class="num">${String(issue.number).padStart(2, '0')}</span><span class="time">${boardEscape(issue.timecode)}</span><span class="head-tags">${issue.kind === 'range' ? '<span class="tag range">Trecho</span>' : ''}<span class="tag ${issue.intent === 'keep' ? 'keep' : 'adjust'}">${issue.intent === 'keep' ? 'Manter' : 'Ajustar'}</span></span></div>
        ${frame ? `<div class="frame"><img src="${boardEscape(frame)}" alt="Frame ${boardEscape(issue.timecode)}"></div>` : ''}
        ${rangeLine}
        ${strip}
        <div class="comment" contenteditable="true" data-edit="ponto-${issue.number}-comentario" data-label="Comentário do ponto ${issue.number}">${boardEscape(issue.description || '')}</div>
        ${drawings ? `<p class="marks">Marcações: ${boardEscape(drawings)}</p>` : ''}
        ${refs ? `<div class="refs">${refs}</div>` : ''}
        ${audioBlock}
        ${videoBlock}
      </article>`;
    }).join('');

    const projectRef = state.packageProjectRef?.dataUrl
      ? `<section class="board-section"><h2>Vídeo de referência do projeto</h2><video controls preload="metadata" src="${boardEscape(state.packageProjectRef.dataUrl)}"></video><p class="small">${boardEscape(state.packageProjectRef.name || 'Referência do projeto')}</p><div class="note" contenteditable="true" data-edit="projeto-video-note" data-label="Efeitos a copiar do vídeo de referência do projeto">Use este vídeo como referência geral de efeitos (movimento, corte, transição, ritmo, cor). Não copie o conteúdo.</div></section>`
      : '';
    const sheet = state.lastExport?.dataUrl
      ? `<section class="board-section"><h2>Folha do projeto</h2><img class="sheet" src="${boardEscape(state.lastExport.dataUrl)}" alt="Folha do projeto"></section>`
      : '';
    const prompt = buildPrompt(payload);
    const refsIndex = payload.references.length
      ? payload.references.map((ref) => {
          const place = ref.point ? `Ponto ${String(ref.point).padStart(2, '0')} (${ref.timecode})` : 'Projeto';
          let line = `<li><b>${place}</b> — ${referenceKindLabel(ref.type)}: <code>${boardEscape(ref.path)}</code>`;
          if (ref.originalName) line += ` <span class="small">(original: ${boardEscape(ref.originalName)})</span>`;
          if (ref.type === 'video' && ref.point) line += ` — A ${fmt(ref.start)} a B ${fmt(ref.end)}`;
          if (ref.note) line += ` — copiar: ${boardEscape(ref.note)}`;
          return `${line}</li>`;
        }).join('')
      : '<li>Nenhuma referência adicional.</li>';
    const data = JSON.stringify(payload).replace(/</g, '\\u003c');

    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${boardEscape(payload.video.file)} — Quadro Nex-Frame</title>
<style>
:root{--bg:#F6F3ED;--card:#fff;--ink:#2E2924;--muted:#847A6E;--line:#E6DED2;--accent:#FF4D0D;--accent-soft:#FFF1E8;--green:#2C7A4B}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5}
.wrap{max-width:1360px;margin:0 auto;padding:24px 24px 60px}
.hero{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;padding:22px;border:1px solid var(--line);border-radius:18px;background:linear-gradient(135deg,#fff 0%,#FBF7F0 100%)}
.brand{font-weight:800;letter-spacing:-.03em;font-size:18px;white-space:nowrap}
.brand i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--accent);margin-right:7px}
.hero h1{margin:0;font-size:30px;letter-spacing:-.03em;line-height:1.1}
.hero .sub{margin:8px 0 0;color:var(--muted);font-size:13px}
.meta{margin:10px 0 0;color:var(--muted);font-size:12px}
.meta code{font-size:11px;word-break:break-all}
.actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
.btn{border:1px solid var(--line);border-radius:10px;padding:9px 12px;background:#fff;color:var(--ink);font:inherit;font-size:12px;font-weight:650;cursor:pointer}
.btn:hover{border-color:var(--accent);color:var(--accent)}
.btn.primary{background:var(--accent);color:#fff;border-color:var(--accent)}
.btn.primary:hover{background:#E94304;color:#fff}
.toolbar{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;gap:12px;align-items:center;margin:14px 0 16px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:rgba(246,243,237,.94);backdrop-filter:blur(8px)}
.toolbar .hint{color:var(--muted);font-size:11.5px}
.toolbar .buttons{display:flex;gap:6px;flex-wrap:wrap}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 18px}
.stat{padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:#fff}
.stat b{display:block;font-size:22px;letter-spacing:-.03em}
.stat span{color:var(--muted);font-size:11px}
.board-section{margin:18px 0;padding:16px;border:1px solid var(--line);border-radius:14px;background:#fff}
.board-section h2{margin:0 0 10px;font-size:16px;letter-spacing:-.02em}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.card{border:1px solid var(--line);border-radius:14px;background:#fff;overflow:hidden;break-inside:avoid}
.card-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}
.num{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:8px;background:var(--accent-soft);color:var(--accent);font-size:11px;font-weight:800}
.time{color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.tag{margin-left:auto;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:.04em}
.tag.adjust{background:#FFF1E8;color:#C13E05}
.tag.keep{background:#EAF6EF;color:var(--green)}
.tag.range{background:#FFF1E8;color:#C13E05;border:1px solid #FFD9C7}
.head-tags{margin-left:auto;display:inline-flex;gap:5px}
.head-tags .tag{margin-left:0}
.range-line{margin:10px 13px 0;color:#C13E05;font-size:11.5px;font-variant-numeric:tabular-nums}
.range-line b{letter-spacing:.05em}
.strip{display:flex;gap:6px;padding:8px 13px 0}
.strip figure{margin:0;flex:1;min-width:0}
.strip img{display:block;width:100%;height:64px;object-fit:cover;border-radius:6px;border:1px solid var(--line)}
.strip figcaption{font-size:9px;color:var(--muted);text-align:center;margin-top:2px}
.audio-block{padding:8px 13px 0}
.audio-block .audio-ref{margin:0 0 7px}
.audio-block figcaption{font-size:10.5px;color:var(--muted);margin-bottom:4px}
.audio-block audio{display:block;width:100%;height:32px}
.frame{background:#F1ECE3}
.frame img{display:block;width:100%;max-height:520px;object-fit:contain}
.comment{margin:0;padding:12px 13px 0;font-size:13px;line-height:1.55;white-space:pre-wrap}
.marks{margin:8px 13px 0;color:var(--muted);font-size:11.5px}
.refs{display:flex;flex-wrap:wrap;gap:8px;padding:10px 13px 0}
.ref{width:96px;margin:0}
.ref img{display:block;width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
.ref figcaption{font-size:9.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px}
.point-video{padding:10px 13px 13px}
.point-video video,.board-section video{display:block;width:100%;max-height:260px;border-radius:10px;background:#0D0B09;border:1px solid var(--line)}
.video-meta{color:var(--muted);font-size:10.5px;margin:5px 0 6px}
.note{padding:9px 10px;border:1px dashed var(--line);border-radius:9px;background:#FCFAF6;font-size:12px;white-space:pre-wrap}
[contenteditable="true"]{outline:none;cursor:text;border-radius:6px}
[contenteditable="true"]:focus{box-shadow:0 0 0 2px var(--accent-soft);background:#FFFBF7}
.hero h1[contenteditable="true"]{border-bottom:1px dashed transparent}
.hero h1[contenteditable="true"]:focus{border-bottom-color:var(--accent)}
pre.prompt{margin:0;padding:14px;border:1px solid var(--line);border-radius:12px;background:#FCFAF6;white-space:pre-wrap;word-break:break-word;font:12px/1.55 ui-monospace,Consolas,monospace}
.refs-index{margin:0;padding-left:18px;font-size:12px;line-height:1.6}
.refs-index code{font-size:11px;word-break:break-all}
.small{color:var(--muted);font-size:11px}
.sheet{display:block;width:100%;max-height:700px;object-fit:contain;border-radius:10px;border:1px solid var(--line)}
footer{margin-top:24px;color:var(--muted);font-size:11px;text-align:center}
@media (max-width:900px){.hero{flex-direction:column}.grid{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,1fr)}}
@media print{body{background:#fff}.toolbar,.actions,.hint{display:none!important}.wrap{max-width:none;padding:0}.hero,.board-section,.card{border-color:#ddd}.grid{grid-template-columns:repeat(2,1fr)}.card{page-break-inside:avoid}video{display:none!important}}
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div>
      <div class="brand"><i></i>Nex-Frame</div>
      <h1 contenteditable="true" data-edit="projeto-titulo" data-label="Título do projeto">${boardEscape(payload.video.file)}</h1>
      <p class="sub" contenteditable="true" data-edit="projeto-resumo" data-label="Resumo do projeto">Quadro editável do projeto: frames, comentários, referências, vídeos e prompt.</p>
      <p class="meta">Duração ${boardEscape(payload.video.duration)} · ${payload.summary.total} ponto(s) · ${payload.summary.adjust} ajustar · ${payload.summary.keep} manter${payload.video.sha256 ? ` · SHA-256 <code>${boardEscape(payload.video.sha256)}</code>` : ''}</p>
      ${payload.video.path ? `<p class="meta">Vídeo no projeto: <code>${boardEscape(payload.video.path)}</code></p>` : ''}
      ${payload.video.url ? `<p class="meta"><a href="${boardEscape(payload.video.url)}" target="_blank" rel="noopener">Abrir vídeo no projeto</a></p>` : ''}
    </div>
    <div class="actions">
      <button class="btn primary" id="save-board" type="button">Baixar quadro editado</button>
      <button class="btn" id="save-edits" type="button">Baixar edições (JSON)</button>
      <button class="btn" id="print-board" type="button">Imprimir / PDF</button>
    </div>
  </header>

  <div class="toolbar">
    <span class="hint">Edite os textos diretamente no quadro. Use <b>Baixar quadro editado</b> para salvar o HTML com as alterações; o JSON e o Markdown também são gerados na pasta.</span>
    <div class="buttons">
      <button class="btn" id="save-board-2" type="button">Salvar quadro</button>
      <button class="btn" id="save-edits-2" type="button">Salvar edições</button>
      <button class="btn" id="print-board-2" type="button">PDF</button>
    </div>
  </div>

  <div class="summary">
    <div class="stat"><b>${payload.summary.total}</b><span>pontos</span></div>
    <div class="stat"><b>${payload.summary.adjust}</b><span>ajustar</span></div>
    <div class="stat"><b>${payload.summary.keep}</b><span>manter</span></div>
    <div class="stat"><b>${payload.references.length}</b><span>referências copiadas</span></div>
  </div>

  <section class="prompt"><h2 style="font-size:16px;margin:0 0 10px">Prompt para IA</h2><pre class="prompt" contenteditable="true" data-edit="prompt-ia" data-label="Prompt para IA">${boardEscape(prompt)}</pre></section>

  <section class="points"><h2 style="font-size:18px;margin:22px 0 12px">Pontos do projeto</h2><div class="grid">${cards}</div></section>

  ${projectRef}
  ${sheet}

  <section class="board-section"><h2>Referências copiadas</h2><ul class="refs-index">${refsIndex}</ul></section>
  <footer>Gerado pelo Nex-Frame · ${boardEscape(payload.folderName)}</footer>
</div>
<script type="application/json" id="board-data">${data}</script>
<script>
(function(){
  var original = JSON.parse(document.getElementById('board-data').textContent);
  function edits(){
    return Array.prototype.slice.call(document.querySelectorAll('[data-edit]')).map(function(el){
      return { id: el.getAttribute('data-edit'), label: el.getAttribute('data-label') || '', value: (el.innerText || '').trim() };
    });
  }
  function download(name, text, type){
    var blob = new Blob([text], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function saveEdits(){
    var data = Object.assign({}, original, { edits: edits(), editedAt: new Date().toISOString() });
    download('EDICOES-QUADRO.json', JSON.stringify(data, null, 2), 'application/json');
  }
  function saveBoard(){
    var data = Object.assign({}, original, { edits: edits(), editedAt: new Date().toISOString() });
    document.getElementById('board-data').textContent = JSON.stringify(data);
    var html = '<!doctype html>\\n' + document.documentElement.outerHTML;
    download('QUADRO-editado.html', html, 'text/html');
  }
  ['save-board','save-board-2'].forEach(function(id){ var el = document.getElementById(id); if (el) el.addEventListener('click', saveBoard); });
  ['save-edits','save-edits-2'].forEach(function(id){ var el = document.getElementById(id); if (el) el.addEventListener('click', saveEdits); });
  ['print-board','print-board-2'].forEach(function(id){ var el = document.getElementById(id); if (el) el.addEventListener('click', function(){ window.print(); }); });
})();
</script>
</body>
</html>`;
  }

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function makeZip(entries) {
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() / 2) & 0x1f);
    const dosDate = (((now.getFullYear() - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
    const locals = [];
    const centrals = [];
    let offset = 0;

    entries.forEach((entry) => {
      const name = encoder.encode(entry.name);
      const data = entry.bytes;
      const crc = crc32(data);

      const local = new Uint8Array(30 + name.length);
      const localView = new DataView(local.buffer);
      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, 0x0800, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, dosTime, true);
      localView.setUint16(12, dosDate, true);
      localView.setUint32(14, crc, true);
      localView.setUint32(18, data.length, true);
      localView.setUint32(22, data.length, true);
      localView.setUint16(26, name.length, true);
      localView.setUint16(28, 0, true);
      local.set(name, 30);
      locals.push(local, data);

      const central = new Uint8Array(46 + name.length);
      const centralView = new DataView(central.buffer);
      centralView.setUint32(0, 0x02014b50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 0x0800, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, dosTime, true);
      centralView.setUint16(14, dosDate, true);
      centralView.setUint32(16, crc, true);
      centralView.setUint32(20, data.length, true);
      centralView.setUint32(24, data.length, true);
      centralView.setUint16(28, name.length, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      central.set(name, 46);
      centrals.push(central);

      offset += local.length + data.length;
    });

    const centralSize = centrals.reduce((sum, central) => sum + central.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(8, entries.length, true);
    endView.setUint16(10, entries.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, offset, true);

    return new Blob([...locals, ...centrals, end], { type: 'application/zip' });
  }

  /* ---------------------------------------------------------
     Folha única para a IA (PNG)
     --------------------------------------------------------- */

  const SHEET = {
    width: 2000,
    margin: 90,
    cardPad: 40,
    gap: 46,
    frameMaxW: 1120,
    frameMaxH: 720,
    font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif',
    bg: '#F7F3EC',
    ink: '#191510',
    muted: '#7D7264',
    line: '#E7DED1',
    accent: '#FF4D0D',
    accentInk: '#C13E05',
    accentSoft: '#FFF0E7',
    green: '#0F7A46',
    greenSoft: '#E7F6EE',
  };

  function loadImage(source) {
    return new Promise((resolve) => {
      if (!source) {
        resolve(null);
        return;
      }
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = source;
    });
  }

  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    String(text || '')
      .split(/\n/)
      .forEach((paragraph) => {
        const words = paragraph.split(/\s+/).filter(Boolean);
        if (!words.length) {
          lines.push('');
          return;
        }
        let line = '';
        words.forEach((word) => {
          const candidate = line ? `${line} ${word}` : word;
          if (line && ctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
          } else {
            line = candidate;
          }
        });
        if (line) lines.push(line);
      });
    return lines;
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.arcTo(x + width, y, x + width, y + r, r);
    ctx.lineTo(x + width, y + height - r);
    ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
    ctx.lineTo(x + r, y + height);
    ctx.arcTo(x, y + height, x, y + height - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawSheetFrame(ctx, image, x, y, width, height) {
    ctx.save();
    roundedRectPath(ctx, x, y, width, height, 18);
    ctx.clip();
    ctx.fillStyle = '#0B0908';
    ctx.fillRect(x, y, width, height);
    if (image) {
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      const drawW = image.naturalWidth * scale;
      const drawH = image.naturalHeight * scale;
      ctx.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
    }
    ctx.restore();
    ctx.strokeStyle = '#DFD5C7';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, x, y, width, height, 18);
    ctx.stroke();
  }

  function drawReferenceBox(ctx, image, x, y, width, height, label) {
    ctx.save();
    roundedRectPath(ctx, x, y, width, height, 12);
    ctx.clip();
    ctx.fillStyle = '#F1ECE3';
    ctx.fillRect(x, y, width, height);
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const drawW = image.naturalWidth * scale;
    const drawH = image.naturalHeight * scale;
    ctx.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
    ctx.restore();
    ctx.strokeStyle = SHEET.line;
    ctx.lineWidth = 2;
    roundedRectPath(ctx, x, y, width, height, 12);
    ctx.stroke();

    ctx.fillStyle = 'rgba(14,11,9,.66)';
    roundedRectPath(ctx, x + 8, y + 8, 30, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 16px ${SHEET.font}`;
    const text = String(label);
    const textWidth = ctx.measureText(text).width;
    ctx.fillText(text, x + 8 + (30 - textWidth) / 2, y + 14);
  }

  async function renderFeedbackSheet(points, meta) {
    const prepared = [];
    for (const point of points) {
      const frame = await loadImage(point.annotated || point.frame);
      const refs = [];
      for (const source of point.refs || []) {
        const image = await loadImage(source);
        if (image) refs.push(image);
      }
      const rangeFrames = [];
      for (const item of point.rangeFrames || []) {
        const image = await loadImage(item.data);
        if (image) rangeFrames.push({ ...item, image });
      }
      prepared.push({ ...point, frame, refs, rangeFrames });
    }

    const measure = document.createElement('canvas').getContext('2d');
    const cards = [];

    const logo = await loadImage('logo.png');

    for (const point of prepared) {
      const sourceW = point.frame ? point.frame.naturalWidth : 16;
      const sourceH = point.frame ? point.frame.naturalHeight : 9;
      const scale = Math.min(SHEET.frameMaxW / sourceW, SHEET.frameMaxH / sourceH);
      const frameW = Math.max(1, Math.round(sourceW * scale));
      const frameH = Math.max(1, Math.round(sourceH * scale));
      const availableTextW = SHEET.width - SHEET.margin * 2 - SHEET.cardPad * 2 - frameW - SHEET.gap;
      const textW = Math.min(availableTextW, 760);
      const contentW = frameW + SHEET.gap + textW;
      const contentX = SHEET.margin + Math.max(SHEET.cardPad, Math.round((SHEET.width - SHEET.margin * 2 - contentW) / 2));
      const note = String(point.text || '').trim();

      measure.font = `400 32px ${SHEET.font}`;
      const lines = wrapLines(measure, note || 'Sem descrição — siga as marcações no frame.', textW);
      if (point.referenceVideo) {
        const ref = point.referenceVideo;
        lines.push(
          ...wrapLines(
            measure,
            `Vídeo de referência A–B (${fmt(ref.start)}–${fmt(ref.end)}): ${ref.note || 'copie os efeitos deste trecho.'}`,
            textW,
          ),
        );
      }
      if ((point.audioRefs || []).length) {
        point.audioRefs.forEach((ref, audioIndex) => {
          lines.push(
            ...wrapLines(
              measure,
              `Áudio de referência (background) ${audioIndex + 1}: ${ref.name}${ref.note ? ` — ${ref.note}` : ' — use como referência de trilha/ambiência.'}`,
              textW,
            ),
          );
        });
      }
      const bodyH = lines.length * 46;

      const refGap = 14;
      const refBoxW = Math.min(300, Math.max(220, Math.floor((textW - refGap) / 2)));
      const refBoxH = Math.round(refBoxW * 0.72);
      const perRow = Math.max(1, Math.min(3, Math.floor((textW + refGap) / (refBoxW + refGap))));
      const refRows = point.refs.length ? Math.ceil(point.refs.length / perRow) : 0;
      const refsH = refRows ? 52 + refRows * (refBoxH + refGap) : 0;
      const rangeLabelH = point.kind === 'range' ? 38 : 0;
      const stripH = (point.rangeFrames || []).length ? 158 : 0;
      const textH = 92 + rangeLabelH + bodyH + refsH;
      const cardH = Math.max(frameH + stripH, textH) + SHEET.cardPad * 2;

      cards.push({
        ...point,
        frameW,
        frameH,
        textW,
        contentX,
        note,
        lines,
        bodyH,
        refBoxW,
        refBoxH,
        refGap,
        perRow,
        refRows,
        refsH,
        rangeLabelH,
        stripH,
        textH,
        cardH,
      });
    }

    const footerText = [
      'Aplique somente as mudanças marcadas em cada ponto. Preserve enquadramento, movimento de câmera, luz, cor, áudio e duração de todo o resto do vídeo.',
      'As marcações desenhadas no frame (setas, círculos e rabiscos) mostram o que ajustar. As imagens de referência mostram o resultado desejado.',
      'O prompt completo está impresso logo abaixo e também pode ser copiado no Nex-Frame.',
      'Não procure arquivos no disco nem tente adivinhar o vídeo pelo nome: use esta imagem e o vídeo fornecido.',
    ];
    measure.font = `400 26px ${SHEET.font}`;
    const footerLines = [];
    footerText.forEach((paragraph, index) => {
      footerLines.push(...wrapLines(measure, paragraph, SHEET.width - SHEET.margin * 2 - 64));
      if (index < footerText.length - 1) footerLines.push('');
    });
    const footerBoxH = 92 + footerLines.length * 36;

    const promptText = String(meta.prompt || '').trim();
    measure.font = `400 24px ${SHEET.font}`;
    const promptLines = promptText ? wrapLines(measure, promptText, SHEET.width - SHEET.margin * 2 - 64) : [];
    const promptBoxH = promptText ? 100 + promptLines.length * 32 : 0;

    const headerH = 336;
    const cardsH = cards.reduce((sum, card) => sum + card.cardH + 26, 0);
    const footerY = SHEET.margin + headerH + cardsH + 20;
    const totalH = Math.ceil(footerY + footerBoxH + 56 + promptBoxH + 24 + SHEET.margin);

    const canvas = document.createElement('canvas');
    canvas.width = SHEET.width;
    canvas.height = Math.max(700, totalH);
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = SHEET.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    /* cabeçalho */
    let y = SHEET.margin;
    if (logo) {
      ctx.drawImage(logo, SHEET.margin - 4, y - 6, 68, 68);
    } else {
      ctx.fillStyle = SHEET.accent;
      roundedRectPath(ctx, SHEET.margin, y, 56, 56, 16);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(SHEET.margin + 23, y + 17);
      ctx.lineTo(SHEET.margin + 23, y + 39);
      ctx.lineTo(SHEET.margin + 41, y + 28);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = SHEET.ink;
    ctx.font = `750 42px ${SHEET.font}`;
    ctx.fillText('Nex-Frame', SHEET.margin + 76, y + 3);
    ctx.fillStyle = SHEET.muted;
    ctx.font = `400 22px ${SHEET.font}`;
    ctx.fillText('Feedback visual para vídeos com IA', SHEET.margin + 76, y + 50);

    ctx.textAlign = 'right';
    ctx.font = `400 22px ${SHEET.font}`;
    ctx.fillText(fmtDate(meta.exportedAt), SHEET.width - SHEET.margin, y + 10);
    ctx.textAlign = 'left';

    y += 116;
    ctx.fillStyle = SHEET.ink;
    ctx.font = `750 62px ${SHEET.font}`;
    ctx.fillText('Feedback para IA', SHEET.margin, y);
    y += 86;

    ctx.font = `600 32px ${SHEET.font}`;
    let videoName = meta.video.name || 'vídeo';
    const maxNameWidth = SHEET.width - SHEET.margin * 2;
    if (ctx.measureText(videoName).width > maxNameWidth) {
      while (videoName.length > 4 && ctx.measureText(`${videoName}…`).width > maxNameWidth) {
        videoName = videoName.slice(0, -2);
      }
      videoName = `${videoName}…`;
    }
    ctx.fillStyle = SHEET.ink;
    ctx.fillText(videoName, SHEET.margin, y);
    y += 44;

    ctx.fillStyle = SHEET.muted;
    ctx.font = `400 24px ${SHEET.font}`;
    ctx.fillText(
      `${meta.duration} · ${points.length} ponto(s) · ${meta.width || '?'}×${meta.height || '?'}`,
      SHEET.margin,
      y,
    );
    y += 44;

    ctx.strokeStyle = SHEET.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SHEET.margin, y);
    ctx.lineTo(SHEET.width - SHEET.margin, y);
    ctx.stroke();

    /* cartões */
    y = SHEET.margin + headerH;
    cards.forEach((card) => {
      const cardX = SHEET.margin;
      const cardY = y;
      const cardW = SHEET.width - SHEET.margin * 2;

      ctx.save();
      ctx.shadowColor = 'rgba(40,30,20,.07)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#fff';
      roundedRectPath(ctx, cardX, cardY, cardW, card.cardH, 24);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = SHEET.line;
      ctx.lineWidth = 2;
      roundedRectPath(ctx, cardX, cardY, cardW, card.cardH, 24);
      ctx.stroke();

      const contentX = card.contentX;      const contentY = cardY + SHEET.cardPad;
      const textX = contentX + card.frameW + SHEET.gap;

      drawSheetFrame(ctx, card.frame, contentX, contentY, card.frameW, card.frameH);

      if (card.rangeFrames.length) {
        const gap = 8;
        const stripTop = contentY + card.frameH + 10;
        const boxH = 120;
        const boxW = Math.floor((card.frameW - gap * (card.rangeFrames.length - 1)) / card.rangeFrames.length);
        card.rangeFrames.forEach((item, index) => {
          const x = contentX + index * (boxW + gap);
          drawReferenceBox(ctx, item.image, x, stripTop, boxW, boxH, ['A', 'M', 'B'][index] || String(index + 1));
          ctx.fillStyle = SHEET.muted;
          ctx.font = `400 18px ${SHEET.font}`;
          ctx.fillText(fmt(item.t), x, stripTop + boxH + 4);
        });
      }

      /* cabeçalho do cartão */
      ctx.font = `700 24px ${SHEET.font}`;
      const numberText = card.kind === 'range' ? `TRECHO ${card.number}` : `PONTO ${card.number}`;
      const numberW = ctx.measureText(numberText).width + 30;
      ctx.fillStyle = SHEET.accentSoft;
      roundedRectPath(ctx, textX, contentY, numberW, 42, 21);
      ctx.fill();
      ctx.fillStyle = SHEET.accentInk;
      ctx.fillText(numberText, textX + 15, contentY + 9);

      ctx.fillStyle = SHEET.ink;
      ctx.font = `750 40px ${SHEET.font}`;
      ctx.fillText(card.timecode, textX + numberW + 18, contentY - 3);

      const intent = card.intent === 'keep' ? 'MANTER' : 'AJUSTAR';
      ctx.font = `700 20px ${SHEET.font}`;
      const intentW = ctx.measureText(intent).width + 26;
      const intentX = textX + card.textW - intentW;
      ctx.fillStyle = card.intent === 'keep' ? SHEET.greenSoft : SHEET.accentSoft;
      roundedRectPath(ctx, intentX, contentY + 2, intentW, 38, 19);
      ctx.fill();
      ctx.fillStyle = card.intent === 'keep' ? SHEET.green : SHEET.accentInk;
      ctx.fillText(intent, intentX + 13, contentY + 12);

      ctx.strokeStyle = SHEET.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(textX, contentY + 62);
      ctx.lineTo(textX + card.textW, contentY + 62);
      ctx.stroke();

      /* trecho */
      let by = contentY + 92;
      if (card.kind === 'range') {
        ctx.fillStyle = SHEET.accentInk;
        ctx.font = `700 24px ${SHEET.font}`;
        ctx.fillText(
          `TRECHO ${fmt(card.start)} → ${fmt(card.end)} · ${Number(card.duration).toFixed(1)} s · frame em ${fmt(card.frameTime)} (${Number(card.frameTime).toFixed(1)} s)`,
          textX,
          by,
        );
        by += card.rangeLabelH;
      }

      /* texto */
      if (card.note) {
        ctx.fillStyle = SHEET.ink;
        ctx.font = `400 32px ${SHEET.font}`;
      } else {
        ctx.fillStyle = SHEET.muted;
        ctx.font = `italic 400 32px ${SHEET.font}`;
      }
      card.lines.forEach((line) => {
        ctx.fillText(line, textX, by);
        by += 46;
      });

      /* referências */
      if (card.refs.length) {
        by += 8;
        ctx.fillStyle = SHEET.muted;
        ctx.font = `700 20px ${SHEET.font}`;
        ctx.fillText('REFERÊNCIA', textX, by);
        by += 30;
        card.refs.forEach((image, index) => {
          const column = index % card.perRow;
          const row = Math.floor(index / card.perRow);
          drawReferenceBox(
            ctx,
            image,
            textX + column * (card.refBoxW + card.refGap),
            by + row * (card.refBoxH + card.refGap),
            card.refBoxW,
            card.refBoxH,
            index + 1,
          );
        });
      }

      y += card.cardH + 26;
    });

    /* rodapé */
    const footerX = SHEET.margin;
    const footerW = SHEET.width - SHEET.margin * 2;
    ctx.fillStyle = '#FFF9F4';
    roundedRectPath(ctx, footerX, footerY, footerW, footerBoxH, 20);
    ctx.fill();
    ctx.strokeStyle = '#FFE2D4';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, footerX, footerY, footerW, footerBoxH, 20);
    ctx.stroke();
    ctx.fillStyle = SHEET.accent;
    roundedRectPath(ctx, footerX, footerY + 24, 6, footerBoxH - 48, 3);
    ctx.fill();

    ctx.fillStyle = SHEET.ink;
    ctx.font = `700 22px ${SHEET.font}`;
    ctx.fillText('COMO USAR ESTA IMAGEM', footerX + 32, footerY + 28);

    ctx.fillStyle = '#5D5348';
    ctx.font = `400 26px ${SHEET.font}`;
    let footerLineY = footerY + 68;
    footerLines.forEach((line) => {
      if (line) ctx.fillText(line, footerX + 32, footerLineY);
      footerLineY += 36;
    });

    ctx.fillStyle = SHEET.muted;
    ctx.font = `400 20px ${SHEET.font}`;
    ctx.fillText(`Gerado pelo Nex-Frame · ${fmtDate(meta.exportedAt)}`, footerX, footerY + footerBoxH + 16);

    if (promptText) {
      const promptY = footerY + footerBoxH + 52;
      const promptW = SHEET.width - SHEET.margin * 2;
      ctx.fillStyle = '#F6F3EE';
      roundedRectPath(ctx, footerX, promptY, promptW, promptBoxH, 20);
      ctx.fill();
      ctx.strokeStyle = SHEET.line;
      ctx.lineWidth = 2;
      roundedRectPath(ctx, footerX, promptY, promptW, promptBoxH, 20);
      ctx.stroke();
      ctx.fillStyle = SHEET.accent;
      roundedRectPath(ctx, footerX, promptY + 24, 6, promptBoxH - 48, 3);
      ctx.fill();

      ctx.fillStyle = SHEET.ink;
      ctx.font = `700 22px ${SHEET.font}`;
      ctx.fillText('PROMPT PARA IA (IMPRESSO NESTA IMAGEM)', footerX + 32, promptY + 28);

      ctx.fillStyle = '#5D5348';
      ctx.font = `400 24px ${SHEET.font}`;
      let promptLineY = promptY + 68;
      promptLines.forEach((line) => {
        if (line) ctx.fillText(line, footerX + 32, promptLineY);
        promptLineY += 32;
      });
    }

    return canvas;
  }

  function buildSheetPrompt(points, meta) {
    const lines = [];
    lines.push('PROMPT PARA IA DE VÍDEO — NEX-FRAME', '');
    lines.push(`Corrija o vídeo "${meta.video.name}" (duração ${meta.duration}) usando a imagem de feedback anexada.`);
    if (meta.imageName) lines.push(`Arquivo desta imagem: "${meta.imageName}".`);
    if (meta.video && meta.video.sha256) lines.push(`SHA-256 do vídeo: ${meta.video.sha256}.`);
    lines.push('');
    lines.push(
      'A imagem é uma folha única: cada ponto traz o timecode (ou o trecho A–B), o frame do vídeo com as marcações feitas à mão e, quando houver, a imagem de referência do resultado desejado. Os quadros do início/meio/fim de um trecho aparecem abaixo do frame. Os áudios de referência (background) e o vídeo de referência A–B ficam no pacote exportado, em `referencias/`.',
    );
    lines.push('');
    lines.push('Regras:');
    lines.push('1. Altere somente os trechos indicados. Preserve enquadramento, movimento de câmera, luz, cor, áudio e duração de todo o resto.');
    lines.push('2. Use o timecode de cada ponto e as marcações no frame para localizar exatamente o ajuste.');
    lines.push('3. Quando houver referência, trate-a como alvo visual do resultado.');
    lines.push('4. Mantenha a continuidade: o resultado deve parecer o mesmo vídeo, não uma nova geração.');
    lines.push('5. Entregue o vídeo completo, no mesmo formato e na mesma duração, sem as marcações desenhadas.');
    lines.push('6. A imagem desta folha está anexada. Não procure arquivos no disco nem tente adivinhar o vídeo pelo nome; use a imagem e o vídeo fornecidos.');
    lines.push('7. Quando houver vídeo de referência A–B em `referencias/videos/`, copie apenas os efeitos (movimento de câmera, corte, transição, ritmo, cor, textura) do trecho; nunca o conteúdo.');
    lines.push('8. Quando o ponto for um TRECHO A–B, altere o intervalo inteiro e mantenha a continuidade nas bordas.');
    lines.push('9. Quando houver áudio de referência em `referencias/audios/`, use-o como referência de trilha/background do ponto (clima, energia, textura), sem descaracterizar a voz original.');
    lines.push('');
    lines.push('Pontos:');
    points.forEach((point) => {
      const label = point.intent === 'keep' ? 'Manter' : 'Ajustar';
      const text = point.text ? point.text.replace(/\n+/g, ' ') : '(sem texto — siga as marcações no frame)';
      const head = point.kind === 'range'
        ? `TRECHO ${fmt(point.start)} → ${fmt(point.end)} (${Number(point.duration).toFixed(1)} s, frame em ${fmt(point.frameTime)} — ${Number(point.frameTime).toFixed(1)} s)`
        : point.timecode;
      lines.push(`${point.number}. ${head} — ${label}: ${text}`);
      if (point.referenceVideo) {
        const ref = point.referenceVideo;
        lines.push(
          `   Vídeo de referência A–B: ${fmt(ref.start)} a ${fmt(ref.end)}` +
            (ref.note ? ` — copiar os efeitos: ${ref.note}` : ' — copiar apenas os efeitos do trecho.'),
        );
      }
      (point.audioRefs || []).forEach((ref, audioIndex) => {
        lines.push(
          `   Áudio de referência (background) ${audioIndex + 1}: ${ref.name}${ref.note ? ` — ${ref.note}` : ' — referência de trilha/ambiência.'}`,
        );
      });
    });
    if (Array.isArray(meta.audio) && meta.audio.length) {
      lines.push('', 'Trilha:');
      meta.audio.forEach((range) => {
        const volume = Math.round((Number(range.volume) || 0) * 100);
        const fades = [];
        if (Number(range.fadeIn) > 0) fades.push(`fade in ${range.fadeIn}s`);
        if (Number(range.fadeOut) > 0) fades.push(`fade out ${range.fadeOut}s`);
        lines.push(
          `- ${fmt(range.start)} a ${fmt(range.end)} — ${range.name} (volume ${volume}%${fades.length ? ', ' + fades.join(', ') : ''})`,
        );
      });
      lines.push('Aplique a trilha apenas nesses intervalos, misturada ao áudio original.');
    }
    lines.push('');
    lines.push('A imagem desta folha é a fonte. O vídeo original é o arquivo fornecido; se houver um SHA-256 acima, confira antes de entregar.');
    return lines.join('\n');
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const output = new Uint8Array(total);
    let offset = 0;
    parts.forEach((part) => {
      output.set(part, offset);
      offset += part.length;
    });
    return output;
  }

  function pngChunk(type, data) {
    const typeBytes = new TextEncoder().encode(type);
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, data.length);
    const crcBytes = new Uint8Array(4);
    new DataView(crcBytes.buffer).setUint32(0, crc32(concatBytes([typeBytes, data])));
    return concatBytes([length, typeBytes, data, crcBytes]);
  }

  function buildItxt(keyword, text) {
    const encoderLocal = new TextEncoder();
    const key = new Uint8Array(keyword.split('').map((char) => char.charCodeAt(0)));
    return concatBytes([
      key,
      new Uint8Array([0]),
      new Uint8Array([0, 0]),
      new Uint8Array([0, 0]),
      encoderLocal.encode(text),
    ]);
  }

  function addPngTextChunks(dataUrl, entries) {
    const bytes = dataUrlToBytes(dataUrl);
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    for (let i = 0; i < signature.length; i += 1) {
      if (bytes[i] !== signature[i]) return dataUrl;
    }

    const output = [bytes.subarray(0, 8)];
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
      const length = view.getUint32(0);
      const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
      const total = 12 + length;
      if (offset + total > bytes.length) break;
      if (type === 'IEND') {
        Object.entries(entries).forEach(([key, value]) => {
          output.push(pngChunk('iTXt', buildItxt(key, String(value))));
        });
      }
      output.push(bytes.subarray(offset, offset + total));
      offset += total;
      if (type === 'IEND') break;
    }

    return `data:image/png;base64,${bytesToBase64(concatBytes(output))}`;
  }

  function dataUrlToBlob(dataUrl) {
    return new Blob([dataUrlToBytes(dataUrl)], { type: 'image/png' });
  }

  async function exportForAI() {
    if (!state.feedbacks.length) {
      toast('Salve pelo menos um feedback antes de exportar.', { kind: 'warn', icon: 'i-export' });
      return;
    }
    if (state.draft && draftHasContent()) {
      const ok = await confirmDialog({
        title: 'Exportar imagem',
        message: 'Há um feedback aberto que ainda não foi salvo. Ele não entrará na imagem.',
        confirm: 'Exportar assim',
      });
      if (!ok) return;
    }
    if (state.feedbacks.some((feedback) => !String(feedback.text || '').trim())) {
      const ok = await confirmDialog({
        title: 'Ponto sem descrição',
        message: 'Um ou mais pontos não têm texto; a IA vai depender só das marcações no frame. Exportar assim?',
        confirm: 'Exportar assim',
      });
      if (!ok) return;
    }

    els.exportBtn.disabled = true;
    toast('Montando a imagem do feedback…', { icon: 'i-image', duration: 9000 });
    try {
      const imageName = `${slug(String((state.file && state.file.name) || 'video').replace(/\.[^.]+$/, ''))}-feedback-${stampNow()}.png`;
      const meta = {
        video: { ...(state.file || { name: 'vídeo' }), sha256: state.videoHash || '' },
        duration: fmt(state.duration),
        width: state.width,
        height: state.height,
        exportedAt: new Date().toISOString(),
        imageName,
        audio: state.audioRanges.map((range) => ({
          name: range.name,
          start: range.start,
          end: range.end,
          volume: range.volume,
          fadeIn: range.fadeIn,
          fadeOut: range.fadeOut,
        })),
      };
      const points = state.feedbacks
        .slice()
        .sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0))
        .map((feedback, index) => {
          const range = pointRange(feedback);
          return {
            number: index + 1,
            kind: range ? 'range' : 'frame',
            time: feedback.time,
            timecode: range ? `${fmt(range.start)} → ${fmt(range.end)}` : fmt(feedback.time),
            start: range ? range.start : null,
            end: range ? range.end : null,
            duration: range ? range.duration : null,
            frameTime: Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0,
            intent: feedback.sentiment === 'keep' ? 'keep' : 'adjust',
            text: feedback.text || '',
            annotated: feedback.annotated || feedback.frame,
            rangeFrames: feedback.rangeFrames || [],
            refs: feedback.refs || [],
            audioRefs: feedback.audioRefs || [],
            referenceVideo: feedback.referenceVideo || null,
          };
        });

      const prompt = buildSheetPrompt(points, meta);
      meta.prompt = prompt;
      const canvas = await renderFeedbackSheet(points, meta);
      const raw = canvas.toDataURL('image/png');
      const dataUrl = addPngTextChunks(raw, {
        Title: `Feedback — ${meta.video.name}`,
        Description: `Nex-Frame: ${points.length} ponto(s) de ajuste no vídeo ${meta.video.name}.`,
        Prompt: prompt,
        Video: meta.video.name,
        Created: meta.exportedAt,
      });

      const name = imageName;
      let file = null;
      let dir = null;
      try {
        const response = await fetch('/api/export-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, base64: dataUrl.split(',')[1] }),
        });
        if (!response.ok) throw new Error(await response.text());
        const result = await response.json();
        file = result.file || null;
        dir = result.dir || null;
      } catch (error) {
        console.warn('Sem arquivo local:', error);
      }

      const blobUrl = file ? null : URL.createObjectURL(dataUrlToBlob(dataUrl));
      state.lastExport = { name, file, dir, dataUrl, blobUrl, prompt, points, meta };
      state.lastPackageDir = null;
      els.openPackageFolderBtn.hidden = true;
      els.openBoardBtn.hidden = true;
      showExportModal();
      toast(file ? 'Imagem salva na pasta exports.' : 'Imagem pronta: baixe o PNG.', { icon: 'i-image' });
    } catch (error) {
      console.error(error);
      toast(`Não consegui montar a imagem: ${error.message}`, { kind: 'error' });
    } finally {
      els.exportBtn.disabled = state.feedbacks.length === 0;
    }
  }

  function downloadUrl(dir) {
    return `/api/download?dir=${encodeURIComponent(dir)}`;
  }

  function triggerDownload(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* tenta o fallback abaixo */
    }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }

  function isLocalHost() {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  }

  function showExportModal() {
    const data = state.lastExport;
    if (!data) return;
    const href = data.file ? `/api/file?path=${encodeURIComponent(data.file)}` : data.blobUrl;
    const hasFile = Boolean(data.file);

    els.exportTitle.textContent = hasFile ? 'Imagem pronta para a IA' : 'Imagem pronta para baixar';
    els.exportSummary.textContent = `${data.points.length} ponto(s) em uma única imagem. O prompt está impresso no rodapé da imagem e nos metadados. Anexe o vídeo e esta imagem na IA.`;
    els.exportPreview.src = data.dataUrl;
    els.exportPreviewWrap.hidden = false;
    els.exportPath.hidden = !hasFile;
    if (hasFile) els.exportPathText.textContent = data.file;
    if (href) {
      els.downloadImageLink.href = href;
      els.downloadImageLink.setAttribute('download', data.name);
    }
    els.downloadHint.hidden = !href;
    if (href) {
      els.downloadFallback.href = href;
      els.downloadFallback.setAttribute('download', data.name);
    }
    els.openFolderBtn.hidden = !hasFile || !isLocalHost();
    els.openBoardBtn.hidden = !state.lastPackageDir || !isLocalHost();
    els.openPackageFolderBtn.hidden = !state.lastPackageDir || !isLocalHost();
    els.copyPathBtn.disabled = !hasFile;
    els.copyPromptBtn.disabled = !data.prompt;
    els.copyPromptPathBtn.disabled = !data.prompt;
    els.exportModal.hidden = false;
    els.closeModalBtn.focus();
  }

  async function openExportFolder() {
    const data = state.lastExport;
    if (!data || (!data.file && !data.dir)) return;
    try {
      const response = await fetch('/api/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.file ? { file: data.file } : { dir: data.dir }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
      toast('Pasta aberta no Explorador.', { icon: 'i-folder' });
    } catch (error) {
      console.warn(error);
      toast('Não consegui abrir a pasta. Use o botão de copiar ao lado do caminho.', {
        kind: 'warn',
        icon: 'i-info',
        duration: 7000,
      });
    }
  }

  async function openPackageFolder() {
    if (!state.lastPackageDir) return;
    try {
      const response = await fetch('/api/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir: state.lastPackageDir }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
      toast('Pasta do projeto aberta no Explorador.', { icon: 'i-folder' });
    } catch (error) {
      console.warn(error);
      toast('Não consegui abrir a pasta do projeto.', { kind: 'warn', icon: 'i-info', duration: 7000 });
    }
  }

  function openBoard() {
    if (!state.lastPackageDir) return;
    const file = `${state.lastPackageDir}\\QUADRO.html`;
    window.open(`/api/board?path=${encodeURIComponent(file)}`, '_blank', 'noopener');
  }

  async function downloadFullPackage() {
    if (!state.feedbacks.length) {
      toast('Salve pelo menos um feedback antes de baixar o pacote.', { kind: 'warn' });
      return;
    }
    const button = els.downloadPackageBtn;
    button.disabled = true;
    toast('Reunindo referências, briefing e prompt…', { icon: 'i-export', duration: 8000 });
    try {
      try {
        state.packageProjectRef = await collectProjectReference();
      } catch {
        state.packageProjectRef = null;
      }
      const data = buildExportPayload();
      let dir = null;
      try {
        const response = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            folderName: data.folderName,
            files: data.entries.map((entry) => ({ path: entry.name, base64: bytesToBase64(entry.bytes) })),
          }),
        });
        if (!response.ok) throw new Error(await response.text());
        const result = await response.json();
        dir = result.dir || null;
      } catch (error) {
        console.warn('Pacote sem pasta local:', error);
      }

      if (dir) {
        state.lastPackageDir = dir;
        els.openPackageFolderBtn.hidden = !isLocalHost();
        els.openBoardBtn.hidden = !isLocalHost();
        triggerDownload(downloadUrl(dir), `${data.folderName}.zip`);
      } else {
        state.lastPackageDir = null;
        els.openPackageFolderBtn.hidden = true;
        els.openBoardBtn.hidden = true;
        const url = URL.createObjectURL(makeZip(data.entries));
        triggerDownload(url, `${data.folderName}.zip`);
        setTimeout(() => URL.revokeObjectURL(url), 6000);
      }
      toast('Pacote do projeto pronto: referências, briefing e prompt.', { icon: 'i-download', duration: 8000 });
    } catch (error) {
      console.error(error);
      toast(`Não consegui gerar o pacote: ${error.message}`, { kind: 'error' });
    } finally {
      button.disabled = false;
      state.packageProjectRef = null;
    }
  }

  /* ---------------------------------------------------------
     Eventos
     --------------------------------------------------------- */

  async function loadDevices() {
    try {
      const response = await fetch('/api/ping');
      if (!response.ok) return;
      const data = await response.json();
      state.lan = Array.isArray(data.lan) ? data.lan : [];
      if (state.lan.length && window.innerWidth > 900) els.deviceBtn.hidden = false;
    } catch {
      /* servidor offline: o app continua funcionando no arquivo local */
    }
  }

  function showDeviceModal() {
    els.deviceList.innerHTML = '';
    if (!state.lan.length) {
      const empty = document.createElement('p');
      empty.className = 'device-empty';
      empty.textContent = 'Nenhum endereço de rede encontrado. Verifique se o PC está conectado ao Wi-Fi ou ao cabo.';
      els.deviceList.append(empty);
    } else {
      state.lan.forEach((entry) => {
        const row = document.createElement('div');
        row.className = 'device-row';
        const code = document.createElement('code');
        code.textContent = entry.url;
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'icon-btn copy-path';
        copy.title = 'Copiar endereço';
        copy.setAttribute('aria-label', 'Copiar endereço');
        copy.innerHTML = '<svg class="icon"><use href="#i-copy"/></svg>';
        copy.addEventListener('click', async () => {
          const ok = await copyText(entry.url);
          toast(ok ? 'Endereço copiado.' : 'Não consegui copiar.', {
            kind: ok ? '' : 'warn',
            icon: ok ? 'i-copy' : 'i-info',
          });
        });
        row.append(code, copy);
        els.deviceList.append(row);
      });
    }
    els.deviceModal.hidden = false;
    els.closeDeviceBtn.focus();
  }

  /* ---------------------------------------------------------
     Trilha (som)
     --------------------------------------------------------- */

  function readFileDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Falha ao ler o arquivo'));
      reader.readAsDataURL(file);
    });
  }

  function activeAudioRange(time) {
    return state.audioRanges.find((range) => time >= range.start && time < range.end) || null;
  }

  function audioGain(range, time) {
    const position = Math.max(0, time - range.start);
    const remaining = Math.max(0, range.end - time);
    let gain = 1;
    if (range.fadeIn > 0) gain = Math.min(gain, position / range.fadeIn);
    if (range.fadeOut > 0) gain = Math.min(gain, remaining / range.fadeOut);
    return clamp(gain, 0, 1);
  }

  function syncAudio(force = false) {
    const audio = els.musicAudio;
    if (!audio) return;
    const range = activeAudioRange(els.video.currentTime || 0);
    if (!range) {
      if (!audio.paused) audio.pause();
      return;
    }

    if (audio.dataset.rangeId !== range.id) {
      audio.dataset.rangeId = range.id;
      audio.src = range.data;
      audio.load();
      try {
        audio.currentTime = Math.max(0, (els.video.currentTime || 0) - range.start);
      } catch {
        /* o próximo timeupdate sincroniza */
      }
    } else {
      const offset = Math.max(0, (els.video.currentTime || 0) - range.start);
      if (force || Math.abs(audio.currentTime - offset) > 0.45) {
        try {
          audio.currentTime = offset;
        } catch {
          /* ignora */
        }
      }
    }

    audio.volume = clamp((Number(range.volume) || 0) * audioGain(range, els.video.currentTime || 0), 0, 1);
    audio.muted = els.video.muted;
    if (els.video.paused) {
      if (!audio.paused) audio.pause();
    } else if (audio.paused) {
      const attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(() => {});
    }
  }

  function renderAudioBands() {
    if (!els.audioBands) return;
    els.audioBands.innerHTML = '';
    const duration = state.duration || 0;
    if (!duration) return;
    state.audioRanges.forEach((range) => {
      const band = document.createElement('div');
      band.className = 'audio-band';
      band.style.left = `${clamp((range.start / duration) * 100, 0, 100)}%`;
      band.style.width = `${clamp(((range.end - range.start) / duration) * 100, 0, 100)}%`;
      band.title = `${range.name} · ${fmt(range.start)}–${fmt(range.end)}`;
      els.audioBands.append(band);
    });
  }

  function renderAudioRangesList() {
    if (!els.audioRangesList) return;
    els.audioRangesList.innerHTML = '';
    if (!state.audioRanges.length) {
      const empty = document.createElement('p');
      empty.className = 'audio-hint';
      empty.textContent = 'Nenhum trecho marcado ainda.';
      els.audioRangesList.append(empty);
      return;
    }
    state.audioRanges.forEach((range) => {
      const row = document.createElement('div');
      row.className = 'audio-range';
      const time = document.createElement('b');
      time.textContent = `${fmt(range.start)}–${fmt(range.end)}`;
      const name = document.createElement('span');
      name.textContent = range.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.title = 'Remover trecho';
      remove.setAttribute('aria-label', 'Remover trecho');
      remove.innerHTML = '<svg class="icon"><use href="#i-x"/></svg>';
      remove.addEventListener('click', () => removeAudioRange(range.id));
      row.append(time, name, remove);
      els.audioRangesList.append(row);
    });
  }

  function updateAudioDraftLabels() {
    els.audioStartLabel.textContent = fmt(state.audioDraft.start);
    els.audioEndLabel.textContent = fmt(state.audioDraft.end);
  }

  function openAudioModal() {
    if (!state.file) {
      toast('Abra um vídeo para marcar a trilha.', { kind: 'warn', icon: 'i-music' });
      return;
    }
    const start = clamp(els.video.currentTime || 0, 0, state.duration || 0);
    state.audioDraft.start = start;
    state.audioDraft.end = clamp(start + 8, 0, state.duration || start + 8);
    updateAudioDraftLabels();
    els.musicName.textContent = state.audioTrack ? state.audioTrack.name : 'nenhuma faixa';
    renderAudioRangesList();
    els.audioHint.textContent = state.audioRanges.length
      ? `${state.audioRanges.length} trecho(s) marcado(s). A música toca no player e entra no Brief.`
      : 'Escolha uma música, marque o início e o fim, e adicione o trecho.';
    els.audioModal.hidden = false;
    els.closeAudioBtn.focus();
  }

  function markAudioStart() {
    state.audioDraft.start = clamp(els.video.currentTime || 0, 0, state.duration || 0);
    if (state.audioDraft.end <= state.audioDraft.start) {
      state.audioDraft.end = clamp(state.audioDraft.start + 8, 0, state.duration || state.audioDraft.start + 8);
    }
    updateAudioDraftLabels();
  }

  function markAudioEnd() {
    state.audioDraft.end = clamp(els.video.currentTime || 0, 0, state.duration || 0);
    if (state.audioDraft.end <= state.audioDraft.start) {
      toast('Marque o fim depois do início.', { kind: 'warn', icon: 'i-info' });
    }
    updateAudioDraftLabels();
  }

  async function chooseMusic(file) {
    if (!file) return;
    if (!(file.type || '').startsWith('audio/')) {
      toast('Escolha um arquivo de áudio (MP3, WAV, M4A…).', { kind: 'warn', icon: 'i-music' });
      return;
    }
    try {
      const data = await readFileDataUrl(file);
      state.audioTrack = { name: file.name, type: file.type || 'audio/mpeg', data };
      els.musicName.textContent = file.name;
      toast(`Música "${file.name}" carregada.`, { icon: 'i-music' });
    } catch (error) {
      toast(`Não consegui ler a música: ${error.message}`, { kind: 'error', icon: 'i-x' });
    }
  }

  function addAudioRange() {
    if (!state.audioTrack) {
      toast('Escolha uma música primeiro.', { kind: 'warn', icon: 'i-music' });
      return;
    }
    if (!state.duration) {
      toast('Espere o vídeo carregar para marcar o tempo.', { kind: 'warn', icon: 'i-film' });
      return;
    }
    const start = clamp(Number(state.audioDraft.start) || 0, 0, state.duration);
    const end = clamp(Number(state.audioDraft.end) || 0, 0, state.duration);
    if (end - start < 1) {
      toast('O trecho precisa ter pelo menos 1 segundo. Marque o início e o fim.', { kind: 'warn', icon: 'i-info' });
      return;
    }
    const range = {
      id: uid(),
      name: state.audioTrack.name,
      type: state.audioTrack.type,
      data: state.audioTrack.data,
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      volume: clamp(Number(els.audioVolume.value) / 100, 0, 1),
      fadeIn: Math.max(0, Number(els.audioFadeIn.value) || 0),
      fadeOut: Math.max(0, Number(els.audioFadeOut.value) || 0),
    };
    state.audioRanges.push(range);
    state.audioRanges.sort((a, b) => a.start - b.start);
    renderAudioRangesList();
    renderAudioBands();
    syncAudio(true);
    persist();
    toast(`Trecho ${fmt(range.start)}–${fmt(range.end)} adicionado.`, { icon: 'i-music' });

    state.audioDraft.start = range.end;
    state.audioDraft.end = clamp(range.end + 8, 0, state.duration);
    updateAudioDraftLabels();
    els.audioHint.textContent = `${state.audioRanges.length} trecho(s) marcado(s). A música toca no player e entra no Brief.`;
  }

  function removeAudioRange(id) {
    state.audioRanges = state.audioRanges.filter((range) => range.id !== id);
    const audio = els.musicAudio;
    if (audio && audio.dataset.rangeId === id) {
      audio.pause();
      audio.removeAttribute('src');
      delete audio.dataset.rangeId;
    }
    renderAudioRangesList();
    renderAudioBands();
    syncAudio(true);
    persist();
    toast('Trecho de trilha removido.', { icon: 'i-trash' });
  }

  /* ---------------------------------------------------------
     Bridge (Brief + MCP)
     --------------------------------------------------------- */

  function projectIdForState() {
    if (!state.file) return '';
    const base = slug(String(state.file.name || 'video').replace(/\.[^.]+$/, ''));
    const seed = `${state.file.name}|${state.file.size}|${state.file.lastModified || 0}`;
    let hash = 2166136261;
    for (let index = 0; index < seed.length; index += 1) {
      hash ^= seed.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return `${base}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
  }

  function buildPointPayload() {
    return state.feedbacks
      .slice()
      .sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0))
      .map((feedback) => {
        const range = pointRange(feedback);
        return {
          id: feedback.id,
          kind: range ? 'range' : 'frame',
          time: feedback.time,
          start: range ? range.start : null,
          end: range ? range.end : null,
          frameTime: Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0,
          intent: feedback.sentiment === 'keep' ? 'keep' : 'fix',
          note: feedback.text || '',
          annotated: feedback.annotated || feedback.frame || '',
          rangeFrames: feedback.rangeFrames || [],
          refs: feedback.refs || [],
          refInfo: feedback.refInfo || [],
          audioRefs: feedback.audioRefs || [],
          referenceVideo: feedback.referenceVideo || null,
          strokes: feedback.strokes || [],
          createdAt: feedback.createdAt ? new Date(feedback.createdAt).toISOString() : null,
        };
      });
  }

  function buildAudioPayload() {
    return state.audioRanges.map((range) => ({
      id: range.id,
      name: range.name,
      start: range.start,
      end: range.end,
      volume: range.volume,
      fadeIn: range.fadeIn,
      fadeOut: range.fadeOut,
      data: range.data,
    }));
  }

  function buildBridgePrompt() {
    const audio = state.audioRanges.map((range) => ({
      name: range.name,
      start: range.start,
      end: range.end,
      volume: range.volume,
      fadeIn: range.fadeIn,
      fadeOut: range.fadeOut,
    }));
    const meta = {
      video: state.file || { name: 'video' },
      duration: fmt(state.duration),
      width: state.width,
      height: state.height,
      audio,
    };
    const points = state.feedbacks
      .slice()
      .sort((a, b) => a.time - b.time || (a.createdAt || 0) - (b.createdAt || 0))
      .map((feedback, index) => {
        const range = pointRange(feedback);
        return {
          number: index + 1,
          kind: range ? 'range' : 'frame',
          time: feedback.time,
          timecode: range ? `${fmt(range.start)} → ${fmt(range.end)}` : fmt(feedback.time),
          start: range ? range.start : null,
          end: range ? range.end : null,
          duration: range ? range.duration : null,
          frameTime: Number(feedback.frameTime != null ? feedback.frameTime : feedback.time) || 0,
          intent: feedback.sentiment === 'keep' ? 'keep' : 'adjust',
          text: feedback.text || '',
          audioRefs: (feedback.audioRefs || []).map((ref) => ({ name: ref.name, duration: ref.duration, note: ref.note })),
          referenceVideo: feedback.referenceVideo || null,
        };
      });
    return buildSheetPrompt(points, meta);
  }

  function updateBridgeStatus() {
    if (!els.bridgeStatus) return;
    const projectId = state.published?.projectId || (state.file ? projectIdForState() : '');
    if (!state.file) {
      els.bridgeStatus.textContent = 'Abra um vídeo para montar o Brief.';
    } else if (!state.videoFile) {
      els.bridgeStatus.textContent = `Projeto ${projectId}. O navegador não guarda o arquivo do vídeo depois de recarregar; abra o vídeo de novo para publicar.`;
    } else if (state.published) {
      const hash = String(state.published.video?.sha256 || state.videoHash || '').slice(0, 12);
      els.bridgeStatus.textContent = `Brief publicado: ${state.published.projectId} · ${state.published.points?.length || 0} ponto(s) · ${state.published.audio?.length || 0} trecho(s) · vídeo ${hash || 'sem hash'} · ${fmtDate(state.published.updatedAt || new Date().toISOString())}`;
    } else {
      els.bridgeStatus.textContent = `Projeto ${projectId} · ${state.feedbacks.length} ponto(s) · ${state.audioRanges.length} trecho(s). Ainda não publicado.`;
    }
    const hasContent = state.feedbacks.length > 0 || state.audioRanges.length > 0;
    els.publishBtn.disabled = state.publishing || !state.videoFile || !hasContent;
    els.copyBriefPathBtn.disabled = state.publishing || !state.published?.dir;
    els.copyMcpBtn.disabled = state.publishing || !state.mcpInfo;
  }

  async function loadMcpInfo() {
    try {
      const response = await fetch('/api/mcp-info');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      state.mcpInfo = data;
      els.bridgeConfig.textContent = JSON.stringify(data.config, null, 2);
    } catch (error) {
      state.mcpInfo = null;
      els.bridgeConfig.textContent = 'Servidor local indisponível. Abra o app pelo endereço do PC para copiar a conexão.';
    }
    updateBridgeStatus();
  }

  async function openBridgeModal() {
    els.bridgeModal.hidden = false;
    updateBridgeStatus();
    if (!state.mcpInfo) await loadMcpInfo();
    if (state.file) {
      const projectId = state.published?.projectId || projectIdForState();
      try {
        const response = await fetch(`/api/brief?project=${encodeURIComponent(projectId)}`);
        if (response.ok) {
          const data = await response.json();
          state.published = { ...data.brief, dir: data.dir };
          state.videoHash = data.brief?.video?.sha256 || state.videoHash;
        }
      } catch {
        /* sem brief publicado ainda */
      }
    }
    updateBridgeStatus();
    els.closeBridgeBtn.focus();
  }

  function uploadFile(url, file, onProgress, extraHeaders = {}) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'arquivo'));
      Object.entries(extraHeaders || {}).forEach(([key, value]) => {
        xhr.setRequestHeader(key, String(value));
      });
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
      };
      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {
          /* resposta sem JSON */
        }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `HTTP ${xhr.status}`));
      };
      xhr.onerror = () => reject(new Error('Falha de rede ao enviar o arquivo.'));
      xhr.send(file);
    });
  }

  async function publishForAI() {
    if (state.publishing) return;
    if (!state.videoFile) {
      toast('Abra o vídeo de novo: o navegador não mantém o arquivo depois de recarregar.', { kind: 'warn', icon: 'i-info', duration: 7000 });
      return;
    }
    if (!state.feedbacks.length && !state.audioRanges.length) {
      toast('Salve pelo menos um feedback ou adicione um trecho de trilha.', { kind: 'warn', icon: 'i-info' });
      return;
    }

    const localProjectId = projectIdForState();
    state.publishing = true;
    updateBridgeStatus();
    els.bridgeProgress.hidden = false;
    els.bridgeProgress.textContent = 'Montando o Brief…';

    try {
      const payload = {
        projectId: localProjectId,
        video: {
          name: state.file.name,
          size: state.file.size,
          mime: state.file.type || 'video/mp4',
          duration: state.duration,
          width: state.width,
          height: state.height,
        },
        points: buildPointPayload(),
        audio: buildAudioPayload(),
        prompt: buildBridgePrompt(),
        references: [],
      };

      const response = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const publishResult = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(publishResult.error || `HTTP ${response.status}`);
      const projectId = publishResult.projectId || localProjectId;

      els.bridgeProgress.textContent = 'Enviando o vídeo…';
      const videoResult = await uploadFile(
        `/api/publish-video?project=${encodeURIComponent(projectId)}`,
        state.videoFile,
        (ratio) => {
          els.bridgeProgress.textContent = `Enviando o vídeo… ${Math.round(ratio * 100)}%`;
        },
      );
      state.videoHash = videoResult.sha256 || '';

      if (state.refVideoFile) {
        els.bridgeProgress.textContent = 'Enviando a referência em vídeo…';
        await uploadFile(
          `/api/publish-reference?project=${encodeURIComponent(projectId)}`,
          state.refVideoFile,
          (ratio) => {
            els.bridgeProgress.textContent = `Enviando a referência… ${Math.round(ratio * 100)}%`;
          },
        );
      }

      const briefResponse = await fetch(`/api/brief?project=${encodeURIComponent(projectId)}`);
      const briefData = await briefResponse.json().catch(() => ({}));
      state.published = briefData.brief
        ? { ...briefData.brief, dir: briefData.dir || publishResult.dir }
        : { ...publishResult.brief, dir: publishResult.dir };

      els.bridgeProgress.textContent = 'Brief publicado. A IA já pode ler.';
      toast('Brief publicado. Copie a conexão MCP e abra no Claude/Antigravity.', {
        icon: 'i-spark',
        duration: 8000,
      });
    } catch (error) {
      console.error(error);
      els.bridgeProgress.textContent = '';
      toast(`Não consegui publicar: ${error.message}`, { kind: 'error', icon: 'i-x', duration: 8000 });
    } finally {
      state.publishing = false;
      updateBridgeStatus();
    }
  }

  function chooseReferenceVideo(file) {
    if (!file) return;
    if (!(file.type || '').startsWith('video/')) {
      toast('Escolha um vídeo de referência (MP4, MOV, WebM…).', { kind: 'warn', icon: 'i-film' });
      return;
    }
    state.refVideoFile = file;
    els.refVideoName.textContent = file.name;
    toast('Referência em vídeo anexada. Ela sobe junto com o Brief.', { icon: 'i-film' });
  }

  function wireEvents() {
    els.openVideoBtn.addEventListener('click', () => els.videoInput.click());
    els.openVideoBtn2.addEventListener('click', () => els.videoInput.click());
    els.videoInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) openVideo(file);
    });

    els.exportBtn.addEventListener('click', exportForAI);

    els.bridgeBtn.addEventListener('click', openBridgeModal);
    els.closeBridgeBtn.addEventListener('click', () => {
      els.bridgeModal.hidden = true;
    });
    els.bridgeModal.addEventListener('mousedown', (event) => {
      if (event.target === els.bridgeModal) els.bridgeModal.hidden = true;
    });
    els.publishBtn.addEventListener('click', publishForAI);
    els.copyMcpBtn.addEventListener('click', async () => {
      if (!state.mcpInfo) return;
      const text = JSON.stringify(state.mcpInfo.config, null, 2);
      const ok = await copyText(text);
      toast(ok ? 'Conexão MCP copiada. Cole nas configurações do Claude/Antigravity.' : 'Não consegui copiar.', {
        kind: ok ? '' : 'warn',
        icon: ok ? 'i-copy' : 'i-info',
      });
    });
    els.copyBriefPathBtn.addEventListener('click', async () => {
      const dir = state.published && state.published.dir;
      if (!dir) return;
      const ok = await copyText(`${dir}\\brief.json`);
      toast(ok ? 'Caminho do Brief copiado.' : 'Não consegui copiar o caminho.', {
        kind: ok ? '' : 'warn',
        icon: ok ? 'i-copy' : 'i-info',
      });
    });
    els.refVideoBtn.addEventListener('click', () => els.refVideoInput.click());
    els.refVideoInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      chooseReferenceVideo(file);
    });

    els.audioBtn.addEventListener('click', openAudioModal);
    els.closeAudioBtn.addEventListener('click', () => {
      els.audioModal.hidden = true;
    });
    els.audioModal.addEventListener('mousedown', (event) => {
      if (event.target === els.audioModal) els.audioModal.hidden = true;
    });
    els.musicPickBtn.addEventListener('click', () => els.musicInput.click());
    els.musicInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      chooseMusic(file);
    });
    els.markStartBtn.addEventListener('click', markAudioStart);
    els.markEndBtn.addEventListener('click', markAudioEnd);
    els.addAudioBtn.addEventListener('click', addAudioRange);

    els.playBtn.addEventListener('click', togglePlay);
    els.video.addEventListener('click', togglePlay);
    els.video.addEventListener('play', updatePlayIcon);
    els.video.addEventListener('pause', updatePlayIcon);
    els.video.addEventListener('loadedmetadata', onMetadata);
    els.video.addEventListener('timeupdate', () => {
      if (!state.scrubbing) syncSeek();
    });
    els.video.addEventListener('timeupdate', () => {
      if (state.previewEnd == null) return;
      if ((els.video.currentTime || 0) >= state.previewEnd - 0.02) {
        els.video.pause();
        els.video.currentTime = state.previewEnd;
        state.previewEnd = null;
        syncSeek();
      }
    });
    els.video.addEventListener('timeupdate', () => tickRange());
    els.video.addEventListener('ended', () => {
      if (state.captureMode !== 'range' || !state.rangeArmed) return;
      const start = state.rangeDraft.start;
      if (start != null && state.duration - start >= 0.5) closeRangeAt(state.duration);
      else toast('O vídeo terminou antes de 0,5 s de trecho. Marque o A mais para trás.', { kind: 'warn', icon: 'i-range' });
    });
    els.video.addEventListener('seeked', syncSeek);
    els.video.addEventListener('timeupdate', () => syncAudio());
    els.video.addEventListener('play', () => syncAudio(true));
    els.video.addEventListener('pause', () => syncAudio());
    els.video.addEventListener('seeked', () => syncAudio(true));
    els.video.addEventListener('volumechange', () => syncAudio(true));
    els.video.addEventListener('error', () => {
      if (!state.file) return;
      toast('Não consegui abrir este vídeo. Tente MP4 (H.264) ou WebM.', { kind: 'error', icon: 'i-film', duration: 7000 });
      els.player.classList.remove('has-video');
      els.playerFile.hidden = true;
      els.captureBtn.disabled = true;
    });

    els.seek.addEventListener('pointerdown', () => {
      state.scrubbing = true;
    });
    window.addEventListener('pointerup', () => {
      state.scrubbing = false;
    });
    els.seek.addEventListener('input', () => {
      const duration = state.duration || 0;
      if (!duration) return;
      state.previewEnd = null;
      els.video.currentTime = clamp(parseFloat(els.seek.value), 0, duration);
      els.seek.style.setProperty('--pct', `${(els.video.currentTime / duration) * 100}%`);
      updateTimeLabel();
    });

    els.muteBtn.addEventListener('click', () => {
      els.video.muted = !els.video.muted;
      updateMuteIcon();
      syncAudio(true);
    });

    els.fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else els.player.requestFullscreen().catch(() => toast('Tela cheia não disponível.', { kind: 'warn' }));
    });

    els.captureBtn.addEventListener('click', primaryCapture);

    $$('.capture-mode').forEach((button) => {
      button.addEventListener('click', () => chooseCaptureMode(button.dataset.mode));
    });
    els.rangeMarkA.addEventListener('click', () => markRangePoint('start'));
    els.rangeMarkB.addEventListener('click', () => markRangePoint('end'));
    els.rangeStart.addEventListener('change', readRangeInputs);
    els.rangeEnd.addEventListener('change', readRangeInputs);
    els.rangeClear.addEventListener('click', () => {
      if (!state.rangeArmed && state.rangeDraft.start == null) return;
      resetRangeSelection();
      toast('Seleção de trecho limpa.', { icon: 'i-range' });
    });
    els.draftRangeStart.addEventListener('change', applyDraftRangeInputs);
    els.draftRangeEnd.addEventListener('change', applyDraftRangeInputs);
    els.draftRangeMarkA.addEventListener('click', () => markDraftRangePoint('start'));
    els.draftRangeMarkB.addEventListener('click', () => markDraftRangePoint('end'));

    $$('.tool[data-tool]').forEach((button) => {
      button.addEventListener('click', () => setTool(button.dataset.tool));
    });
    $$('.swatch').forEach((button) => {
      button.addEventListener('click', () => setColor(button.dataset.color));
    });
    els.undoBtn.addEventListener('click', () => {
      if (!state.draft || !state.draft.strokes.length) return;
      state.draft.strokes.pop();
      redraw();
      updateToolState();
    });
    els.clearBtn.addEventListener('click', () => {
      if (!state.draft || !state.draft.strokes.length) return;
      state.draft.strokes = [];
      redraw();
      updateToolState();
    });

    $$('.seg-btn').forEach((button) => {
      button.addEventListener('click', () => setSentiment(button.dataset.sent));
    });

    els.frameCanvas.addEventListener('pointerdown', (event) => {
      if (!state.draft || !state.frameImg || !state.frameImg.complete || event.button !== 0) return;
      event.preventDefault();
      els.frameCanvas.setPointerCapture(event.pointerId);
      const point = canvasPoint(event);
      const stroke = {
        tool: state.tool,
        color: state.color,
        width: strokeWidth(),
        points: state.tool === 'pen' ? [point] : [point, { ...point }],
      };
      state.draft.strokes.push(stroke);
      state.drawing = stroke;
      redraw();
    });

    els.frameCanvas.addEventListener('pointermove', (event) => {
      if (!state.drawing) return;
      const point = canvasPoint(event);
      if (state.drawing.tool === 'pen') state.drawing.points.push(point);
      else state.drawing.points[1] = point;
      redraw();
    });

    const endDraw = (event) => {
      if (!state.drawing) return;
      state.drawing = null;
      updateToolState();
      try {
        els.frameCanvas.releasePointerCapture(event.pointerId);
      } catch {
        /* ignora */
      }
    };
    els.frameCanvas.addEventListener('pointerup', endDraw);
    els.frameCanvas.addEventListener('pointercancel', endDraw);

    els.noteText.addEventListener('input', autoGrowNote);
    els.micBtn.addEventListener('click', toggleMic);

    els.refBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      els.refInput.click();
    });
    els.refZone.addEventListener('click', (event) => {
      if (event.target.closest('#refBtn, .ref-thumb, .ref-del')) return;
      els.refInput.click();
    });
    els.refInput.addEventListener('change', (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = '';
      addRefFiles(files);
    });
    ['dragenter', 'dragover'].forEach((name) => {
      els.refZone.addEventListener(name, (event) => {
        event.preventDefault();
        event.stopPropagation();
        els.refZone.classList.add('is-drop');
      });
    });
    ['dragleave', 'drop'].forEach((name) => {
      els.refZone.addEventListener(name, (event) => {
        event.preventDefault();
        event.stopPropagation();
        els.refZone.classList.remove('is-drop');
      });
    });
    els.refZone.addEventListener('drop', (event) => {
      const files = Array.from(event.dataTransfer ? event.dataTransfer.files : []);
      if (files.length) addRefFiles(files);
    });

    els.audioRefBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      els.audioRefInput.click();
    });
    els.audioRefZone.addEventListener('click', (event) => {
      if (event.target.closest('#audioRefBtn, .audio-ref')) return;
      if (!state.draft) {
        toast('Capture um frame ou trecho antes de adicionar um áudio de referência.', { kind: 'warn' });
        return;
      }
      els.audioRefInput.click();
    });
    els.audioRefInput.addEventListener('change', (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = '';
      addAudioRefFiles(files);
    });
    ['dragenter', 'dragover'].forEach((name) => {
      els.audioRefZone.addEventListener(name, (event) => {
        event.preventDefault();
        event.stopPropagation();
        els.audioRefZone.classList.add('is-drop');
      });
    });
    ['dragleave', 'drop'].forEach((name) => {
      els.audioRefZone.addEventListener(name, (event) => {
        event.preventDefault();
        event.stopPropagation();
        els.audioRefZone.classList.remove('is-drop');
      });
    });
    els.audioRefZone.addEventListener('drop', (event) => {
      const files = Array.from(event.dataTransfer ? event.dataTransfer.files : []);
      if (files.length) addAudioRefFiles(files);
    });

    els.pointRefVideoBtn.addEventListener('click', () => els.pointRefVideoInput.click());
    els.pointRefVideoInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      choosePointReferenceVideo(file);
    });
    const markPointRef = (which) => {
      const source = state.pointRefVideo;
      if (!source) return;
      const video = els.pointRefVideoPreview;
      const time = clamp(Number(video.currentTime) || 0, 0, Number(source.duration) || 0);
      if (which === 'start') {
        source.start = time;
        if (source.end <= source.start) source.end = Math.min(source.duration, source.start + 0.5);
      } else {
        source.end = Math.max(time, source.start + 0.5);
        if (source.end > source.duration) source.end = source.duration;
      }
      renderPointRefVideo();
    };
    els.pointRefVideoMarkA.addEventListener('click', () => markPointRef('start'));
    els.pointRefVideoMarkB.addEventListener('click', () => markPointRef('end'));
    const updatePointRefInputs = () => {
      const source = state.pointRefVideo;
      if (!source) return;
      const start = clamp(Number(els.pointRefVideoStart.value) || 0, 0, Number(source.duration) || 0);
      const end = clamp(Number(els.pointRefVideoEnd.value) || start, start, Number(source.duration) || 0);
      source.start = start;
      source.end = Math.max(start, end);
      renderPointRefVideo();
    };
    els.pointRefVideoStart.addEventListener('change', updatePointRefInputs);
    els.pointRefVideoEnd.addEventListener('change', updatePointRefInputs);
    els.pointRefVideoNote.addEventListener('input', () => {
      const value = els.pointRefVideoNote.value;
      if (state.pointRefVideo) state.pointRefVideo.note = value;
      if (state.draft?.referenceVideo) state.draft.referenceVideo.note = value;
    });
    els.pointRefVideoPlay.addEventListener('click', () => {
      const source = state.pointRefVideo;
      const selection = pointRefSelection();
      if (!source || !selection) return;
      source.previewing = true;
      els.pointRefVideoPreview.currentTime = selection.start;
      els.pointRefVideoPreview.play().catch(() => {
        source.previewing = false;
      });
    });
    els.pointRefVideoPreview.addEventListener('timeupdate', () => {
      const source = state.pointRefVideo;
      if (!source?.previewing) return;
      const video = els.pointRefVideoPreview;
      if (video.currentTime >= (Number(source.end) || 0) - 0.03) {
        video.pause();
        video.currentTime = Number(source.start) || 0;
        source.previewing = false;
      }
    });
    els.pointRefVideoTrim.addEventListener('click', trimPointReferenceVideo);
    els.pointRefVideoRemove.addEventListener('click', removePointReferenceVideo);

    els.saveFeedbackBtn.addEventListener('click', saveFeedback);
    els.discardDraftBtn.addEventListener('click', async () => {
      if (!state.draft) return;
      if (draftHasContent()) {
        const ok = await confirmDialog({
          title: 'Descartar feedback',
          message: 'Anotações, desenhos e referências deste ponto serão perdidos.',
          confirm: 'Descartar',
          danger: true,
        });
        if (!ok) return;
      }
      resetDraft();
      toast('Feedback descartado.');
    });

    els.feedbackList.addEventListener('click', (event) => {
      const target = event.target.closest('[data-act]');
      if (!target) return;
      const card = target.closest('.fb-card');
      if (!card) return;
      const feedback = state.feedbacks.find((item) => item.id === card.dataset.id);
      if (!feedback) return;
      switch (target.dataset.act) {
        case 'view': {
          const range = pointRange(feedback);
          openLightbox(
            feedback.annotated || feedback.frame,
            range
              ? `Trecho ${fmt(range.start)} → ${fmt(range.end)} · frame em ${fmt(feedback.frameTime != null ? feedback.frameTime : feedback.time)}`
              : `Frame · ${fmt(feedback.time)}`,
          );
          break;
        }
        case 'jump':
          jumpTo(feedback);
          break;
        case 'edit':
          editFeedback(feedback);
          break;
        case 'del':
          deleteFeedback(feedback);
          break;
        default:
          break;
      }
    });

    els.clearAllBtn.addEventListener('click', clearAll);

    els.closeModalBtn.addEventListener('click', () => {
      els.exportModal.hidden = true;
    });
    els.exportModal.addEventListener('mousedown', (event) => {
      if (event.target === els.exportModal) els.exportModal.hidden = true;
    });
    els.openFolderBtn.addEventListener('click', openExportFolder);
    els.openBoardBtn.addEventListener('click', openBoard);
    els.openPackageFolderBtn.addEventListener('click', openPackageFolder);
    els.downloadPackageBtn.addEventListener('click', downloadFullPackage);
    els.copyPromptBtn.addEventListener('click', async () => {
      const prompt = state.lastExport && state.lastExport.prompt;
      if (!prompt) return;
      const ok = await copyText(prompt);
      toast(ok ? 'Prompt copiado. Cole junto com a imagem.' : 'Não consegui copiar o prompt.', {
        kind: ok ? '' : 'warn',
        icon: ok ? 'i-copy' : 'i-info',
      });
    });
    els.copyPromptPathBtn.addEventListener('click', async () => {
      const data = state.lastExport;
      if (!data || !data.prompt) return;
      const lines = [data.prompt, ''];
      lines.push(`Imagem PNG: ${data.file || data.name}`);
      if (data.meta && data.meta.video && data.meta.video.name) lines.push(`Vídeo: ${data.meta.video.name}`);
      if (data.meta && data.meta.video && data.meta.video.sha256) lines.push(`Vídeo SHA-256: ${data.meta.video.sha256}`);
      lines.push('Use a imagem anexada; não procure arquivos no disco pelo nome.');
      const ok = await copyText(lines.join('\n'));
      toast(ok ? 'Prompt + caminho copiados.' : 'Não consegui copiar.', {
        kind: ok ? '' : 'warn',
        icon: ok ? 'i-copy' : 'i-info',
      });
    });
    els.downloadImageLink.addEventListener('click', () => {
      toast(`Baixando ${state.lastExport ? state.lastExport.name : 'a imagem'}…`, {
        icon: 'i-download',
        duration: 4000,
      });
    });
    els.exportPreview.addEventListener('click', () => {
      if (state.lastExport && state.lastExport.dataUrl) openLightbox(state.lastExport.dataUrl, 'Imagem para IA');
    });
    els.copyPathBtn.addEventListener('click', async () => {
      const file = state.lastExport && state.lastExport.file;
      if (!file) return;
      const ok = await copyText(file);
      toast(ok ? 'Caminho copiado.' : 'Não consegui copiar. Selecione o caminho manualmente.', {
        kind: ok ? '' : 'warn',
        icon: ok ? 'i-copy' : 'i-info',
      });
    });

    els.deviceBtn.addEventListener('click', showDeviceModal);
    els.closeDeviceBtn.addEventListener('click', () => {
      els.deviceModal.hidden = true;
    });
    els.deviceModal.addEventListener('mousedown', (event) => {
      if (event.target === els.deviceModal) els.deviceModal.hidden = true;
    });

    els.confirmOk.addEventListener('click', () => settleConfirm(true));
    els.confirmCancel.addEventListener('click', () => settleConfirm(false));
    els.confirmModal.addEventListener('mousedown', (event) => {
      if (event.target === els.confirmModal) settleConfirm(false);
    });

    els.lightboxClose.addEventListener('click', closeLightbox);
    els.lightbox.addEventListener('click', (event) => {
      if (event.target === els.lightbox) closeLightbox();
    });

    window.addEventListener('resize', () => {
      if (state.file) layoutPlayer();
    });

    window.addEventListener('dragover', (event) => {
      event.preventDefault();
    });
    window.addEventListener('drop', (event) => {
      if (event.target.closest('#refZone') || event.target.closest('#audioRefZone')) return;
      if (event.target.closest('#curadorView')) return;
      event.preventDefault();
      const files = Array.from(event.dataTransfer ? event.dataTransfer.files : []);
      if (!files.length) return;
      const video = files.find(
        (file) => (file.type || '').startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|ogv|avi)$/i.test(file.name || ''),
      );
      if (video) openVideo(video);
      else if ((files[0].type || '').startsWith('image/') && state.draft) addRefFiles(files);
      else if ((files[0].type || '').startsWith('audio/') && state.draft) addAudioRefFiles(files);
      else toast('Solte um vídeo, uma imagem ou um áudio de referência.', { kind: 'warn' });
    });

    document.addEventListener('paste', (event) => {
      if (document.body.classList.contains('view-curador')) return;
      if (!state.draft) return;
      const files = Array.from((event.clipboardData && event.clipboardData.items) || [])
        .filter((item) => (item.type || '').startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (files.length) addRefFiles(files);
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!els.lightbox.hidden) {
          closeLightbox();
          return;
        }
        if (!els.confirmModal.hidden) {
          settleConfirm(false);
          return;
        }
        if (!els.exportModal.hidden) {
          els.exportModal.hidden = true;
          return;
        }
        if (!els.deviceModal.hidden) {
          els.deviceModal.hidden = true;
          return;
        }
        if (!els.bridgeModal.hidden) {
          els.bridgeModal.hidden = true;
          return;
        }
        if (!els.audioModal.hidden) {
          els.audioModal.hidden = true;
          return;
        }
        if (state.mic.listening) {
          stopMic();
          return;
        }
      }
      if (
        !els.confirmModal.hidden ||
        !els.exportModal.hidden ||
        !els.deviceModal.hidden ||
        !els.bridgeModal.hidden ||
        !els.audioModal.hidden ||
        !els.lightbox.hidden
      ) {
        return;
      }

      if (document.body.classList.contains('view-storyboard')) return;
      if (document.body.classList.contains('view-curador')) return;

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !els.panelBody.hidden) {
        event.preventDefault();
        saveFeedback();
        return;
      }

      const target = event.target;
      const editable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (editable) return;

      if (event.ctrlKey || event.metaKey) {
        if (event.key.toLowerCase() === 'z' && !els.panelBody.hidden && state.draft && state.draft.strokes.length) {
          event.preventDefault();
          state.draft.strokes.pop();
          redraw();
          updateToolState();
        }
        return;
      }

      switch (event.code) {
        case 'Space':
          event.preventDefault();
          togglePlay();
          break;
        case 'ArrowRight':
          event.preventDefault();
          step(event.shiftKey ? 1 : 1 / 30);
          break;
        case 'ArrowLeft':
          event.preventDefault();
          step(event.shiftKey ? -1 : -1 / 30);
          break;
        default:
          break;
      }

      const key = event.key.toLowerCase();
      if (key === 'c') {
        event.preventDefault();
        primaryCapture();
      } else if (key === 's' && !els.panelBody.hidden) {
        event.preventDefault();
        saveFeedback();
      } else if (key === 'm' && !els.panelBody.hidden) {
        event.preventDefault();
        toggleMic();
      } else if (!els.panelBody.hidden && ['p', 'a', 'r', 'e'].includes(key)) {
        setTool({ p: 'pen', a: 'arrow', r: 'rect', e: 'ellipse' }[key]);
      }
    });

    window.addEventListener('beforeunload', (event) => {
      if (state.draft && draftHasContent()) {
        event.preventDefault();
        event.returnValue = '';
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.projectKey) persist();
    });

    window.addEventListener('pagehide', () => {
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    });
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */

  function init() {
    wireEvents();
    renderList();
    loadDevices();
    updatePlayIcon();
    updateMuteIcon();
    setTool('pen');
    setColor('#FF4D0D');
    setCaptureMode('frame');
    els.exportBtn.disabled = true;
    els.captureBtn.disabled = true;
    renderAudioBands();
    updateBridgeStatus();

    try {
      if (window.self !== window.top) {
        els.frameHint.hidden = false;
        els.openTabLink.href = window.location.href;
      }
    } catch {
      els.frameHint.hidden = false;
      els.openTabLink.href = window.location.href;
    }

    // API de inspeção (útil para testes e para depurar no console)
    const api = {
      state,
      els,
      openVideo,
      captureFrame,
      saveFeedback,
      exportForAI,
      renderList,
      startDraft,
      resetDraft,
      buildExportPayload,
      makeZip,
      DB,
      publishForAI,
      openBridgeModal,
      openAudioModal,
      buildBridgePrompt,
      syncAudio,
      projectIdForState,
      addAudioRange,
      renderAudioBands,
    };
    window.NexFrame = api;
    window.FrameFix = api; // compatibilidade com versões anteriores
  }

  init();
})();
