(function () {
  'use strict';
  const { state, esc, shell, imageTools: T } = CS;
  const list = () => state.image.refs.costume.filter((v) => !v.transient);
  const photos = (v) => (v.files?.length ? v.files : [{ role: '参考图', img: v.thumb }]);
  const origin = (v) =>
    ({ upload: '本地导入', sheet: '整板切片', create: '样稿', extract: '作品取材', X: '原帖推演' })[v.source] ||
    v.source ||
    '示例';
  function saved(name) {
    Object.assign(CS.hub.viewState('wardrobes'), { filters: {}, page: 0, query: '', filter: '全部' });
    shell.closeDialog();
    CS.navigate('img-wardrobes');
    shell.toast('已保存服装 · ' + name);
  }
  function inspect(v, initial = 0) {
    let index = initial;
    const files = photos(v);
    shell.openDialog({
      title: v.name,
      wide: true,
      body: '',
      foot:
        '<button class="btn btn-secondary" data-close-dialog>关闭</button><button class="btn btn-secondary" id="wdDownload">下载本张</button><button class="btn btn-primary" id="wdUse">' +
        (CS.series.returnTitle ? '加入组图' : '用于生成') +
        '</button>',
      onMount(body, foot) {
        function draw() {
          const f = files[index];
          body.innerHTML = `<div class="pm-detail"><img src="${esc(f.img)}" alt=""><aside><h3>${esc(v.name)}</h3><p>${esc([origin(v), v.style, v.color].filter(Boolean).join(' · '))}</p>
<div class="pm-files">${files.map((x, i) => `<button data-wd-file="${i}" aria-pressed="${i === index}"><img src="${esc(x.img)}" alt=""><small>${esc(x.role)}</small></button>`).join('')}</div>
${v.sourceImage ? `<h4>来源照片</h4><img class="pm-source" src="${esc(v.sourceImage)}" alt="">` : ''}
${/^https:\/\/x\.com\//.test(v.sourceUrl) ? `<a target="_blank" rel="noreferrer" href="${esc(v.sourceUrl)}">查看原帖 ↗</a>` : ''}</aside></div>`;
          body.querySelectorAll('[data-wd-file]').forEach(
            (b) =>
              (b.onclick = () => {
                index = +b.dataset.wdFile;
                draw();
              }),
          );
          foot.querySelector('#wdDownload').onclick = () => T.download(f.img, v.name + '-' + f.role);
          foot.querySelector('#wdUse').onclick = () => {
            shell.closeDialog();
            CS.materialUse('costume', v.id, { costumeView: { id: v.id, index } });
          };
        }
        draw();
      },
    });
  }
  CS.views['img-wardrobes'] = (stage) =>
    CS.atlas.page(stage, 'wear', CS.startWardrobe, () => CS.imageLab.open('costume', 'upload'));
  CS.wardrobes = { saved, inspect, has: (row) => row.kind === 'wear' && list().some((v) => v.id === row.asset) };
})();
