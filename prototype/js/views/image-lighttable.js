(function () {
  'use strict';
  const { imageSession: A, imageEngine: E, wirePlan: W, desks: D, esc, shell, state } = CS;
  const frame = A.frame,
    pad = D.pad;
  const recipe = (o) => frame(o).recipe || o.recipe;
  const title = (o) => `${pad(o.recipe.order)} · ${recipe(o).name}`;
  const verdict = (o) => (frame(o).pending ? '待回传' : frame(o).review?.result || '待审');
  const valid = (o) => o.versions.map((v, i) => (v.pending ? -1 : i)).filter((i) => i >= 0);
  const icon = (p) =>
    `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
  const icons = {
    pop: icon('M10 5H4v15h15v-6M13 3h8v8M21 3 10 14'),
    fit: icon('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'),
    next: icon('M9 5l7 7-7 7'),
    prev: icon('M15 5l-7 7 7 7'),
    arrow: icon('M4 12h16m-6-6 6 6-6 6'),
    grid: icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'),
  };
  const button = (k, t, cls = '', disabled = false) =>
    `<button data-lt="${k}" class="${cls}" ${disabled ? 'disabled' : ''}>${t}</button>`;
  let viewer,
    frames = {},
    scope;
  function push() {
    if (viewer && !viewer.closed)
      viewer.postMessage({ topic: 'cs-proof', frames }, location.protocol === 'file:' ? '*' : location.origin);
  }
  window.addEventListener('message', (e) => {
    if (e.source === viewer && e.origin === location.origin && e.data === 'cs-viewer-ready') push();
  });
  function publish(o, latest = false) {
    if (!o || frame(o).pending) return;
    publishImage(frame(o).img, title(o) + ' · v' + (o.version + 1), frame(o).origin, latest);
  }
  function publishImage(img, label, source, latest = false) {
    if (scope !== A.space()) {
      scope = A.space();
      frames = {};
    }
    const info = { img, label, source };
    if (latest) frames.latest = info;
    else frames.selected = info;
    push();
  }
  function openViewer() {
    if (!frames.selected) return shell.toast('选择一张成图');
    if (!viewer || viewer.closed)
      viewer = window.open('viewer.html?v=947', '_blank', 'popup,width=1440,height=900,resizable=yes');
    if (!viewer) return shell.toast('请允许打开独立窗口');
    viewer.focus();
    push();
  }
  function ensure() {
    const b = W.create();
    if (CS.series?.focus || b.graph || b.last) return;
    const nodes = ['person', 'wear', 'pose', 'mix', 'result'].map((type, i) => ({
      id: 'n' + ++b.serial,
      type,
      ids: [...(W.defaults[type] || [])],
      off: [],
      each: i === 1 || i === 2 ? 2 : false,
      model: state.image.studio.model,
      prompt: W.prompt,
      mode: 'cross',
      active: 0,
      x: i < 3 ? 0 : i === 3 ? 365 : 750,
      y: i < 3 ? 223 * i : i === 3 ? 79 : 20,
    }));
    const m = nodes[3],
      links = nodes.slice(0, 3).map((n) => [n.id, m.id]);
    links.push([m.id, nodes[4].id]);
    b.graph = { nodes, links };
    const bank = W.catalog(b),
      items = [];
    for (const offset of [0, 3])
      for (const pose of W.defaults.pose) {
        const shot = {
          person: [...W.defaults.person],
          wear: W.defaults.wear.slice(offset, offset + 3),
          pose: [pose],
          style: [],
          scene: [],
        };
        const r = W.compile(m, shot, items.length, bank);
        items.push({ id: A.id(), recipe: r, picked: true, version: 0, versions: [W.sample(r)] });
      }
    b.last = m.id;
    b.runs[m.id] = {
      id: A.id(),
      branch: m.id,
      canvasId: b.canvasId,
      draft: {
        title: b.title,
        wire: structuredClone(b.graph),
        trialIndex: 0,
        model: m.model,
        ratio: '2:3',
        resolution: '2K',
        task: 'matrix',
      },
      items,
      created: Date.now(),
      active: 0,
    };
    A.persist();
  }
  const treatments = { silver: '雪窗银调', warm: '暖阳', dark: '低调光', grain: '胶片质感', lift: '提亮暗部' };
  async function adjust(img, key, amount) {
    const k = amount / 100;
    const config = {
      silver: {
        tone: ['#121724', '#283843', '#73838d', '#b0c1cc', '#f5fbff'],
        amount: 0.75 * k,
        contrast: 0.09 * k,
      },
      warm: { tone: ['#231e24', '#644437', '#a47a58', '#e2c19e', '#fff9e3'], amount: 0.74 * k, light: 10 * k },
      dark: { light: -33 * k, contrast: 0.26 * k },
      grain: { texture: 42 * k, contrast: 0.14 * k },
      lift: { light: 32 * k, contrast: -0.12 * k },
    };
    return E.process(img, config[key]);
  }
  function addVersion(o, img, origin, parent, details = {}) {
    const existing = o.versions.findIndex((v) => v.img === img);
    if (existing >= 0) {
      o.version = existing;
      shell.toast('已切换至相同版本');
    } else {
      const source = o.versions[parent];
      const r = structuredClone(source.recipe || o.recipe);
      r.correction = [r.correction, '本地调整 · ' + origin].filter(Boolean).join('\n');
      r.directive = CS.continuity.directive(r);
      D.compile(r);
      o.versions.push({ img, origin, parent, recipe: r, ...details });
      o.version = o.versions.length - 1;
      publish(o, true);
    }
    A.persist();
    publish(o);
  }
  function matrix(items, selected, visible = () => true, swap = false) {
    const system = new Map();
    for (const [i, item] of items.entries()) {
      const inputs = item.recipe.wireInputs;
      if (!inputs) continue;
      const k = JSON.stringify([inputs.person, inputs.style, inputs.scene]);
      if (!system.has(k)) system.set(k, { rows: new Map(), cols: new Map(), cells: new Map() });
      const pane = system.get(k),
        pair = swap ? ['pose', 'wear'] : ['wear', 'pose'];
      const axis = (key) => {
        const ref = item.recipe.refs
          .flatMap((x) => x.parts || [x])
          .find((r) => r.key === (key === 'wear' ? 'costume' : 'pose'));
        return [JSON.stringify(inputs[key]), ref?.name.split(' · ')[0] || '参考'];
      };
      const [row, rname] = axis(pair[0]),
        [col, cname] = axis(pair[1]);
      pane.rows.set(row, rname);
      pane.cols.set(col, cname);
      const key = JSON.stringify([row, col]);
      if (!pane.cells.has(key)) pane.cells.set(key, []);
      pane.cells.get(key).push({ i, item });
    }
    return [...system.values()]
      .map((pane, index) => {
        const columns = pane.cols.size;
        return `<div class="lt-matrix" style="--cols:${columns};--rows:${pane.rows.size}"><div class="lt-axis">${system.size > 1 ? `组 ${index + 1} · ` : ''}${swap ? '姿势 / 服装' : '服装 / 姿势'}</div>${[...pane.cols.values()].map((t) => `<strong>${esc(t)}</strong>`).join('')}${[
          ...pane.rows,
        ]
          .map(
            ([row, name]) =>
              `<strong>${esc(name)}</strong>` +
              [...pane.cols.keys()]
                .map((col) => {
                  const cells = pane.cells.get(JSON.stringify([row, col]));
                  if (!cells) return '<div class="lt-hole">未排镜</div>';
                  const shown = cells.filter((c) => visible(c.item));
                  if (!shown.length) return '<div class="lt-hole">已筛除</div>';
                  return `<div class="lt-cell">${shown.map(({ i, item }) => `<button data-shot="${i}" aria-pressed="${item === selected}" data-verdict="${verdict(item)}">${frame(item).pending ? '<span>待回传</span>' : `<img src="${esc(frame(item).img)}" alt="${esc(title(item))}">`}<label>${pad(item.recipe.order)}　v${item.version + 1}<em>${verdict(item)}</em></label></button>`).join('')}</div>`;
                })
                .join(''),
          )
          .join('')}</div>`;
      })
      .join('');
  }
  const prefs = new WeakMap();
  function openBoard(index) {
    if (index != null) A.choose(index);
    D.nav('board');
  }
  function intoWire(o, key) {
    CS.outputIntent = {
      img: frame(o).img,
      label: title(o) + ' · v' + (o.version + 1),
      id: o.id,
      parent: o.version,
      key,
    };
    D.nav('wire');
  }
  function remix(run, o, parent, kind) {
    const b = W.board(),
      prior = o.versions[parent],
      draft = structuredClone(run.draft);
    const r = prior.recipe || o.recipe;
    if (!draft.wire || !r.wireInputs) return shell.toast('该版本缺少连线配方');
    const shot = structuredClone(r.wireInputs);
    const bank = W.catalog(b),
      groups = new Map();
    for (const v of Object.values(bank)) {
      if (v.kind !== kind || v.snapshotOf) continue;
      const id = v.asset || v.id;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(v);
    }
    const rows = [...groups.values()].filter((set) => set.map((x) => x.id).join() !== shot[kind].join());
    let choice = 0;
    const name = kind === 'wear' ? '更换服装' : '更换姿势';
    const instruction =
      kind === 'wear'
        ? '仅替换服装，保留原始身份、动作及光线。'
        : '仅改变姿态，以新姿势参考为准。五官、服饰与光线保持不变。';
    shell.openDialog({
      title: name + ' · ' + title(o),
      wide: true,
      body: `<div class="lt-remix"><img src="${esc(prior.img)}" alt="来源版本"><section><p>${instruction}</p><div>${rows.map((row, i) => `<button data-option="${i}" aria-pressed="${i === 0}"><img src="${esc(row[0].img)}" alt=""><span>${esc(row[0].name)} · ${row.length} 张</span></button>`).join('') || '没有其他可用素材'}</div></section></div>`,
      foot: `<small class="is-space">新分支 · 1 镜 · 需回传</small><button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="ltRemix" ${rows.length ? '' : 'disabled'}>创建分支</button>`,
      onMount(body, f) {
        body.querySelectorAll('[data-option]').forEach(
          (el) =>
            (el.onclick = () => {
              choice = +el.dataset.option;
              body.querySelectorAll('[data-option]').forEach((v) => v.setAttribute('aria-pressed', v === el));
            }),
        );
        f.querySelector('#ltRemix').onclick = async (e) => {
          e.currentTarget.disabled = true;
          const snap = (item) => {
            const id = 'snapshot-' + A.id();
            b.uploads[id] = { ...structuredClone(item), id, snapshotOf: item.id };
            return id;
          };
          shot[kind] = rows[choice].map(snap);
          const id = snap({
            id: o.id,
            kind: 'scene',
            name: `母片 ${pad(r.order)} · v${parent + 1}`,
            img: prior.img,
            source: '成品画板',
            prompt: instruction,
          });
          shot.scene = [id, ...(shot.scene || [])];
          const g = draft.wire,
            m = g.nodes.find((n) => n.type === 'mix');
          if (!g.nodes.some((n) => n.type === 'scene')) {
            const base = g.nodes.find((n) => n.type === 'person');
            g.nodes.push({
              ...structuredClone(base),
              type: 'scene',
              id: 'parentScene',
              y: Math.max(...g.nodes.map((n) => n.y)) + 225,
            });
            g.links.push(['parentScene', m.id]);
          }
          m.prompt = [r.input.prompt, instruction].join('\n');
          m.notes = {};
          m.tickets = {};
          const next = W.compile(m, shot, 0, W.catalog(b));
          next.ticket = 'cs' + A.id().slice(0, 16);
          const output = await A.produce(next);
          draft.title = name + ' · ' + title(o);
          shell.closeDialog();
          W.reopen({ draft, shots: [output] }, 0);
        };
      },
    });
  }
  function continuation(o, run, parent, callback) {
    const actions = run.draft.series
      ? { series: '同风格续作', ref: '用作参考', pin: '放到画布' }
      : { wear: '更换服装', pose: '更换姿势', ...treatments, ref: '用作参考', fix: '局部修订' };
    shell.openDialog({
      title: '继续创作 · ' + title(o) + ' · v' + (parent + 1),
      body: `<div class="lt-choices">${Object.entries(actions)
        .map(([k, name]) => button(k, name + icons.arrow, 'lt-outline'))
        .join('')}</div>`,
      onMount(body) {
        body.querySelectorAll('[data-lt]').forEach(
          (el) =>
            (el.onclick = () => {
              shell.closeDialog();
              const key = el.dataset.lt;
              if (key === 'series') return CS.series.extendBoard(o);
              if (key === 'ref') return CS.shelf.asRef(o.versions[parent].img, title(o));
              if (['wear', 'pose'].includes(key)) return remix(run, o, parent, key);
              if (key === 'fix') return A.repair();
              callback(key);
            }),
        );
      },
    });
  }
  function versions(o) {
    return valid(o)
      .slice()
      .reverse()
      .map((j) => {
        const v = o.versions[j],
          prev = o.versions[v.parent];
        return `<button class="lt-version" data-version="${j}" aria-pressed="${o.version === j}"><img src="${esc(v.img)}" alt=""><span><b>v${j + 1}　${esc(v.origin)}</b><small>${prev ? '源自 v' + (v.parent + 1) : '原始版本'} · ${esc(v.review?.result || '待审')}</small></span>${j === o.version ? '✓' : ''}</button>`;
      })
      .join('');
  }
  function versionDialog(o) {
    shell.openDialog({
      title: '版本记录 · ' + pad(o.recipe.order),
      body: `<div class="lt-versions">${versions(o)}</div>`,
      onMount(body) {
        body.querySelectorAll('[data-version]').forEach(
          (el) =>
            (el.onclick = () => {
              o.version = +el.dataset.version;
              shell.closeDialog();
              A.persist();
              CS.render();
            }),
        );
      },
    });
  }

  D.renderers.board = (root) => {
    const { batch } = A,
      items = batch.items,
      b = W.board(),
      o = A.current(),
      v = frame(o),
      i = A.active;
    const eligible = items.map((item, n) => (frame(item).pending ? -1 : n)).filter((n) => n >= 0);
    if (!eligible.length) {
      root.innerHTML = `<div class="lt-hole"><h2>本批暂无成图</h2>${button('return', '去回传', 'btn btn-primary')}</div>`;
      root.querySelector('button').onclick = () => D.nav('review');
      return;
    }
    if (v.pending) {
      A.choose(eligible[0]);
      CS.render();
      return;
    }
    if (!prefs.has(batch)) prefs.set(batch, { layout: eligible.length > 1 ? 'pair' : 'solo', split: 50 });
    const p = prefs.get(batch);
    const alt =
      eligible.find((n) => n !== i && items[n].recipe.input.poseIds[0] === o.recipe.input.poseIds[0]) ??
      eligible.find((n) => n !== i) ??
      i;
    const locked = p.anchor && items[p.anchor.i]?.versions[p.anchor.j];
    const first = locked ? p.anchor : { i: alt, j: items[alt].version };
    const second = { i, j: o.version };
    const pair = locked ? [first, second] : [second, first];
    const modes = [
      ['solo', '单张'],
      ['pair', '并排'],
      ['wipe', '滑动'],
      ['four', '四格'],
      ['grid', '全组'],
    ];
    const multiple = ['four', 'grid'].includes(p.layout);
    const matrixView = p.layout === 'grid';
    const caption = ({ i, j }) => `${title(items[i])} · v${j + 1}`;
    const image = ({ i, j }) =>
      `<img class="lt-picture" draggable="false" src="${esc(items[i].versions[j].img)}" alt="${esc(caption({ i, j }))}">`;
    const pane = (pick, n) =>
      `<figure class="lt-pane" data-pane="${n}"><div class="lt-well">${image(pick)}</div>${pick.i === i && pick.j === o.version ? `<button class="lt-handle" title="拖出连线继续创作" aria-label="拖出连线继续创作">${icons.arrow}</button>` : ''}<figcaption><b>${p.layout === 'solo' ? '' : n === 0 ? 'A' : 'B'}</b>${esc(caption(pick))}${p.layout !== 'solo' && n === 0 ? button('anchor', locked ? '解除锁定' : '锁定 A', locked ? 'lt-active' : '') : ''}</figcaption></figure>`;
    let visible = eligible.slice(
      Math.floor(eligible.indexOf(i) / 4) * 4,
      Math.floor(eligible.indexOf(i) / 4) * 4 + 4,
    );
    const content = matrixView
      ? `<div class="lt-mosaic">${eligible.map((n) => `<button data-select="${n}" aria-pressed="${i === n}">${image({ i: n, j: items[n].version })}<span>${esc(title(items[n]))}</span></button>`).join('')}</div>`
      : p.layout === 'four'
        ? `<div class="lt-mosaic four">${visible.map((n) => `<button data-select="${n}" aria-pressed="${i === n}">${image({ i: n, j: items[n].version })}<span>${esc(title(items[n]))}</span></button>`).join('')}</div>`
        : p.layout === 'wipe'
          ? `<figure class="lt-pane"><div class="lt-well wipe" style="--cut:${p.split}%">${image(pair[1])}${image(pair[0])}<i></i><input type="range" min="0" max="100" value="${p.split}" aria-label="滑动对照"></div><figcaption>A　${esc(caption(pair[0]))}　 /　B　${esc(caption(pair[1]))}${button('anchor', locked ? '解除锁定' : '锁定 A')}</figcaption></figure>`
          : p.layout === 'solo'
            ? pane(second, 0)
            : pair.map(pane).join('');
    const strip = items
      .map(
        (it, n) =>
          `<button data-select="${n}" ${frame(it).pending ? 'disabled' : ''} aria-pressed="${i === n}" title="${esc(title(it))} · ${verdict(it)}">${frame(it).pending ? '待回传' : `<img src="${esc(frame(it).img)}" alt="">`}<span>${pad(it.recipe.order)}</span>${p.anchor?.i === n ? '<b>A</b>' : ''}</button>`,
      )
      .join('');
    root.classList.add('lt-board', 'page-canvas');
    root.innerHTML = `<header class="lt-head"><strong>${esc(batch.draft.title)}</strong><small>${eligible.length} 张</small><div class="lt-modes">${modes.map(([k, name]) => button(k, name, p.layout === k ? 'lt-active' : '', eligible.length === 1 && k === 'four')).join('')}</div>
 <div class="lt-actions">${button('fit', icons.fit + '适应')}${button('zoom', '100%')}${button('screen', '全屏')}${button('viewer', icons.pop + '独立窗口', 'lt-outline')}</div></header>
 <div class="lt-body"><div class="lt-stage"><div class="lt-display">${content}</div>
 <div class="lt-strip">${button('prev', icons.prev)}<div>${strip}</div>${button('next', icons.next)}</div></div>
 <aside><div class="lt-section"><div class="lt-row"><span>第 ${pad(o.recipe.order)} 镜</span><em data-verdict="${verdict(o)}">${verdict(o)}</em></div><h2>${esc(recipe(o).name)}</h2>
 <div class="lt-actions">${button('pass', '通过', verdict(o) === '通过' ? 'lt-active' : 'lt-outline')}${button('revise', '重做', verdict(o) === '重做' ? 'lt-active' : 'lt-outline')}${button('review', icons.grid + '矩阵审片', 'lt-outline')}</div></div>
 <div class="lt-section"><div class="lt-row"><strong>版本记录　${valid(o).length}</strong>${button('diff', '对比前版', '', valid(o).length < 2)}</div><div class="lt-versions">${versions(o)}</div></div>
 <div class="lt-section"><div class="img-parts"></div><div class="lt-row"><strong>本镜参考</strong>${button('recipe', '完整配方')}</div><div class="lt-refs">${recipe(
   o,
 )
   .refs.map((ref) => `<img src="${esc(ref.img)}" title="${esc(ref.name + ' · ' + ref.rule)}" alt="">`)
   .join('')}</div></div>
 <div class="lt-section lt-bottom"><div class="lt-actions">${button('download', CS.ICONS.download + '下载')}${button('ref', '用作参考')}${button('free', '自由摆放')}</div>${button('more', icons.arrow + '继续创作', 'lt-primary')}</div></aside></div>`;
    CS.imageLinks.mount(root, CS.imageLinks.read(recipe(o)));
    state.selection = {
      bindings: CS.imageLinks.read(recipe(o)),
      studio: 'image',
      spaceId: A.space(),
      nodeId: `img:${batch.id}:output-${o.id}`,
      role: 'output',
      assetId: o.id,
      version: o.version,
    };
    root.querySelector('.lt-display').dataset.studioNodeId = state.selection.nodeId;
    publish(o);
    const $ = (s) => root.querySelector(s);
    const controller = new AbortController();
    CS.disposeBoard = () => {
      controller.abort();
      CS.disposeBoard = null;
    };
    const draw = () => {
      A.persist();
      CS.render();
    };
    function select(n) {
      if (eligible.includes(n)) {
        A.choose(n);
        draw();
      }
    }
    function step(delta) {
      select(eligible[(eligible.indexOf(i) + delta + eligible.length) % eligible.length]);
    }
    function mark(result) {
      v.review = { issue: '局部瑕疵', note: '', ...v.review, result };
      draw();
    }
    function lock() {
      if (locked) delete p.anchor;
      else {
        p.anchor = second;
        if (alt !== i) A.choose(alt);
      }
      draw();
    }
    function diff() {
      const before = valid(o).filter((n) => n !== o.version);
      if (!before.length) return;
      p.anchor = { i, j: before.includes(v.parent) ? v.parent : before.at(-1) };
      p.layout = 'wipe';
      draw();
    }
    function more() {
      continuation(o, batch, o.version, (key) => intoWire(o, key));
    }
    let zoom = 1,
      pan = [0, 0];
    const stage = $('.lt-display');
    function transform() {
      root.querySelectorAll('.lt-picture').forEach((img) => {
        const well = img.parentElement;
        const ratio = Math.min(well.clientWidth / img.naturalWidth, well.clientHeight / img.naturalHeight);
        const z = zoom === 'actual' ? 1 / ratio : zoom;
        img.style.transform = `translate(${pan[0]}px,${pan[1]}px) scale(${z})`;
      });
    }
    function fit() {
      zoom = 1;
      pan = [0, 0];
      transform();
    }
    function actual() {
      if (multiple) {
        p.layout = 'solo';
        p.zoom = true;
        draw();
        return;
      }
      zoom = 'actual';
      pan = [0, 0];
      transform();
    }
    if (p.zoom) {
      delete p.zoom;
      actual();
    }
    root.querySelectorAll('.lt-picture').forEach((el) => (el.onload = transform));
    window.addEventListener('resize', transform, { signal: controller.signal });
    const handle = $('.lt-handle');
    if (handle) {
      handle.onclick = (e) => {
        if (!e.detail) more();
      };
      handle.onpointerdown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = handle.getBoundingClientRect(),
          x = rect.x + rect.width / 2,
          y = rect.y + rect.height / 2;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'lt-drag');
        root.append(svg);
        handle.setPointerCapture(e.pointerId);
        handle.onpointermove = (ev) =>
          (svg.innerHTML = `<path stroke="currentColor" stroke-width="3" fill="none" d="M ${x} ${y} C ${x + 70} ${y}, ${ev.clientX - 70} ${ev.clientY}, ${ev.clientX} ${ev.clientY}"/>`);
        handle.onlostpointercapture = () => {
          svg.remove();
          handle.onpointermove = null;
        };
        handle.onpointerup = () => {
          svg.remove();
          more();
        };
      };
    }
    const actions = {
      fit,
      zoom: actual,
      screen: () =>
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
      viewer: openViewer,
      prev: () => step(-1),
      next: () => step(1),
      anchor: lock,
      pass: () => mark('通过'),
      revise: () => mark('重做'),
      review: () => {
        CS.light.matrixRequested = true;
        D.nav('review');
      },
      diff,
      recipe: () => A.inspect([recipe(o)]),
      ref: () => CS.shelf.asRef(v.img, title(o)),
      free: () => intoWire(o, 'pin'),
      download: () => CS.imageTools.download(v.img, caption(second)),
      more,
    };
    root.querySelectorAll('[data-lt]').forEach(
      (el) =>
        (el.onclick = () => {
          const k = el.dataset.lt;
          if (actions[k]) actions[k]();
          else {
            p.layout = k;
            draw();
          }
        }),
    );
    root.querySelectorAll('[data-select]').forEach(
      (el) =>
        (el.onclick = (e) => {
          const n = +el.dataset.select;
          if (e.shiftKey) {
            p.anchor = { i: n, j: items[n].version };
            p.layout = 'pair';
            draw();
            return;
          }
          if (el.closest('.lt-mosaic')) p.layout = 'solo';
          select(n);
        }),
    );
    const activeThumb = $('.lt-strip [aria-pressed=true]');
    activeThumb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    root.querySelectorAll('[data-version]').forEach(
      (el) =>
        (el.onclick = () => {
          const j = +el.dataset.version;
          if (j !== o.version) {
            if (p.layout === 'wipe' || p.layout === 'pair') p.anchor = second;
            o.version = j;
            draw();
          }
        }),
    );
    const slider = $('.wipe input');
    if (slider)
      slider.oninput = () => {
        p.split = slider.value;
        slider.parentElement.style.setProperty('--cut', p.split + '%');
      };
    stage.ondblclick = (e) => {
      if (!multiple && !e.target.closest('button,input')) zoom === 1 ? actual() : fit();
    };
    stage.onwheel = (e) => {
      if (multiple) return;
      e.preventDefault();
      zoom = Math.max(1, Math.min(6, (zoom === 'actual' ? 2 : zoom) * Math.exp(-e.deltaY * 0.0014)));
      if (zoom === 1) pan = [0, 0];
      transform();
    };
    stage.onpointerdown = (e) => {
      if (multiple || zoom === 1 || e.target.closest('button,input')) return;
      const offset = [e.clientX - pan[0], e.clientY - pan[1]];
      stage.setPointerCapture(e.pointerId);
      stage.onpointermove = (ev) => {
        pan = [ev.clientX - offset[0], ev.clientY - offset[1]];
        transform();
      };
      stage.onlostpointercapture = () => (stage.onpointermove = null);
    };
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.target.closest('input,textarea,select') ||
          document.querySelector('.backdrop.open') ||
          e.metaKey ||
          e.ctrlKey
        )
          return;
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'Escape') fit();
      },
      { signal: controller.signal },
    );
  };
  CS.light = {
    remix,
    ensure,
    publish,
    publishImage,
    openViewer,
    versions,
    versionDialog,
    matrix,
    openBoard,
    adjust,
    addVersion,
    treatments,
    intoWire,
    icons,
  };
})();
