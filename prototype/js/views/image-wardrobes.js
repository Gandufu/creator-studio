(function () {
  'use strict';
  const { state, esc, shell, imageTools: T } = CS;
  const list = () => state.image.refs.costume.filter((v) => !v.transient);
  const photos = (v) => (v.files?.length ? v.files : [{ role: '参考图', img: v.thumb }]);
  const styles = ['国风', '户外机能', '通勤', '休闲', '礼服', '复古', '未来感', '其他'];
  const styleOf = (v) =>
    state.image.outfitStyles?.[v.id] ||
    (v.style === '写实'
      ? /冲锋|户外|羽绒/.test(v.name)
        ? '户外机能'
        : '休闲'
      : v.style === '自定义' || !v.style
        ? '其他'
        : v.style);
  const styleField = (current) =>
    `<label class="is-field">穿搭风格<select class="select" id="outfitStyle">${styles.map((x) => `<option ${current === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  function saved(name) {
    Object.assign(CS.hub.viewState('wardrobes'), { filters: {}, page: 0, query: '', filter: '全部' });
    shell.closeDialog();
    CS.navigate('img-wardrobes');
    shell.toast('已保存穿搭 · ' + name);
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
          body.innerHTML = `<div class="pm-detail"><img src="${esc(f.img)}" alt=""><aside><h3>${esc(v.name)}</h3><p>${esc([styleOf(v), v.garment, v.color].filter(Boolean).join(' · '))}</p>
<div class="pm-files">${files.map((x, i) => `<button data-wd-file="${i}" aria-pressed="${i === index}"><img src="${esc(x.img)}" alt=""><small>${esc(x.role)}</small></button>`).join('')}</div>
</aside></div>`;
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
    CS.atlas.page(
      stage,
      'wear',
      () => CS.imageLab.open('costume', 'create'),
      () => CS.imageLab.open('costume', 'upload'),
    );
  CS.wardrobes = {
    styles,
    styleOf,
    styleField,
    saved,
    inspect,
    has: (row) => row.kind === 'wear' && list().some((v) => v.id === row.asset),
  };
})();
