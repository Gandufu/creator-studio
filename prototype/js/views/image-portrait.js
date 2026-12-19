(function () {
  'use strict';
  const { shell, esc, imageEngine: E } = CS;
  // The demo positions are measured on the original photos. Coordinates are fractions of the full image.
  const samples = {
    'assets/atelier/snow-source1.jpg': [0.28, 0.38, 0.32, 0.23],
    'assets/atelier/snow-source2.jpg': [0.47, 0.21, 0.4, 0.26],
    'assets/series/book1.jpg': [0.31, 0.32, 0.45, 0.3],
    'assets/series/book0.jpg': [0.42, 0.22, 0.47, 0.31],
  };
  function valid(box) {
    return (
      Array.isArray(box) &&
      box.length === 4 &&
      box.every(Number.isFinite) &&
      box[0] >= 0 &&
      box[1] >= 0 &&
      box[2] > 0 &&
      box[3] > 0 &&
      box[0] + box[2] <= 1.000001 &&
      box[1] + box[3] <= 1.000001
    );
  }
  function region(v) {
    if (!v) return null;
    return valid(v.crop) ? v.crop : v.crop === null ? null : samples[v.img] || null;
  }
  function style(v) {
    const crop = region(v);
    if (!crop) return 'style="--portrait-inset:none"';
    const [x, y, w, h] = crop;
    return `style="--portrait-inset:inset(${[y, 1 - x - w, 1 - y - h, x].map((t) => Math.max(0, 100 * t).toFixed(5) + '%').join(' ')})"`;
  }
  function pixels(img, box) {
    const [x, y, w, h] = box,
      W = img.naturalWidth,
      H = img.naturalHeight;
    return [Math.round(x * W), Math.round(y * H), Math.max(1, Math.round(w * W)), Math.max(1, Math.round(h * H))];
  }
  async function encode(src, crop) {
    if (!valid(crop)) return src;
    const img = await E.load(src),
      [x, y, w, h] = pixels(img, crop);
    const canvas = E.canvas(w, h);
    canvas.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  }
  function adjust(v, title, onApply) {
    shell.openDialog({
      title: title + ' · 调整取景',
      wide: true,
      body: `<div class="face-crop"><div class="face-raw"><div><img alt="原片" draggable="false" src="${esc(v.img)}"><i></i></div></div><section>
      <b>组图使用的肖像</b><canvas></canvas><small></small>
      <label>放大<input type="range" min="1" max="9" step=".01" aria-label="肖像缩放"></label>
      <button class="cast-link" data-face-reset>恢复原图</button></section></div>`,
      foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button id="applyFrame" class="btn btn-primary" disabled>使用取景</button>',
      onMount(body, foot) {
        const q = (s) => body.querySelector(s),
          img = q('img'),
          box = q('i'),
          canvas = q('canvas'),
          slider = q('input'),
          apply = foot.querySelector('#applyFrame');
        let area = region(v)?.slice() || [0, 0, 1, 1],
          drag = null;
        const clip = (x, max) => Math.min(max, Math.max(0, x));
        function paint() {
          const [x, y, w, h] = area;
          Object.assign(box.style, {
            left: x * 100 + '%',
            top: y * 100 + '%',
            width: w * 100 + '%',
            height: h * 100 + '%',
          });
          const bounds = pixels(img, area);
          canvas.width = Math.min(bounds[2], 640);
          canvas.height = Math.max(1, Math.round((canvas.width * bounds[3]) / bounds[2]));
          canvas.getContext('2d').drawImage(img, ...bounds, 0, 0, canvas.width, canvas.height);
          q('small').textContent = bounds[2] + ' × ' + bounds[3] + ' px';
          slider.value = 1 / Math.max(w, h);
        }
        function move(cx, cy, w, h) {
          area = [clip(cx - w / 2, 1 - w), clip(cy - h / 2, 1 - h), w, h];
          paint();
        }
        const stage = img.parentNode;
        function point(e) {
          const rect = stage.getBoundingClientRect();
          return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
        }
        img
          .decode()
          .then(() => {
            if (!apply.isConnected) return;
            apply.disabled = false;
            paint();
            slider.oninput = () => {
              const [x, y, w, h] = area;
              const ratio = (img.naturalHeight / img.naturalWidth) * 0.85;
              move(x + w / 2, y + h / 2, Math.min(1, ratio) / slider.value, Math.min(1, 1 / ratio) / slider.value);
            };
            stage.onpointerdown = (e) => {
              const [px, py] = point(e),
                [x, y, w, h] = area;
              const within = px > x && px < x + w && py > y && py < y + h && Math.max(w, h) < 1;
              if (!within) {
                const k = Math.max(w, h) === 1 ? 2.5 : 1;
                move(px, py, w / k, h / k);
              }
              drag = { px, py, at: area };
              stage.setPointerCapture(e.pointerId);
            };
            stage.onpointermove = (e) => {
              if (!drag) return;
              const [px, py] = point(e),
                [x, y, w, h] = drag.at;
              move(x + w / 2 + px - drag.px, y + h / 2 + py - drag.py, w, h);
            };
            stage.onpointerup = stage.onpointercancel = () => {
              drag = null;
            };
            q('[data-face-reset]').onclick = () => {
              area = [0, 0, 1, 1];
              paint();
            };
            apply.onclick = () => {
              shell.closeDialog();
              onApply(area[2] === 1 && area[3] === 1 ? null : area.map((n) => +n.toFixed(6)));
            };
          })
          .catch(() => shell.toast('原片读取失败'));
      },
    });
  }
  CS.portrait = { valid, region, style, encode, adjust };
})();
