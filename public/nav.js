/* Navegação entre as abas do Nex-Frame (Frame e Curador). */
(function () {
  'use strict';

  const tabs = {
    frame: document.getElementById('frameTab'),
    curador: document.getElementById('curadorTab'),
  };
  const curadorView = document.getElementById('curadorView');

  function pauseFrameVideo() {
    try {
      const video = document.querySelector('#video');
      if (video) video.pause();
    } catch {
      /* ignore */
    }
  }

  function setView(view) {
    const curador = view === 'curador';
    document.body.classList.toggle('view-curador', curador);
    document.body.classList.remove('view-storyboard');
    if (curadorView) curadorView.hidden = !curador;
    for (const [name, tab] of Object.entries(tabs)) {
      if (!tab) continue;
      const on = (name === 'curador') === curador;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-current', on ? 'page' : 'false');
    }
    if (curador) pauseFrameVideo();
    document.dispatchEvent(new CustomEvent('nexframe:view', { detail: { view: curador ? 'curador' : 'frame' } }));
  }

  tabs.frame?.addEventListener('click', () => setView('frame'));
  tabs.curador?.addEventListener('click', () => setView('curador'));
  window.NexFrameViews = { setView };
  setView('frame');
})();
