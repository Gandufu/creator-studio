(() => {
  'use strict';
  const q = (s) => document.querySelector(s),
    image = q('img'),
    area = q('main');
  let mode = 'selected',
    current = null,
    scale = 0,
    x = 0,
    y = 0,
    drag = null;
  const frames = {};
  function paint() {
    if (!image.naturalWidth) return;
    const fit = Math.min(area.clientWidth / image.naturalWidth, area.clientHeight / image.naturalHeight);
    const zoom = scale || fit;
    if (!scale) x = y = 0;
    const limit = (v, n) => Math.max(-n, Math.min(n, v));
    x = limit(x, Math.max(0, (image.naturalWidth * zoom - area.clientWidth) / 2));
    y = limit(y, Math.max(0, (image.naturalHeight * zoom - area.clientHeight) / 2));
    image.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
    q('output').value = Math.round(100 * zoom) + '%';
  }
  function display() {
    document
      .querySelectorAll('[data-track]')
      .forEach((el) => el.setAttribute('aria-pressed', el.dataset.track === mode));
    const next = mode === 'lock' ? current : frames[mode] || frames.selected;
    if (!next) return;
    if (next.img !== current?.img) {
      scale = 0;
      image.src = next.img;
      image.hidden = false;
      q('main span').hidden = true;
    }
    current = next;
    q('footer b').textContent = current.label;
    q('footer small').textContent = current.source + (mode === 'lock' ? ' · 已锁定' : '');
  }
  image.onload = () => {
    paint();
    q('footer small').textContent = current.source + ' · ' + image.naturalWidth + ' × ' + image.naturalHeight;
  };
  window.addEventListener('message', (e) => {
    if (e.source !== window.opener || e.origin !== location.origin || e.data?.topic !== 'cs-proof') return;
    Object.assign(frames, e.data.frames);
    display();
  });
  document.querySelectorAll('[data-track]').forEach(
    (el) =>
      (el.onclick = () => {
        mode = el.dataset.track;
        display();
      }),
  );
  q('#full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  q('#actual').onclick = () => {
    scale = 1;
    paint();
  };
  q('#fit').onclick = () => {
    scale = 0;
    paint();
  };
  function zoom(r) {
    scale = Math.min(6, Math.max(0.05, (scale || parseFloat(q('output').value) / 100 || 1) * r));
    paint();
  }
  q('#less').onclick = () => zoom(0.8);
  q('#more').onclick = () => zoom(1.25);
  area.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0015));
  };
  area.ondblclick = () => {
    scale = scale ? 0 : 1;
    paint();
  };
  image.draggable = false;
  area.onpointerdown = (e) => {
    drag = [e.clientX - x, e.clientY - y];
    area.setPointerCapture(e.pointerId);
  };
  area.onpointermove = (e) => {
    if (drag) {
      x = e.clientX - drag[0];
      y = e.clientY - drag[1];
      paint();
    }
  };
  area.onlostpointercapture = () => (drag = null);
  window.onresize = paint;
  display();
  window.opener?.postMessage('cs-viewer-ready', location.protocol === 'file:' ? '*' : location.origin);
})();
