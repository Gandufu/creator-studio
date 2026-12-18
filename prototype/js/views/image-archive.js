(function () {
  'use strict';
  const { state, esc, shell, imageSession: A, imageTools: T, desks: D, wirePlan: W, ICONS: I } = CS;
  const im = state.image,
    copy = structuredClone,
    id = A.id,
    pad = D.pad;
  const tag = (action, label, primary = false, disabled = false) =>
    `<button class="btn btn-${primary ? 'primary' : 'secondary'}" data-hub="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  const pic = (src) => (src ? `<img src="${esc(src)}" alt="" draggable="false">` : '');
  const date = (t) =>
    t
      ? new Date(t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '示例';
  const close = () => shell.closeDialog();
  const navigate = (desk) => {
    close();
    CS.navigate('img-studio', desk);
  };
  const bind = (root, handlers) =>
    root.querySelectorAll('[data-hub]').forEach((el) => (el.onclick = () => handlers[el.dataset.hub]?.(el)));
  const scopedWorks = () => im.works;
  const coverIndex = (w) => Math.max(0, w.images.indexOf(w.cover));
  const byId = (value) => im.works.find((w) => w.id === value);

  // The active graph and inactive graphs share assets and runs, never undo stacks.
  function activate(b, key) {
    if (key && key === b.canvasId) return;
    const saved = (b.canvases ??= []);
    const next = key ? saved.find((c) => c.canvasId === key) : null;
    if (key && !next) return;
    if (b.graph) {
      saved.unshift({
        canvasId: b.canvasId,
        title: b.title,
        graph: b.graph,
        view: b.view,
        last: b.last,
        updated: b.updated,
      });
    }
    if (next) saved.splice(saved.indexOf(next), 1);
    Object.assign(
      b,
      next || {
        canvasId: id(),
        title: '未命名画布 ' + (saved.length + 1),
        graph: { nodes: [], links: [] },
        view: null,
        last: null,
      },
    );
    b.updated = Date.now();
    delete b.focus;
    A.persist();
  }
  function startWire(key) {
    const b = W.create();
    activate(b, key);
    navigate('wire');
  }
  function recent() {
    const b = W.create(),
      bank = W.catalog(b),
      gList = im.series?.groups || [];
    const wire = [...(b.graph ? [b] : []), ...(b.canvases || [])].map((c) => {
      const run = b.runs[c.last];
      const photos = [
        ...(run?.items || []).map((o) => A.frame(o)?.img),
        ...c.graph.nodes.flatMap((n) => [n.img, ...(n.ids || []).map((k) => bank[k]?.img)]),
      ].filter(Boolean);
      return {
        id: c.canvasId,
        work: byId(run?.workId),
        title: c.title,
        time: c.updated,
        type: '连线画布',
        meta: c.graph.nodes.length + ' 个组件',
        images: [...new Set(photos)],
        open: () => startWire(c.canvasId),
      };
    });
    const groups = gList.map((g) => {
      const rows = g.rows,
        done = rows.filter((r) => CS.series.status(g, r) === '通过').length;
      const photo = (r) =>
        r.out ? A.frame(r.out).img : r.base?.img || r.scene?.img || r.preview || g.cast[r.actors[0]]?.person?.img;
      const cover = rows.find((r) => r.id === g.cover) || rows.find((r) => r.out);
      const people =
        !cover && rows.some((r) => r.actors.length > 1) ? Object.values(g.cast).map((v) => v.person?.img) : [];
      const images = [...new Set([cover && photo(cover), ...people, ...rows.map(photo)].filter(Boolean))];
      return {
        id: g.id,
        work: byId(g.workId),
        title: g.title,
        time: g.updated,
        type: g.kind === 'style' ? '风格画布' : g.kind === 'single' ? '单图' : '组图',
        images: images.length ? images : g.style.files.map((f) => f.img),
        meta: (g.kind === 'style'
          ? [g.style.files.length + ' 张参考', g.style.name]
          : [rows.length + ' 张', done + ' 通过', g.style.files.length ? g.style.name : '']
        )
          .filter(Boolean)
          .join(' · '),
        open: () => CS.series.enter(g),
      };
    });
    const quick = Object.values(im.quickRuns || {}).map((run) => ({
      id: run.id,
      work: byId(run.workId),
      time: run.created,
      title: run.draft.title || '快捷创作',
      type: '单图',
      images: run.items.map((o) => A.frame(o).img),
      meta: run.items.length + ' 张',
      open: () => A.openQuick(run, 0),
    }));
    const live = [...wire, ...groups, ...quick].sort((a, b) => (b.time || 0) - (a.time || 0));
    const linked = new Set(live.map((x) => x.work?.id).filter(Boolean));
    const saved = scopedWorks()
      .filter((w) => !linked.has(w.id))
      .map((w) => ({
        id: w.id,
        work: w,
        title: w.title,
        time: w.saved,
        type: w.images.length === 1 ? '单图' : '组图',
        images: [w.cover, ...w.images.filter((img) => img !== w.cover)],
        meta: w.images.length + ' 张 · ' + w.category,
        open: () => detail(w),
      }));
    return [...live, ...saved];
  }
  function createWork() {
    shell.openDialog({
      title: '新建作品',
      body: `<div class="is-form">
      <input class="input" id="newTitle" maxlength="52" aria-label="作品名称" placeholder="作品名称">
      <div class="work-kinds">${[
        ['series', '组图', '逐张安排人物、服装、姿势和场景'],
        ['style', '风格画布', '组织取色、光影和质感参考'],
        ['wire', '连线画布', '拖放组件，组合多套搭配'],
        ['single', '单图', '从一张画面开始试拍'],
      ]
        .map(([key, name, desc]) => `<button data-create="${key}"><b>${name}</b><small>${desc}</small></button>`)
        .join('')}</div></div>`,
      foot: tag('quick', '快捷创作') + '<button data-close-dialog class="btn btn-secondary">取消</button>',
      onMount(body, foot) {
        bind(foot, { quick: () => navigate('generate') });
        body.querySelectorAll('[data-create]').forEach(
          (el) =>
            (el.onclick = () => {
              const type = el.dataset.create,
                title = body.querySelector('#newTitle').value.trim() || '新' + el.querySelector('b').textContent;
              if (type === 'wire') {
                const b = W.create();
                activate(b);
                b.title = title;
                A.persist();
                return navigate('wire');
              }
              CS.series.createWork(title, type);
            }),
        );
      },
    });
  }
  function stacks() {
    const byShot = new Map();
    const outputs = CS.shelf.outputs(W.create());
    for (const row of outputs) {
      const item = row.run.items[row.i];
      if (!byShot.has(item.id)) byShot.set(item.id, { id: item.id, versions: [] });
      const stack = byShot.get(item.id);
      row.time = item.versions[row.j].created || row.run.created || 0;
      stack.versions.push(row);
      if (!stack.main || (row.run === stack.main.run && row.j === item.version)) stack.main = row;
    }
    return [...byShot.values()].sort((a, b) => b.main.time - a.main.time);
  }
  function openShot(stack, initial = stack.main) {
    let row = initial;
    shell.openDialog({
      title: '生成记录 · ' + row.name,
      wide: true,
      body: '',
      foot: tag('ref', '用作参考') + tag('save', '存为素材') + tag('review', '返回审片', true),
      onMount(body, foot) {
        function draw() {
          const removed = row.run.removed?.has(row.run.items[row.i].id);
          foot.querySelector('[data-hub=review]').textContent = removed ? '恢复并审片' : '返回审片';
          body.innerHTML = `<div class="hub-detail"><div class="hub-image">${pic(row.imgs[0])}</div><aside>
          <small>${esc(row.run.draft.title)} · ${date(row.time)}${removed ? ' · 已移出组图' : ''}</small><h2>${esc(row.name)}</h2><p>${esc(row.source)} · ${esc(row.meta)}</p>
          <div class="hub-stack">${stack.versions.map((r, i) => `<button data-hv="${i}" aria-pressed="${r === row}">${pic(r.imgs[0])}<span>${esc(r.meta)}<small>${esc(r.source)}</small></span></button>`).join('')}</div>
          <div class="img-parts"></div><h4>本版参考</h4><div class="hub-refs">${row.r.refs.map((x) => pic(x.img)).join('')}</div>
          <div class="hub-actions">${tag('recipe', '查看配方')}${tag('dl', '下载本张')}</div></aside></div>`;
          CS.imageLinks.mount(body, CS.imageLinks.read(row.r));
          body.querySelectorAll('[data-hv]').forEach(
            (el) =>
              (el.onclick = () => {
                row = stack.versions[+el.dataset.hv];
                draw();
              }),
          );
          bind(body, { recipe: () => A.inspect([row.r]), dl: () => T.download(row.imgs[0], row.name) });
        }
        const ref = (save) => CS.pick.ref(row.imgs[0], row.name, save);
        draw();
        bind(foot, {
          ref: () => ref(false),
          save: () => ref(true),
          review: () => {
            const { run, i, j } = row;
            close();
            if (run.draft.series) return CS.series.openOutput(run, run.items[i], j);
            run.items[i].version = j;
            if (run.draft.wire) {
              if (run.canvasId) activate(W.create(), run.canvasId);
              CS.shelf.openRun(W.create(), run, i);
            } else A.openQuick(run, i);
          },
        });
      },
    });
  }
  const tabs = { recent: '我的作品', records: '生成记录', picks: '选片与定稿' };
  function heading(key) {
    return `<div class="hub-heading"><div><h1>创作台</h1></div>
    <div class="hub-actions">${tag('new', '＋ 新建作品', true)}</div></div>
    <div class="hub-nav">${Object.entries(tabs)
      .map(([k, l]) => `<button data-hub="${k}" aria-current="${key === k}">${l}</button>`)
      .join('')}<span></span>
    ${key === 'picks' ? '' : `<input type="search" class="input" placeholder="${key === 'records' ? '搜索画面、配方或关联 ID' : '搜索作品、风格或关联 ID'}">`}</div>`;
  }
  function bindHeading(root) {
    bind(root, {
      recent: () => navigate('recent'),
      records: () => navigate('records'),
      picks: () => CS.navigate('img-works'),
      new: createWork,
    });
  }
  const lists = new Map();
  function viewState(key, defaults = {}) {
    const id = key;
    if (!lists.has(id)) lists.set(id, { page: 0, size: 24, ...defaults });
    return lists.get(id);
  }
  // Page indexes are scoped to one filtered list. Selection and versions keep their own identifiers.
  function paginate(root, items, view, paint, compact = false) {
    const count = items.length,
      total = Math.max(1, Math.ceil(count / view.size));
    view.page = Math.max(0, Math.min(view.page, total - 1));
    const start = view.page * view.size;
    const button = (n, label, disable = false) =>
      `<button type="button" data-go="${n}" aria-current="${n === view.page && !disable}" ${disable ? 'disabled' : ''}>${label}</button>`;
    const pages = [];
    for (let i = 0; i < total; i++) {
      if (i !== 0 && i !== total - 1 && Math.abs(i - view.page) > 1) continue;
      if (pages.length && i - pages.at(-1) > 1) pages.push(-1);
      pages.push(i);
    }
    root.classList.add('cs-pages');
    root.hidden = compact ? total <= 1 : count === 0;
    root.innerHTML = `${
      compact
        ? ''
        : `<small>${start + 1}–${Math.min(start + view.size, count)} / ${count}</small>
      <select class="select" aria-label="每页数量">${[6, 12, 24, 48, 96].map((n) => `<option value="${n}" ${n === view.size ? 'selected' : ''}>${n} 项 / 页</option>`).join('')}</select>`
    }
      ${button(view.page - 1, '‹', view.page === 0)}${compact ? view.page + 1 + ' / ' + total : pages.map((i) => (i === -1 ? '…' : button(i, i + 1))).join('')}${button(view.page + 1, '›', view.page >= total - 1)}
      ${!compact && total > 5 ? `<label>跳至 <input type="number" min="1" max="${total}" value="${view.page + 1}" aria-label="跳至页码"> 页</label>` : ''}`;
    const jump = (n) => {
      view.page = n;
      paint();
    };
    root.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => jump(+el.dataset.go)));
    const size = root.querySelector('select'),
      input = root.querySelector('input');
    if (size)
      size.onchange = () => {
        view.size = +size.value;
        jump(0);
      };
    if (input) input.onchange = () => jump(Math.trunc(+input.value) - 1);
    return items.slice(start, start + view.size);
  }
  function home(root, key) {
    const history = key === 'records',
      list = history ? stacks() : recent();
    const view = viewState(key, { filter: '全部', query: '', size: history ? 24 : 12 });
    let filter = view.filter;
    const samples = [
      [
        '双人试装 · 城楼与花窗',
        '逐人换装 · 6 张',
        ['robe1', 'night0', 'bloom0'],
        () => CS.series.enter(CS.series.duo()),
      ],
      [
        '花间纪 · 东方式人像',
        '跨帖取色 · 6 张',
        ['bloom1', 'book1', 'night1'],
        () => CS.series.enter(CS.series.example()),
      ],
      [
        '暗河微光',
        '蓝绿暗调 · 2 张',
        ['river0', 'river1'],
        () => CS.series.fromCase(im.cases.find((x) => x.id === 'x-river')),
      ],
      [
        '松枝凝雪',
        '远近构图 · 2 张',
        ['pine0', 'pine1'],
        () => CS.series.fromCase(im.cases.find((x) => x.id === 'x-pine')),
      ],
    ];
    root.classList.add('hub-home', 'page-wide');
    root.innerHTML = `${heading(key)}
    <div class="hub-filter">${(history ? ['全部', '待审', '通过', '需修改'] : ['全部', '组图', '风格画布', '连线画布', '单图']).map((x) => `<button data-filter="${x}">${x}</button>`).join('')}<small></small></div>
    <div class="hub-scroll"><div class="hub-grid ${history ? 'hub-shots' : ''}"></div>
    ${history ? '' : `<div class="hub-sub"><h2>从图库开始</h2><small>@yueliangji62497</small></div><div class="hub-examples">${samples.map(([title, desc, files], i) => `<button data-example="${i}"><div>${files.map((x) => pic('assets/series/' + x + '.jpg')).join('')}</div><b>${title}</b><small>${desc}</small></button>`).join('')}</div>`}</div>`;
    const pager = document.createElement('div');
    root.append(pager);
    const search = root.querySelector('input'),
      grid = root.querySelector('.hub-grid');
    search.value = view.query;
    function draw() {
      const query = search.value.trim().toLowerCase();
      let rows = list.filter((x) => {
        if (!history)
          return (
            (filter === '全部' || filter === x.type) &&
            [x.title, x.meta, ...(x.work?.shots || []).flatMap((o) => CS.imageLinks.labels(CS.imageLinks.shot(o)))]
              .join(' ')
              .toLowerCase()
              .includes(query)
          );
        const r = x.main;
        const result = r.run.items[r.i].versions[r.j].review?.result || '待审';
        return (
          (filter === '全部' || filter === result || (filter === '需修改' && ['局修', '重做'].includes(result))) &&
          [r.name, r.run.draft.title, r.r.text, ...CS.imageLinks.labels(CS.imageLinks.read(r.r))]
            .join(' ')
            .toLowerCase()
            .includes(query)
        );
      });
      root
        .querySelectorAll('[data-filter]')
        .forEach((el) => el.setAttribute('aria-pressed', filter === el.dataset.filter));
      root.querySelector('.hub-filter small').textContent = history
        ? rows.length + ' 个画面 · ' + rows.reduce((n, x) => n + x.versions.length, 0) + ' 个版本'
        : rows.length + ' 件作品';
      view.filter = filter;
      view.query = search.value;
      rows = paginate(pager, rows, view, draw);
      root.querySelector('.hub-scroll').scrollTop = 0;
      for (const el of root.querySelectorAll('.hub-examples,.hub-sub'))
        el.hidden = !!query || view.page !== 0 || filter !== '全部';
      grid.innerHTML =
        rows
          .map((x, i) => {
            const r = x.main,
              photos = history ? r.imgs : x.images;
            const media = photos.slice(0, 3);
            const version = x.work && revisions(x.work).length;
            return `<div class="hub-entry"><button class="hub-card" data-entry="${i}"><div class="hub-montage m${media.length}">${media.map(pic).join('') || '<span>空白画布</span>'}
        <em>${history ? x.versions.length + ' 版' : x.type}</em></div>
        <div class="hub-info"><b>${esc(history ? r.name : x.title)}</b><small>${date(history ? r.time : x.time)}</small></div>
        <small>${esc(history ? r.run.draft.title + ' · ' + r.meta : x.meta)}</small></button>
        ${x.work ? `<button class="hub-saved" data-saved="${i}">${version ? '定稿 V' + version : '查看选片'} ›</button>` : ''}</div>`;
          })
          .join('') ||
        `<div class="hub-empty">${query || filter !== '全部' ? '没有匹配项' : history ? '还没有生成记录' : '从下方示例开始，或新建空白画布'}${history ? tag('go', '去创作') : ''}</div>`;
      grid.querySelectorAll('[data-entry]').forEach(
        (el) =>
          (el.onclick = () => {
            const row = rows[+el.dataset.entry];
            history ? openShot(row) : row.open();
          }),
      );
      grid.querySelectorAll('[data-saved]').forEach(
        (el) =>
          (el.onclick = () => {
            const work = rows[+el.dataset.saved].work;
            detail(work, revisions(work).length - 1);
          }),
      );
      bind(grid, { go: () => navigate('recent') });
    }
    bindHeading(root);
    root.querySelectorAll('[data-example]').forEach((el) => (el.onclick = samples[+el.dataset.example][3]));
    root.querySelectorAll('[data-filter]').forEach(
      (el) =>
        (el.onclick = () => {
          view.page = 0;
          filter = el.dataset.filter;
          draw();
        }),
    );
    search.oninput = () => {
      view.page = 0;
      draw();
    };
    draw();
  }
  for (const k of ['recent', 'records']) D.renderers[k] = (root) => home(root, k);

  // Releases never point to a mutable canvas. Only an explicit Save as creates a second work.
  const revisions = (w) => w.releases || (w.status === '定稿' ? [snapshot(w)] : []);
  function snapshot(w) {
    const { releases, ...rest } = w;
    return copy(rest);
  }
  function storeWork(next, source, fork = false) {
    const prev = !fork && byId(source.workId);
    const versions = prev ? [...revisions(prev)] : [];
    next.id = prev?.id || next.id;
    next.saved = Date.now();
    if (next.status === '定稿') {
      const prior = versions.at(-1);
      if (
        !prior ||
        prior.title !== next.title ||
        prior.cover !== next.cover ||
        JSON.stringify(prior.images) !== JSON.stringify(next.images) ||
        JSON.stringify(
          prior.shots?.map((o) => [o.version, (A.frame(o).recipe || o.recipe)?.text, CS.imageLinks.shot(o)]),
        ) !==
          JSON.stringify(
            next.shots?.map((o) => [o.version, (A.frame(o).recipe || o.recipe)?.text, CS.imageLinks.shot(o)]),
          )
      )
        versions.push(snapshot(next));
    }
    next.releases = versions;
    if (prev) im.works.splice(im.works.indexOf(prev), 1);
    im.works.unshift(next);
    source.workId = next.id;
    A.persist();
    return next;
  }

  // Reorder and remove references in a new working selection without mutating a release.
  function arrange(work, version, choice) {
    const ids = version.images.map((_, i) => i);
    let cover = coverIndex(version);
    const past = choice >= 0 && (work.status === '草稿' || choice !== revisions(work).length - 1);
    shell.openDialog({
      title: '编排选片 · ' + version.title,
      wide: true,
      body: '',
      foot: tag('back', '取消') + tag('new', '另存副本', past) + (past ? '' : tag('draft', '保存工作稿', true)),
      onMount(body, foot) {
        let moving;
        function draw() {
          body.innerHTML = `<div class="hub-order">${ids
            .map(
              (n, i) => `<div draggable="true" data-order="${i}">${pic(version.images[n])}
            <div class="hub-actions"><b>${pad(i)}</b><button data-cover ${cover === n ? 'disabled' : ''}>${cover === n ? '★ 封面' : '设封面'}</button><button data-cut ${ids.length < 2 ? 'disabled' : ''}>移出</button></div></div>`,
            )
            .join('')}</div>`;
          body.querySelectorAll('[data-order]').forEach((el) => {
            const i = +el.dataset.order;
            el.ondragstart = (e) => {
              moving = i;
              e.dataTransfer.setData('text/plain', String(i));
            };
            el.ondragover = (e) => e.preventDefault();
            el.ondrop = (e) => {
              e.preventDefault();
              if (moving == null) return;
              ids.splice(i, 0, ids.splice(moving, 1)[0]);
              moving = null;
              draw();
            };
            el.querySelector('[data-cover]').onclick = () => {
              cover = ids[i];
              draw();
            };
            el.querySelector('[data-cut]').onclick = () => {
              ids.splice(i, 1);
              if (!ids.includes(cover)) cover = ids[0];
              draw();
            };
          });
        }
        function commit(fork) {
          const w = snapshot(version);
          w.status = '草稿';
          w.cover = version.images[cover];
          w.images = ids.map((i) => version.images[i]);
          w.count = ids.length;
          w.kind = ids.length === 1 ? 'single' : 'set';
          if (w.shots) w.shots = ids.map((i) => w.shots[i]);
          const plan = w.draft?.seriesPlan;
          if (plan) {
            plan.cover = plan.rows[cover].id;
            plan.rows = ids.map((i) => plan.rows[i]);
            plan.active = plan.cover;
          }
          if (fork) {
            w.title += ' · 副本';
            w.id = 'iw-' + id();
          } else if (plan) {
            const live = im.series?.groups.find((g) => g.workId === work.id);
            if (live) {
              // Preserve the graph, unsaved shots, and removed history when editing a selection.
              const wasSelected = new Set(version.draft.seriesPlan.rows.map((r) => r.id));
              const kept = new Set(plan.rows.map((r) => r.id));
              const index = new Map(live.rows.map((r) => [r.id, r]));
              const removed = live.rows.filter((r) => wasSelected.has(r.id) && !kept.has(r.id));
              live.removed = [...(live.removed || []), ...removed.filter((r) => r.out)];
              live.rows = [
                ...plan.rows.map((r) => index.get(r.id)).filter(Boolean),
                ...live.rows.filter((r) => !wasSelected.has(r.id)),
              ];
              live.active = live.cover = plan.cover;
              live.updated = Date.now();
            }
          }
          storeWork(w, { workId: work.id }, fork);
          close();
          CS.render();
          detail(w);
        }
        bind(foot, { back: () => detail(work, choice), draft: () => commit(false), new: () => commit(true) });
        draw();
      },
    });
  }
  function collect(work) {
    const all = (im.albums ??= []);
    shell.openDialog({
      title: '加入收藏集',
      body: `<div class="is-form">
      ${all.map((x, i) => `<label><input type="checkbox" data-album="${i}" ${x.members.includes(work.id) ? 'checked' : ''}> ${esc(x.name)} · ${x.members.length} 件</label>`).join('')}
      <input class="input" id="hubAlbum" placeholder="新建收藏集" maxlength="48"></div>`,
      foot: '<button data-close-dialog class="btn btn-secondary">取消</button>' + tag('save', '保存', true),
      onMount(body, foot) {
        bind(foot, {
          save: () => {
            const name = body.querySelector('input#hubAlbum').value.trim();
            if (name && all.some((x) => x.name === name)) return shell.toast('收藏集已存在，直接勾选即可');
            body.querySelectorAll('[data-album]').forEach((e) => {
              const x = all[+e.dataset.album];
              x.members = x.members.filter((i) => i !== work.id);
              if (e.checked) x.members.push(work.id);
            });
            if (name) all.push({ id: id(), name, members: [work.id] });
            A.persist();
            close();
            CS.render();
            shell.toast('已保存收藏集');
          },
        });
      },
    });
  }
  function detail(work, start) {
    const releases = revisions(work);
    let choice = start ?? (work.status === '草稿' || !releases.length ? -1 : releases.length - 1);
    const model = () => (choice < 0 ? work : releases[choice]);
    let index = coverIndex(model());
    const linked = () => im.series?.groups.find((g) => g.workId === work.id);
    const isPast = () => choice >= 0 && (work.status === '草稿' || choice !== releases.length - 1);
    shell.openDialog({
      title: work.title,
      wide: true,
      body: '',
      foot: tag('download', '导出本版') + tag('copy', '另存副本') + tag('edit', '继续编辑', true),
      onMount(body, foot) {
        function draw() {
          const w = model(),
            n = w.images.length;
          foot.querySelector('[data-hub=edit]').textContent = isPast()
            ? '从此版新建'
            : linked()
              ? '回到画布'
              : '继续编辑';
          const rev = choice < 0 ? '工作稿' : '定稿 V' + (choice + 1);
          body.innerHTML = `<div class="hub-detail"><div class="hub-preview">
          <div class="hub-image">${pic(w.images[index])}<em>${pad(index)} / ${n}${w.cover === w.images[index] ? ' · 封面' : ''}</em></div>
          <div class="hub-film">${w.images.map((src, i) => `<button data-film="${i}" aria-pressed="${i === index}">${pic(src)}${src === w.cover ? '<i>★</i>' : ''}</button>`).join('')}</div></div>
          <aside><small>${esc(w.category)} · ${n} 张</small><h2>${esc(w.title)}</h2>
          <div class="hub-stack">${[...(work.status === '草稿' ? [-1] : []), ...releases.map((_, i) => i).reverse()]
            .map((v) => {
              const y = v < 0 ? work : releases[v];
              return `<button data-revwork="${v}" aria-pressed="${v === choice}">${pic(y.cover)}<span>${v < 0 ? '工作稿' : '定稿 V' + (v + 1)} · ${y.images.length} 张<small>${y.saved ? date(y.saved) : esc(y.updatedAt)}</small></span></button>`;
            })
            .join('')}</div>
          <div class="img-parts"></div><h4>${rev}　·　第 ${pad(index)} 张</h4><div class="hub-actions">${tag('ref', '用作参考')}${tag('style', '提取风格')}${tag('stash', '存为素材')}</div>
          <div class="hub-actions">${tag('dl', '下载本张')}${tag('film', '用作首帧')}${tag('reuse', '复用本张')}</div>
          <h4>整组操作</h4><div class="hub-actions">${tag('case', '存入图库', true)}${w.draft?.seriesPlan?.style?.files?.length ? tag('restoreStyle', '沿用原风格') : ''}
          ${tag('collect', '收藏集')}${tag('more', '更多')}</div>
          <div class="hub-actions" hidden data-morework>${tag('settings', '编辑标签')}${w.shots ? tag('recipe', '查看配方') : ''}${tag('arrange', '编排选片')}</div>
          </aside></div>`;
          CS.imageLinks.mount(body, CS.imageLinks.shot(w.shots?.[index]));
          body.querySelectorAll('[data-film]').forEach(
            (el) =>
              (el.onclick = () => {
                index = +el.dataset.film;
                draw();
              }),
          );
          body.querySelectorAll('[data-revwork]').forEach(
            (el) =>
              (el.onclick = () => {
                choice = +el.dataset.revwork;
                index = coverIndex(model());
                draw();
              }),
          );
          body
            .querySelector('[data-film][aria-pressed=true]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const source = w.images[index],
            label = w.title + ' · ' + rev + ' · ' + pad(index);
          bind(body, {
            collect: () => collect(work),
            more: () => {
              const menu = body.querySelector('[data-morework]');
              menu.hidden = !menu.hidden;
            },
            arrange: () => arrange(work, w, choice),
            dl: () => T.download(source, label),
            film: () => T.toVideo(w, index),
            case: () => CS.shelf.collectWork(work, w, choice),
            settings: () => CS.openImageWork(work),
            reuse: () => {
              close();
              T.reuse(w, index);
            },
            recipe: () => {
              const o = w.shots[index];
              A.inspect([A.frame(o).recipe || o.recipe]);
            },
            ref: () => CS.pick.ref(source, label),
            stash: () => CS.pick.ref(source, label, true),
            style: () => CS.pick.open({ tab: 'works', work, revision: choice, initial: index, role: 'style' }),
            restoreStyle: () => {
              close();
              CS.series.withStyle(w.draft.seriesPlan.style);
            },
          });
        }
        bind(foot, {
          download: () =>
            T.downloadOptions(
              model().images.map((src, i) => ({
                src,
                title: model().title + '-' + pad(i),
                workId: work.id,
                revision: choice < 0 ? 'draft' : choice + 1,
                shotId: model().shots?.[i]?.id,
                bindings: CS.imageLinks.shot(model().shots?.[i]),
              })),
            ),
          copy: () => {
            const w = snapshot(model());
            w.title += ' · 副本';
            w.status = '草稿';
            w.id = 'iw-' + id();
            im.works.unshift(w);
            im.activeAlbum = '';
            A.persist();
            close();
            CS.render();
            detail(w);
          },
          edit: () => {
            close();
            const source = model();
            if (isPast()) {
              T.reuse(source);
              return;
            }
            if (linked()) return CS.series.enter(linked());
            if (source.draft?.seriesPlan) CS.series.reopen(source, undefined, work.id);
            else if (source.draft?.wire) {
              W.reopen(source);
              const run = W.lastRun();
              if (run) run.workId = work.id;
              A.persist();
            } else if (source.shots) {
              T.reuse(source);
              A.batch.workId = work.id;
              A.persist();
            } else CS.series.fromImages(source, work.id);
          },
        });
        draw();
      },
    });
  }
  CS.hub = {
    viewState,
    paginate,
    heading,
    bindHeading,
    scopedWorks,
    byId,
    detail,
    storeWork,
    revisions,
    coverIndex,
    stacks,
    openShot,
    activate,
    startWire,
  };
})();
