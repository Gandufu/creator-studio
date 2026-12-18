(function () {
  'use strict';
  const { state, esc, shell, imageTools: T } = CS;
  const rank = (v) => (v.id.startsWith('snow-') ? 1 : v.id.startsWith('ref-') ? (v.style === '国风' ? 2 : 3) : 0);
  const list = () => state.image.refs.costume.filter((v) => !v.transient).sort((a, b) => rank(a) - rank(b));
  const photos = (v) => (v.files?.length ? v.files : [{ role: '参考图', img: v.thumb }]);
  const origin = (v) =>
    ({ upload: '本地导入', sheet: '整板切片', create: '样稿', extract: '作品取材', X: '原帖推演' })[v.source] ||
    v.source ||
    '示例';
  function saved(name) {
    Object.assign(CS.hub.viewState('wardrobes'), { page: 0, query: '', filter: '全部' });
    shell.closeDialog();
    CS.navigate('img-wardrobes');
    shell.toast('已保存服装 · ' + name);
  }
  function inspect(v) {
    let index = 0;
    const files = photos(v);
    shell.openDialog({
      title: v.name,
      wide: true,
      body: '',
      foot: '<button class="btn btn-secondary" data-close-dialog>关闭</button><button class="btn btn-secondary" id="wdDownload">下载本张</button><button class="btn btn-primary" id="wdUse">用于生成</button>',
      onMount(body, foot) {
        function draw() {
          const f = files[index];
          body.innerHTML = `<div class="pm-detail"><img src="${esc(f.img)}" alt=""><aside><h3>${esc(v.name)}</h3><p>${esc([origin(v), v.style, v.color].filter(Boolean).join(' · '))}</p><button class="wd-code" title="复制 ID">ID　${esc(v.id)}</button>
<div class="pm-files">${files.map((x, i) => `<button data-wd-file="${i}" aria-pressed="${i === index}"><img src="${esc(x.img)}" alt=""><small>${esc(x.role)}</small></button>`).join('')}</div>
${v.sourceImage ? `<h4>来源照片</h4><img class="pm-source" src="${esc(v.sourceImage)}" alt="">` : ''}
${/^https:\/\/x\.com\//.test(v.sourceUrl) ? `<a target="_blank" rel="noreferrer" href="${esc(v.sourceUrl)}">查看原帖 ↗</a>` : ''}</aside></div>`;
          body.querySelector('.wd-code').onclick = () => T.copyText(v.id);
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
  CS.views['img-wardrobes'] = (stage) => {
    const view = CS.hub.viewState('wardrobes', { size: 12, query: '', filter: '全部' });
    stage.className = 'stage no-scroll';
    stage.innerHTML = `<section class="page-wide rc-list pm-list wd-list"><div class="hub-heading"><h1>服装</h1><div class="hub-actions"><button class="btn btn-secondary" id="wdImport">${CS.ICONS.upload} 导入服装</button><button class="btn btn-primary" id="wdCreate">＋ 新建服装</button></div></div>
<div class="rc-tools"><div class="hub-filter">${['全部', '国风', '多视图', '导入', '我的创作'].map((k) => `<button data-wd-filter="${k}">${k}</button>`).join('')}</div><input class="input" type="search" placeholder="搜索款式、颜色或 ID" value="${esc(view.query)}"></div><div class="rc-grid"></div><div class="rc-pager"></div></section>`;
    const q = (s) => stage.querySelector(s);
    q('#wdImport').onclick = () => CS.imageLab.open('costume', 'upload');
    q('#wdCreate').onclick = CS.startWardrobe;
    function draw() {
      const items = list().filter(
        (v) =>
          ({
            全部: true,
            国风: v.style === '国风',
            多视图: photos(v).length > 1,
            导入: ['upload', 'sheet'].includes(v.source),
            我的创作: ['create', 'extract', '衣物分割', '推演'].includes(v.source) && v.id !== 'snow-red-robe',
          })[view.filter] &&
          [v.id, v.name, v.color, v.garment, v.style, v.category, origin(v)]
            .join(' ')
            .toLowerCase()
            .includes(view.query.trim().toLowerCase()),
      );
      const page = CS.hub.paginate(q('.rc-pager'), items, view, draw);
      stage.querySelectorAll('[data-wd-filter]').forEach((el) => {
        el.setAttribute('aria-pressed', view.filter === el.dataset.wdFilter);
        el.onclick = () => {
          view.filter = el.dataset.wdFilter;
          view.page = 0;
          draw();
        };
      });
      q('.rc-grid').innerHTML =
        page
          .map(
            (v, i) =>
              `<article class="rc-item"><button class="rc-main" data-wd-open="${i}"><span class="rc-photo"><img src="${esc(v.thumb)}" alt=""><span>${esc(origin(v))}</span></span><strong>${esc(v.name)}</strong></button><div class="rc-meta"><span>${esc(v.style || '服装')} · ${photos(v).length} 张</span><button data-wd-use="${i}">用于生成 ›</button></div></article>`,
          )
          .join('') || '<div class="hub-empty">没有匹配的服装</div>';
      q('.rc-grid').scrollTop = 0;
      stage.querySelectorAll('[data-wd-open]').forEach((b) => (b.onclick = () => inspect(page[+b.dataset.wdOpen])));
      stage
        .querySelectorAll('[data-wd-use]')
        .forEach(
          (b) => (b.onclick = () => CS.materialUse('costume', page[+b.dataset.wdUse].id, { costumeView: null })),
        );
    }
    q('input').oninput = (e) => {
      view.query = e.target.value;
      view.page = 0;
      draw();
    };
    draw();
  };
  CS.wardrobes = { saved, inspect, has: (row) => row.kind === 'wear' && list().some((v) => v.id === row.asset) };
})();
