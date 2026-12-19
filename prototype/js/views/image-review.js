(function () {
  'use strict';
  const { creator: C, imageSession: A, esc, ICONS: I, shell, imageTools: T } = CS;
  const statuses = { pending: '待审核', approved: '已入库', cancelled: '已取消' };
  const source = (g) => (g.meta.example ? 'AI 示例' : g.meta.origin || (g.meta.request ? 'AI' : '手动'));
  const state = { status: '', source: '', q: '', page: 0, size: 12, offset: 0 };
  const date = (t) =>
    new Date(t).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const image = (src, alt = '') => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`;
  const status = (g) => `<span class="rec-status" data-state="${g.status}">${statuses[g.status] || '待审核'}</span>`;
  const button = (action, label, primary = false) =>
    `<button class="btn btn-${primary ? 'primary' : 'secondary'}" data-record="${action}">${label}</button>`;
  const codeLabel = (k, x) => (C.number(k, x) ? C.kinds[k] + ' ' + C.number(k, x) : x?.name);
  function tags(recipe) {
    return Object.values(recipe.cast || {})
      .flatMap((actor) => ['person', 'wear', 'pose'].map((k) => codeLabel(k, actor[k])))
      .filter(Boolean);
  }
  function decide(g, action) {
    if (action === 'accept') C.approve(g);
    else {
      g.status = action === 'cancel' ? 'cancelled' : 'pending';
      C.log(g, action === 'cancel' ? '取消审核' : '恢复审核');
      A.persist();
    }
    shell.closeDialog();
    CS.render();
    shell.toast(
      action === 'accept' ? '已加入成品组图库' : action === 'cancel' ? '已取消，可在已取消列表恢复' : '已恢复审核',
    );
  }
  function preview(g) {
    let index = Math.min(g.lastSeen ?? 0, g.items.length - 1);
    const pending = g.status === 'pending';
    const foot = pending
      ? button('cancel', '取消审核') + button('accept', '通过入库', true)
      : g.status === 'cancelled'
        ? button('restore', '恢复审核', true)
        : button('gallery', '查看成品', true);
    shell.openDialog({
      title: g.title,
      wide: true,
      body: '<div class="rec-detail"></div>',
      foot: `<span class="rec-foot">${source(g)} · ${date(g.time)}　${status(g)}</span>${foot}`,
      onMount(body, footer) {
        const detail = body.firstChild;
        function draw() {
          g.lastSeen = index;
          const o = g.items[index],
            recipe = C.recipeOf(o),
            src = C.imageOf(o);
          const comments = (g.comments || []).filter((x) => x.index === index);
          const related = g.meta.source;
          detail.innerHTML = `<div class="rec-stage"><button class="rec-hero" aria-label="放大图片">${image(src, g.title)}</button>
          <div class="rec-thumbs">${g.items.map((v, i) => `<button aria-label="第 ${i + 1} 张" aria-pressed="${i === index}" data-shot="${i}" data-noted="${!!g.comments?.some((c) => c.index === i)}">${image(C.imageOf(v))}</button>`).join('')}</div></div>
          <aside><div class="rec-flex"><h3>第 ${CS.desks.pad(index)} / ${g.items.length} 张</h3><small>${esc(A.frame(o).origin || '预览')}</small><button data-record="download">${I.download} 下载</button></div>
          ${g.request ? `<h4>创作要求</h4><p>${esc(g.request)}</p>` : ''}
          ${related ? `<p>参考 · ${esc(related.title)} ${related.url && /^https:\/\/x\.com\/[\w]+\/status\/\d+$/.test(related.url) ? `<a href="${esc(related.url)}" target="_blank" rel="noreferrer">原帖 ↗</a>` : ''}</p>` : ''}
          <div class="rec-refs">${(recipe.refs || [])
            .map((r, i) => {
              const k = { char: 'person', costume: 'wear', pose: 'pose' }[r.key];
              const part = Object.values(recipe.cast || {}).find((x) => x[k]?.id === r.id)?.[k];
              return `<span title="${esc(r.name)}">${image(r.img)}图 ${i + 1}　${esc(k && part ? codeLabel(k, part) : '参考图')}</span>`;
            })
            .join('')}</div>
          <div class="rec-flex"><h3>本张提示词</h3>${recipe.text ? `<button data-record="copy">${I.copy} 复制</button>` : ''}</div>
          <p class="rec-prompt">${esc(recipe.text || '未记录')}</p>
          <div class="rec-flex"><h3>评论</h3><small>${comments.length}</small></div>
          ${comments.map((t) => `<p class="rec-comment">${esc(t.text)} <small>${date(t.time)}</small></p>`).join('')}
          <form class="rec-add"><input class="input" aria-label="本张评论" maxlength="500" placeholder="喜欢哪里，或下次想改什么"><button class="btn btn-secondary">保存</button></form></aside>`;
          detail.querySelector('.rec-hero').onclick = () => detail.classList.toggle('rec-zoom');
          const film = detail.querySelector('.rec-thumbs');
          const active = film.querySelector('[aria-pressed=true]');
          film.scrollLeft = active.offsetLeft - film.clientWidth / 2 + active.clientWidth / 2;
          detail.querySelector('form').onsubmit = (e) => {
            e.preventDefault();
            const text = e.target.querySelector('input').value.trim();
            if (!text) return;
            (g.comments ??= []).push({ index, text, time: Date.now(), version: o.version });
            C.log(g, '评论', text, index);
            CS.render();
            A.persist();
            draw();
            const aside = detail.querySelector('aside');
            aside.scrollTop = aside.scrollHeight;
          };
        }
        detail.onclick = (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.shot != null) {
            index = +b.dataset.shot;
            draw();
          }
          if (b.dataset.record === 'copy') T.copyText(C.recipeOf(g.items[index]).text);
          if (b.dataset.record === 'download')
            T.download(C.imageOf(g.items[index]), g.title + '-' + CS.desks.pad(index));
        };
        body.parentElement.onkeydown = (e) => {
          if (!body.contains(detail) || e.target.matches('input,textarea')) return;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            index = (index + g.items.length + (e.key === 'ArrowLeft' ? -1 : 1)) % g.items.length;
            draw();
            detail.querySelector('.rec-hero').focus({ preventScroll: true });
          }
        };
        footer.querySelectorAll('[data-record]').forEach(
          (b) =>
            (b.onclick = () => {
              if (b.dataset.record === 'gallery') {
                shell.closeDialog();
                const view = CS.hub.viewState('gallery', { albums: true });
                view.albums = g.items.length > 1;
                view.grouped = false;
                view.albumId = view.albums ? g.postId : '';
                view.query = view.albums ? '' : g.title;
                CS.navigate('img-library');
                return;
              }
              decide(g, b.dataset.record);
            }),
        );
        draw();
        detail.querySelector('.rec-hero').focus({ preventScroll: true });
      },
    });
  }
  function records(root) {
    root.classList.add('rec-page', 'page-wide');
    const groups = C.data()
      .groups.slice()
      .sort((a, b) => b.time - a.time);
    root.innerHTML = `<header class="rec-head"><h1>AI创作台</h1>${button('new', I.plus + ' 新增', true)}</header>
      <div class="rec-bar"><nav>${Object.entries({ '': '全部记录', ...statuses })
        .map(
          ([k, t]) =>
            `<button data-filter="${k}">${t}${k === 'pending' ? `<span>${groups.filter((x) => x.status === 'pending').length}</span>` : ''}</button>`,
        )
        .join('')}</nav>
        <select class="select" aria-label="生成来源"><option value="">全部来源</option><option>手动</option><option>AI</option></select><input type="search" class="input" placeholder="搜索作品、编号或提示词" aria-label="搜索创作记录" value="${esc(state.q)}"></div>
      <div class="rec-cols rec-titles"><span>图片</span><span>作品与提示词</span><span>来源</span><span>创建时间</span><span>状态</span><span>操作</span></div>
      <div class="rec-scroll"></div><div class="rec-pages"></div>`;
    const list = root.querySelector('.rec-scroll');
    let page;
    const draw = () => {
      const terms = state.q.trim().toLowerCase().split(/\s+/);
      const rows = groups.filter((g) => {
        if ((state.status && state.status !== g.status) || (state.source && !source(g).startsWith(state.source)))
          return false;
        if (!state.q) return true;
        const haystack = [
          g.title,
          g.request,
          ...g.items.flatMap((o) => [C.recipeOf(o).text, ...tags(C.recipeOf(o))]),
          ...(g.comments || []).map((x) => x.text),
        ]
          .join(' ')
          .toLowerCase();
        return terms.every((t) => haystack.includes(t) || haystack.replace(/\s/g, '').includes(t));
      });
      page = CS.hub.paginate(root.querySelector('.rec-pages'), rows, state, () => {
        state.offset = 0;
        draw();
      });
      root
        .querySelectorAll('[data-filter]')
        .forEach((b) => b.setAttribute('aria-current', String(b.dataset.filter === state.status)));
      list.innerHTML =
        page
          .map((g, i) => {
            const r = C.recipeOf(g.items[0]);
            return `<article class="rec-cols rec-entry" data-row="${i}">
          <button class="rec-pics" aria-label="预览${esc(g.title)}" data-record="view">${g.items
            .slice(0, 3)
            .map((o) => image(C.imageOf(o)))
            .join('')}<em>${g.items.length} 张</em></button>
          <button class="rec-title" data-record="view"><strong>${esc(g.title)}</strong><p>${esc(g.request || r.text)}</p><div>${tags(
            r,
          )
            .map((t) => `<span>${esc(t)}</span>`)
            .join('')}${g.comments?.length ? `<small>${g.comments.length} 条评论</small>` : ''}</div></button>
          <span>${esc(source(g))}</span><time>${date(g.time)}</time>${status(g)}
          <div class="rec-actions">${button('view', '查看')}${g.status === 'pending' ? button('accept', '通过入库') : g.status === 'cancelled' ? button('restore', '恢复') : ''}</div>
        </article>`;
          })
          .join('') || '<div class="rec-empty">暂无符合条件的记录</div>';
      list.scrollTop = state.offset;
    };
    list.onscroll = () => {
      if (list.isConnected) state.offset = list.scrollTop;
    };
    const filter = () => {
      state.page = state.offset = 0;
      draw();
    };
    const select = root.querySelector('select');
    select.value = state.source;
    select.onchange = () => {
      state.source = select.value;
      filter();
    };
    root.querySelector('input').oninput = (e) => {
      state.q = e.target.value;
      filter();
    };
    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.filter != null) {
        state.status = b.dataset.filter;
        filter();
        return;
      }
      if (b.dataset.record === 'new') {
        Object.assign(state, { q: '', status: '', source: '', page: 0, offset: 0 });
        CS.photos.start();
        return;
      }
      const row = b.closest('[data-row]');
      if (!row) return;
      const g = page[+row.dataset.row];
      if (b.dataset.record === 'view') preview(g);
      else decide(g, b.dataset.record);
    };
    draw();
  }
  CS.desks.renderers.recent = records;
})();
