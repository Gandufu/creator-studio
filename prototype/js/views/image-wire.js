(function () {
  'use strict';
  const { state, esc, imageSession: A, wirePlan: W, desks: D } = CS;
  const cache = new WeakMap();
  let startComparison = new URLSearchParams(location.search).get('view') === 'prints';
  D.renderers.wire = (root) => {
    const board = W.create(),
      bank = W.catalog(board);
    root.id = 'wireStudio';
    root.classList.add('page-canvas');
    root.innerHTML = `<header><button id="sfToggle" class="outline">${CS.ICONS.folder} 图库</button><button class="outline" id="add">＋ 添加组件</button><button class="primary" id="sgOpen">组图编排</button><button id="layout">整理画布</button><div class="line"></div><button class="ic" id="undo" title="撤销" aria-label="撤销"></button><button class="ic" id="redo" title="重做" aria-label="重做"></button><div class="line"></div><input id="canvasName" maxlength="48" aria-label="画布名称" value="${esc(board.title)}"><div class="grow"></div><small id="state"></small><button id="showPrints">只看成品</button><button id="blank">空白画布</button><button class="outline" id="export">导出计划</button></header>
<aside id="sfDock"></aside><main id="plane"><button id="emptySeries" class="primary">＋ 空白组图</button><button id="startMix" class="outline">＋ 新建合成</button><button id="example" class="outline">雪窗模板</button><div id="world"><svg id="wires"></svg><div id="cards"></div></div></main>
<div class="toolbar" id="palette"></div>
<footer><span id="tip">拖动标题移动组件 · 从彩色圆点拉线 · 双击空白添加</span></footer>
<div id="scale"><button id="minus">−</button><button id="pct"></button><button id="plus">＋</button><div class="line"></div><button id="fit">适应画布</button></div>
<div id="menu" hidden></div><div id="note" role="status"></div><dialog></dialog><input type="file" accept="image/jpeg,image/webp,image/png" multiple hidden id="upload">
`;
    const $ = (q) => root.querySelector(q),
      plane = $('#plane'),
      world = $('#world'),
      cards = $('#cards'),
      wires = $('#wires'),
      menu = $('#menu'),
      dialog = $('dialog');
    const types = ['person', 'wear', 'pose', 'style', 'scene'],
      names = {
        person: '人像',
        wear: '服装',
        pose: '白模',
        style: '风格',
        scene: '场景',
        mix: '图像合成',
        result: '选片',
        print: '成图',
        edit: '版本',
      },
      hue = (k) => (types.includes(k) ? `var(--${k})` : 'var(--accent)');
    const drawings = {
      person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2q0-5 8-5t8 5v2',
      wear: 'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z',
      pose: 'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M4 8l8 2 8-2 M12 10v5l-5 6 M12 15l5 6',
      scene: 'M3 4h18v16H3zM3 17l5-6 4 4 3-3 6 6M15 8h1',
      style: 'M20 11a9 9 0 1 0-9 10q3 0 2-3t3-3q4 0 4-4 M6 11h.5M9 7h.5M14 7h.5M17 10h.5',
      mix: 'M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z M19 2v5M16.5 4.5h5 M19 16v6M16 19h6',
      result: 'M3 4h18v16H3z M3 17l6-6 5 5 3-3 4 4 M14 8h1',
      undo: 'M9 5L3 11l6 6 M3 11h11q7 0 7 8',
      redo: 'M15 5l6 6-6 6 M21 11H10q-7 0-7 8',
      theme: 'M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10',
      logo: 'M2 3h6v6H2zM16 15h6v6h-6zM8 6q5 0 5 6t3 6',
      fit: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
      more: 'M5 12h.4M12 12h.4M19 12h.4',
      del: 'M5 5l14 14M5 19L19 5',
      add: 'M12 4v16M4 12h16',
      download: 'M12 3v12M7 10l5 5 5-5M4 16v4h16v-4',
    };
    const ico = (k, w = 17) =>
      `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k === 'more' ? 3 : 1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${drawings[k]}"/></svg>`;

    for (const k of ['undo', 'redo']) $('#' + k).innerHTML = ico(k);
    const lib = {},
      titles = {},
      images = {};
    function list() {
      for (const k of types) lib[k] = [];
      for (const v of Object.values(bank)) {
        if (!v.snapshotOf && !v.transient) lib[v.kind].push(v.id);
        titles[v.id] = v.name;
        images[v.id] = v.img;
      }
    }
    list();

    // A library slot can be edited later. Keep its selected version with the board.
    function freezeAsset(id) {
      if (!/^(c-|pose-|wear-|scene-|s-)/.test(id)) return id;
      const item = bank[id];
      const key = 'snapshot-' + A.id();
      const snapshot = { ...structuredClone(item), id: key, snapshotOf: id };
      bank[key] = board.uploads[key] = snapshot;
      titles[key] = snapshot.name;
      images[key] = snapshot.img;
      return key;
    }

    $('#canvasName').onchange = (e) => {
      board.title = e.target.value.trim() || board.title;
      e.target.value = board.title;
      persist();
    };
    const groups = {
      person: ['同一人', '逐人试拍', '按套包'],
      wear: ['同一款', '按图试穿', '按套包'],
      pose: ['同一动作', '逐姿势', '按套包'],
      scene: ['同一场景', '逐场景'],
      style: ['混合参考', '逐风格'],
    };

    if (!cache.has(board)) cache.set(board, new Map());
    const stacks = cache.get(board);
    if (!stacks.has(board.canvasId)) stacks.set(board.canvasId, { undo: [], redo: [] });
    const { undo, redo } = stacks.get(board.canvasId);
    let sel = '',
      drag = null,
      pending = null,
      scale = 1,
      tx = 0,
      ty = 0,
      timer,
      uploadTo = '',
      pickSelection,
      graph = board.graph,
      write;
    const events = new AbortController();
    const listen = (name, fn) => window.addEventListener(name, fn, { signal: events.signal });
    function persist() {
      board.graph = graph;
      board.updated = Date.now();
      board.view = { ...(savedView || { scale, tx, ty }), w: plane.clientWidth, h: plane.clientHeight };
      clearTimeout(write);
      write = setTimeout(A.persist, 120);
    }
    const center = () => {
      const r = plane.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };

    const node = (id) => graph.nodes.find((n) => n.id === id),
      snap = () => structuredClone(graph),
      save = () => {
        undo.push(snap());
        if (undo.length > 40) undo.shift();
        redo.length = 0;
        $('#undo').disabled = false;
        $('#redo').disabled = true;
      };
    function tell(s) {
      clearTimeout(timer);
      $('#note').textContent = s;
      $('#note').className = 'on';
      timer = setTimeout(() => ($('#note').className = ''), 2350);
    }
    function make(type, x, y) {
      const n = {
        id: 'n' + ++board.serial,
        type,
        x,
        y,
        ids: [],
        model: state.image.studio.model,
        off: [],
        each: type === 'wear' || type === 'pose' ? 2 : false,
        mode: 'cross',
        active: 0,
        prompt: W.prompt,
      };
      graph.nodes.push(n);
      return n;
    }
    function link(a, b) {
      graph.links.push([a.id, b.id]);
    }
    const input = (n, k) => node(graph.links.find(([a, b]) => b === n.id && node(a).type === k)?.[0]);
    const pairs = (type) => (type === 'result' ? ['mix'] : type === 'mix' ? types : []);
    function setsFor(n, all = false) {
      const ids = n.ids.filter((id) => bank[id] && (all || !n.off.includes(id)));
      if (n.each === 2) {
        const grouped = new Map();
        for (const id of ids) {
          const key =
            n.type === 'pose' && bank[id].view
              ? JSON.stringify([bank[id].asset || id, bank[id].view])
              : bank[id].asset || id;
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(id);
        }
        return [...grouped.values()];
      }
      return n.each ? ids.map((id) => [id]) : ids.length ? [ids] : [];
    }
    const lockState = (m) => Object.fromEntries(types.filter((k) => input(m, k)?.locked).map((k) => [k, true]));
    function plan(m) {
      if (!m) return { size: 0, missing: ['合成'] };
      const sets = types.map((t) => {
        const n = input(m, t);
        if (!n) return [];
        return setsFor(n);
      });
      const missing = types.filter((k, i) => !sets[i].length && i === 0).map((t) => names[t]);
      const dims = sets.map((a) => a.length || 1),
        size = missing.length
          ? 0
          : m.mode === 'cross'
            ? dims.reduce((a, b) => a * b)
            : m.mode === 'pair'
              ? Math.max(...dims)
              : 1;
      const item = (i) =>
        Object.fromEntries(
          types.map((k, j) => {
            const count = dims[j];
            const next =
              m.mode === 'cross' ? Math.floor(i / dims.slice(j + 1).reduce((a, b) => a * b, 1)) % count : i % count;
            return [k, sets[j][next] || []];
          }),
        );
      return { sets, dims, size, missing, item };
    }

    function preview(m, z, i) {
      const r = W.compile(m, z.item(i), i, bank);
      const old = W.prior(board, m, r);
      if (old) {
        const v = A.frame(old);
        if (!v.pending) return { img: v.img, origin: v.review?.result || v.origin };
        return;
      }
      const v = W.sample(r);
      if (v && r.style) v.origin = '调色前';
      return v;
    }
    function recipes(m) {
      const z = plan(m);
      if (!z.size) {
        tell('还需连接 ' + z.missing.join('、'));
        return;
      }
      if (z.size > 48) {
        tell('每批最多 48 镜，请减少组合');
        return;
      }
      const tasks = Array.from({ length: z.size }, (_, i) =>
        W.compile({ ...m, locks: lockState(m) }, z.item(i), i, bank),
      );
      m.tickets ??= {};
      for (const r of tasks) {
        const key = JSON.stringify([r.wireInputs, r.text, r.input.model]);
        r.ticket = m.tickets[key] ??= 'cs' + A.id().slice(0, 16);
      }
      const error = D.check(tasks).find((v) => v.stop);
      if (error) {
        tell(error.message);
        return;
      }
      return tasks;
    }
    function inspect(m, i = 0) {
      const tasks = recipes(m);
      if (tasks) A.inspect(tasks, i);
    }
    let trialBranch = null;
    async function run(m, index, trial = false, destination = 'review') {
      const tasks = recipes(m);
      if (!tasks) return;
      root.inert = true;
      try {
        const trialRun = await W.review(board, m, tasks, index, root, graph, trial, destination);
        if (trialRun && destination === 'wire') {
          trialBranch = m.id;
          render();
        }
      } catch (e) {
        tell('组图准备失败，请检查素材后重试');
      } finally {
        root.inert = false;
      }
    }

    function showTrial(m, session) {
      root.querySelector('.ws-wire-preview')?.remove();
      const shot = session.items[session.active],
        v = A.frame(shot);
      const n = graph.nodes.find((n) => n.type === 'result' && input(n, 'mix') === m);
      const bar = n && document.getElementById(n.id)?.querySelector('.title');
      const box = document.createElement('aside');
      box.className = 'ws-wire-preview';
      box.innerHTML = `<div><b>${v.pending ? '等待回传' : session.remaining ? '试拍 ' + D.pad(shot.recipe.order) : '本批 ' + session.items.length + ' 张'}</b><button data-dismiss aria-label="关闭预览">×</button></div>
        ${bar || v.pending ? '' : `<img src="${esc(v.img)}" alt="试拍样片">`}
        <div><button class="outline" data-check>${v.pending ? '回传选片' : '详细审片'}</button>${session.remaining && !v.pending ? '<button class="primary" data-accept>通过并续拍</button>' : ''}</div>`;
      if (bar) {
        bar.querySelector('.grow').after(box);
        box.addEventListener('click', (e) => e.stopPropagation());
      } else root.append(box);
      box.querySelector('[data-dismiss]').onclick = () => {
        trialBranch = null;
        box.remove();
      };
      box.querySelector('[data-check]').onclick = () => CS.shelf.openRun(board, session);
      const accept = box.querySelector('[data-accept]');
      if (accept)
        accept.onclick = async () => {
          const next = node(m.id) && recipes(node(m.id));
          if (
            !next ||
            next.length !== session.remaining.length ||
            next.some((r, i) => !W.same(r, session.remaining[i]))
          )
            return tell('配方已修改，请重新试拍');
          root.inert = true;
          try {
            v.review = { ...v.review, result: '通过' };
            await W.finishTrial(session, true);
            if (!root.isConnected) return;
            render();
          } catch {
            tell('续拍失败，请重试');
          } finally {
            root.inert = false;
          }
        };
    }
    function schedule(m, idx) {
      const tasks = recipes(m);
      if (!tasks) return;
      let selected = Math.min(idx, tasks.length - 1);
      const changes = { ...m.notes };
      const key = (r) => JSON.stringify(r.wireInputs);
      shellDialog();
      function shellDialog() {
        CS.shell.openDialog({
          title: '出图计划 · ' + tasks.length + ' 镜',
          wide: true,
          body: `<div class="sf-plan"><div id="sfShots"></div><section id="sfLens"></section></div>`,
          foot: `<span class="is-space" id="sfEstimate"></span><button id="sfApply" class="btn btn-secondary">保存排镜</button><button id="sfAll" class="btn btn-secondary">整组送审</button><button id="sfTrial" class="btn btn-primary"></button>`,
          onMount(body, f) {
            function draw() {
              const lens = body.querySelector('#sfLens'),
                r = tasks[selected];
              lens.innerHTML = `<h3>第 ${D.pad(selected)} 镜</h3><p>${esc(r.name)}</p><div class="sf-reflist">${r.refs.map((x) => `<img title="${esc(x.name)}" src="${esc(x.img)}" alt="">`).join('')}</div>
              <label>本镜补充<textarea class="textarea" placeholder="仅调整这一镜…" rows="3" maxlength="500">${esc(changes[key(r)] || '')}</textarea></label>
              <small>${esc(m.model)} · ${r.input.ratio} · ${r.input.resolution}</small><p id="sfRunInfo"></p>`;
              lens.querySelector('textarea').oninput = (e) => {
                changes[key(r)] = e.target.value;
                update();
              };
              update();
            }
            function update() {
              const rows = tasks.map((t, i) => W.compile({ ...m, notes: changes }, t.wireInputs, i, bank));
              let keep = 0;
              body.querySelector('#sfShots').innerHTML = rows
                .map((r, i) => {
                  const old = W.prior(board, m, r),
                    v = old && A.frame(old);
                  const ready = v && !v.pending,
                    local = W.sample(r);
                  if (ready) keep++;
                  const status = ready ? v.review?.result || '沿用' : local ? '本地样片' : '需回传';
                  return `<button class="sf-shot" data-plan-shot="${i}" aria-pressed="${selected === i}"><div>${
                    ready
                      ? `<img src="${esc(v.img)}" alt="">`
                      : ['wear', 'pose', 'person']
                          .filter((k) => r.wireInputs[k]?.length)
                          .slice(0, 2)
                          .map((k) => `<img src="${esc(images[r.wireInputs[k][0]])}" alt="">`)
                          .join('')
                  }</div><span>${D.pad(i)} · ${esc(r.name)}</span><small>${status}${changes[key(r)] ? ' · 已调整' : ''}</small></button>`;
                })
                .join('');
              body.querySelectorAll('[data-plan-shot]').forEach(
                (el) =>
                  (el.onclick = () => {
                    selected = +el.dataset.planShot;
                    draw();
                  }),
              );
              const old = W.prior(board, m, rows[selected]);
              body.querySelector('#sfRunInfo').textContent =
                old && !A.frame(old).pending
                  ? '沿用已有版本'
                  : W.sample(rows[selected])
                    ? '本地样片 · 不计费'
                    : '暂无样片，导出任务包后按镜回传';
              f.querySelector('#sfTrial').textContent = '试拍 ' + D.pad(selected);
              f.querySelector('#sfEstimate').textContent = `沿用 ${keep} 镜 · 新增 ${rows.length - keep} 镜`;
            }
            function accept() {
              save();
              m.notes = changes;
              const result = graph.nodes.find((n) => n.type === 'result' && input(n, 'mix') === m);
              if (result) result.active = selected;
              CS.shell.closeDialog();
              render();
            }
            f.querySelector('#sfApply').onclick = accept;
            f.querySelector('#sfAll').onclick = () => {
              accept();
              run(m, selected);
            };
            f.querySelector('#sfTrial').onclick = () => {
              accept();
              run(m, selected, tasks.length > 1, 'wire');
            };
            draw();
          },
        });
      }
    }
    const light = CS.light;
    function output(n) {
      if (n.type === 'print' || n.type === 'edit') return n.img ? n : null;
      const m = input(n, 'mix'),
        z = plan(m);
      if (!z.size) return;
      const r = W.compile(m, z.item(n.active), n.active, bank);
      const o = W.prior(board, m, r);
      const v = o ? A.frame(o) : W.sample(r);
      if (!v || v.pending) return;
      return { img: v.img, label: D.pad(n.active) + ' · ' + r.name, parent: o?.version || 0, shotId: o?.id, r };
    }
    function targetRun(data) {
      const runs = [
        board.runs[board.last],
        ...Object.values(board.runs),
        ...(board.past || []),
        ...Object.values(state.image.quickRuns || {}),
      ];
      for (const run of runs) {
        const item = run?.items.find(
          (o) => (!data.shotId || o.id === data.shotId) && o.versions.some((v) => v.img === data.img && !v.pending),
        );
        if (item) return { run, item, parent: item.versions.findIndex((v) => v.img === data.img) };
      }
    }
    function registerPreview(n, data) {
      if (!data || data.shotId || n.type !== 'result') return;
      const m = input(n, 'mix'),
        tasks = recipes(m);
      if (!tasks) return;
      const ids = new Set([n.id, m.id, ...graph.links.filter((l) => l[1] === m.id).map((l) => l[0])]);
      const wire = structuredClone({
        nodes: graph.nodes.filter((o) => ids.has(o.id)),
        links: graph.links.filter((l) => l.every((id) => ids.has(id))),
      });
      const items = tasks.map((recipe) => {
        const existing = W.prior(board, m, recipe);
        if (existing) {
          const prev = structuredClone(existing);
          prev.recipe.order = recipe.order;
          for (const v of prev.versions) if (v.recipe) v.recipe.order = recipe.order;
          return prev;
        }
        const v = W.sample(recipe);
        if (v && recipe.style) v.origin = '调色前';
        return {
          id: A.id(),
          version: 0,
          picked: !!v,
          recipe,
          versions: [v || { img: recipe.refs[0].img, pending: true, origin: '待回传' }],
        };
      });
      W.keepRun(board, m, {
        id: A.id(),
        branch: m.id,
        created: Date.now(),
        active: n.active,
        draft: { wire, title: board.title, model: m.model, trialIndex: n.active, ratio: '2:3', resolution: '2K' },
        items,
      });
      data.shotId = items[n.active].id;
      A.persist();
      shelf.draw();
    }
    function derivative(src, key, pos) {
      const data = output(src);
      if (!data) return tell('先选择成图');
      registerPreview(src, data);
      if (['wear', 'pose'].includes(key)) {
        const found = targetRun(data);
        if (!found) {
          tell('打开成品画板后选择换装或姿势');
          return;
        }
        return light.remix(found.run, found.item, found.parent, key);
      }
      if (key === 'ref') return CS.shelf.asRef(data.img, data.label);
      if (key === 'download') return CS.imageTools.download(data.img, data.label);
      if (savedView) focusPrints(false);
      save();
      const target = targetRun(data);
      const x = Math.max(pos?.[0] || 0, src.x + 410);
      let y = pos ? pos[1] - 200 : src.y + 50;
      while (graph.nodes.some((o) => Math.abs(o.x - x) < 325 && Math.abs(o.y - y) < 520)) y += 525;
      const n = make('edit', x, y);
      n.base = {
        img: data.img,
        label: data.label.replace(/ · v[0-9]+$/, ''),
        shotId: target?.item.id,
        parent: target?.parent || 0,
        recipe: data.r,
      };
      n.key = key;
      n.amount = 68;
      link(src, n);
      sel = n.id;
      render();
      fit({ ids: [src.id, n.id] });
    }
    function choices(src, x, y, pos) {
      pop(
        x,
        y,
        '<label>从这张图继续</label>' +
          Object.entries({
            ...(src.type === 'result' || targetRun(output(src) || {})?.run.draft.wire
              ? { wear: '更换服装', pose: '更换姿势' }
              : {}),
            ...light.treatments,
            ref: '用作参考',
            download: '下载原图',
          })
            .map(([k, v]) => `<button value="${k}">${v}</button>`)
            .join(''),
        (v) => derivative(src, v, pos),
      );
    }
    function editCard(n) {
      const src = graph.links.find((l) => l[1] === n.id);
      return `<div class="title">${ico('mix')}<b>${light.treatments[n.key]}</b><div class="grow"></div><button class="ic" data-btn="unpin" title="移除">${ico('del')}</button></div>
      ${src ? port(n, 'in', node(src[0]).type, 215) : ''}${n.img ? port(n, 'out', 'edit', 215) : ''}
      <div class="lt-edit"><img src="${esc(n.img || n.base.img)}" alt="调整预览"><small>${esc(n.base.label)} · v${n.base.parent + 1}</small>
      <label>强度 <input type="range" min="1" max="100" data-strength value="${n.amount}"><output>${n.amount}%</output></label>
      <div>${n.img ? `<button data-btn="versionBoard">查看版本</button>` : '<span>本地预览</span>'}<button class="primary" data-btn="applyEdit" ${n.img ? 'disabled' : ''}>${n.img ? '已存 v' + (n.parent + 1) : '保存新版'}</button></div></div>`;
    }
    async function refreshEdit(n) {
      const current = $('#' + n.id);
      if (!current) return;
      const amount = n.amount,
        button = current.querySelector('[data-btn=applyEdit]');
      button.disabled = true;
      try {
        const img = await light.adjust(n.base.img, n.key, amount);
        if (!current.isConnected || n.amount !== amount) return;
        current.querySelector('.lt-edit img').src = img;
        button.disabled = false;
        button.textContent = '保存新版';
      } catch {
        tell('预览失败，请重新调整');
      }
    }
    function commitEdit(n) {
      let target = targetRun(n.base);
      if (!target) return tell('请先将原片送审入库');
      const { run, item, parent } = target;
      const img = $('#' + n.id + ' .lt-edit img').src;
      light.addVersion(item, img, light.treatments[n.key] + ' ' + n.amount + '%', parent, {
        treatment: n.key,
        amount: n.amount,
      });
      n.img = img;
      n.shotId = item.id;
      n.parent = item.version;
      n.label = n.base.label + ' · ' + light.treatments[n.key];
      if (board.runs[run.branch] === run) {
        board.last = run.branch;
        run.active = run.items.indexOf(item);
      }
      board.shelfTab = 'outputs';
      shelf.draw();
      render();
      tell('已记录 · v' + (item.version + 1));
    }
    CS.boardFromWire = () => {
      const out =
        graph.nodes.find((o) => o.id === sel && o.type === 'result') ||
        graph.nodes.find((o) => o.type === 'result' && input(o, 'mix')?.id === board.last) ||
        graph.nodes.find((o) => o.type === 'result' && input(o, 'mix'));
      const m = out && input(out, 'mix');
      if (m && plan(m).size && !board.runs[m.id]) return run(m, out.active, false, 'board');
      if (m && board.runs[m.id]) {
        board.last = m.id;
        const run = board.runs[m.id],
          i = run.items.findIndex((o) => o.recipe.order === out.active);
        if (i >= 0) run.active = i;
      }
      state.desk = 'board';
      CS.render();
    };
    function port(n, side, role, top) {
      const on = side === 'out' ? graph.links.some((v) => v[0] === n.id) : !!input(n, role);
      return `<button class="socket ${side} ${on ? '' : 'blank'}" data-side="${side}" data-role="${role}" title="${names[role]}${side === 'in' ? '输入' : '输出'}" aria-label="${names[role]}${side === 'in' ? '输入' : '输出'}" style="top:${top}px;--h:${hue(role)}"></button>`;
    }
    const topBar = (n) =>
      `<div class="title">${ico(n.type, 18)}<span>${names[n.type]}</span>${types.includes(n.type) ? `<small>${n.ids.length - n.off.length} / ${n.ids.length}</small>${CS.atlas.lock(n.locked, 'data-btn="lock"')}` : ''}<div class="grow"></div>${n.type === 'mix' ? '<small class="tip">配方</small>' : ''}${n.type === 'result' ? '<button data-btn="openBoard" class="tip">成品画板 ↗</button>' : ''}<button class="ic" title="组件菜单" data-btn="more">${ico('more')}</button></div>`;
    function source(n) {
      const k = n.type;
      const pictures = n.each === 2 ? setsFor(n, true) : n.ids.map((id) => [id]);
      return (
        topBar(n) +
        `<div class="photos">${
          pictures
            .map((set) => {
              const id = set.find((v) => !n.off.includes(v)) || set[0],
                i = n.ids.indexOf(id);
              return `<button data-toggle="${i}" draggable="true" aria-pressed="${!n.off.includes(id)}" class="${n.off.includes(id) ? 'off' : ''}" title="${esc(titles[id])}"><img alt="" src="${esc(images[id])}" draggable="false" data-id="${esc(id)}" data-fit="${k}">${set.length > 1 ? `<span class="sf-pack-count">${set.length} 视图</span>` : ''}<i>${n.off.includes(id) ? '' : '✓'}</i></button>`;
            })
            .join('') || '<button class="empty" data-btn="pick">＋ 选择素材</button>'
        }</div>
 <div class="under"><select data-group aria-label="分组方式" ${n.locked ? 'disabled' : ''}>${groups[k].map((v, i) => `<option value="${i}" ${i === +n.each ? 'selected' : ''}>${v}</option>`).join('')}</select><div class="grow"></div>${['wear', 'pose'].includes(k) && !n.locked ? `<button data-btn="match" title="智能匹配">匹配</button>` : ''}<button data-btn="pick" ${n.locked ? 'disabled' : ''}>选材</button><button data-btn="upload" ${n.locked ? 'disabled' : ''} title="添加本地图片" class="ic">${ico('add')}</button></div>${port(n, 'out', k, 94)}`
      );
    }
    function mix(n) {
      const z = plan(n);
      return (
        topBar(n) +
        `<div class="ports">${types
          .map((k, i) => {
            const a = input(n, k);
            return `<div class="port" style="--h:${hue(k)}"><span class="tag">${ico(k, 16)}</span><b>${names[k]}</b><div class="grow"></div>${a ? `<button class="meta" data-edit="${k}">${a.ids.length > a.off.length ? (a.each === 2 ? setsFor(a).length + ' 组 · ' + (a.ids.length - a.off.length) + ' 张' : a.ids.length - a.off.length + ' 张 · ' + groups[k][+a.each]) : '选材 ＋'}</button><button class="ic" title="断开${names[k]}" data-unlink="${k}">${ico('del', 13)}</button>` : `<button class="pick" data-connect="${k}">${i ? '可选' : '接入'} ＋</button>`}</div>`;
          })
          .join('')}</div>
 ${types.map((k, i) => port(n, 'in', k, 82 + i * 40)).join('')}${port(n, 'out', 'mix', 224)}
 <div class="modes">${[
   ['cross', '全组合'],
   ['pair', '顺序配对'],
   ['one', '单张'],
 ]
   .map(
     ([k, v]) =>
       `<button class="${n.mode === k ? 'on' : ''}" data-mode="${k}" title="${k === 'pair' ? '较短的一组从头循环' : v}">${v}</button>`,
   )
   .join('')}</div>
 <div class="calc">${
   z.missing.length
     ? '缺少 ' + z.missing.join('、')
     : n.mode === 'pair'
       ? '按顺序循环搭配'
       : n.mode === 'one'
         ? '各取首项'
         : z.dims
             .map((d, i) => (z.sets[i].length ? d + [' 人', ' 款', ' 姿势', ' 风格', ' 场景'][i] : ''))
             .filter(Boolean)
             .join(' × ')
 }<b>${z.size} 张</b></div>
 <div class="prompt"><textarea placeholder="描述画面、光线和细节…" maxlength="1600" aria-label="创作描述">${esc(n.prompt)}</textarea></div><div class="commands"><button class="outline" data-btn="series">编组</button><button class="outline" data-btn="plan" ${z.size && z.size <= 48 ? '' : 'disabled'}>看配方</button><button class="primary" data-btn="review" ${z.size && z.size <= 48 ? '' : 'disabled'}>${z.size > 48 ? '上限 48 镜' : '排镜试拍'} ${ico('result', 15)}</button></div>`
      );
    }

    function result(n) {
      const m = input(n, 'mix'),
        z = plan(m);
      n.active = Math.min(n.active, Math.max(z.size - 1, 0));
      const i = n.active,
        current = z.size && z.item(i),
        photo = current && preview(m, z, i);
      const start = Math.floor(i / 6) * 6;
      const thumbs = Array.from({ length: Math.min(6, z.size - start) }, (_, j) => {
        const id = start + j,
          shot = z.item(id),
          v = preview(m, z, id);
        return `<button data-shot="${id}" class="${id === i ? 'on' : ''}" title="${esc([...shot.person, ...shot.wear, ...shot.pose].map((k) => titles[k]).join(' · '))}">${v ? `<img src="${esc(v.img)}" alt="第 ${id + 1} 镜">` : id + 1}</button>`;
      }).join('');
      const changed =
        z.size && z.size <= 48 && board.runs[m.id]
          ? Array.from({ length: z.size }, (_, j) => W.prior(board, m, W.compile(m, z.item(j), j, bank))).filter(
              Boolean,
            ).length
          : null;
      const footer =
        changed === null
          ? ''
          : changed && changed < z.size
            ? `<button class="delta" data-btn="delta" title="只打包改动的镜头">改动 ${z.size - changed} 镜</button>`
            : `<small>沿用 ${changed} 镜</small>`;
      return (
        topBar(n) +
        port(n, 'in', 'mix', 283) +
        (photo
          ? port(n, 'out', 'result', 250) + '<button class="lt-pull" data-btn="pull">拉线续作 ↗</button>'
          : '') +
        `<button class="frame" draggable="${!!photo}" data-btn="${photo ? 'zoom' : 'plan'}" ${!z.size ? 'disabled' : ''}>${photo ? `<img alt="当前样片" src="${esc(photo.img)}"><span class="mark">${esc(photo.origin)} · ${esc([titles[current.wear[0]]?.split(' · ')[0], titles[current.pose[0]]].filter(Boolean).join(' · ') || titles[current.person[0]])}</span>` : `<div class="empty-msg">${ico('result', 27)}${z.size ? '待回传 · 查看配方' : '待连接 ' + z.missing.join('、')}</div>`}</button>
 <div class="thumbs">${thumbs}</div><div class="under"><button data-next="-1" ${!z.size ? 'disabled' : ''}>←</button><span>${z.size ? i + 1 : 0} / ${z.size}</span><button data-next="1" ${!z.size ? 'disabled' : ''}>→</button><div class="grow"></div>${photo ? '<button data-btn="pin" class="pin-btn">放到画布</button>' : ''}${footer}<button data-btn="pack" ${!z.size || z.size > 48 ? 'disabled' : ''}>任务包</button></div>`
      );
    }

    const pins = () => graph.nodes.filter((o) => o.type === 'print');
    let savedView;
    function focusPrints(on) {
      if (on && !pins().length) return tell('先从选片或生成记录放入图片');
      if (on && !savedView) savedView = { tx, ty, scale };
      root.classList.toggle('print-only', on);
      $('#showPrints').textContent = on ? '返回连线' : `只看成品 ${pins().length}`;
      if (on) fit({ ids: pins().map((n) => n.id) });
      else if (savedView) {
        ({ tx, ty, scale } = savedView);
        savedView = null;
        transform();
      }
    }
    function pin(img, label, position) {
      if (!img) return;
      save();
      const list = pins(),
        col = list.length % 3,
        row = Math.floor(list.length / 3);
      const x = position
        ? position[0] - 148
        : Math.max(1160, ...graph.nodes.filter((v) => v.type !== 'print').map((v) => v.x + 400)) + col * 330;
      const y = position ? position[1] - 200 : row * 545;
      const n = make('print', x, y);
      n.img = img;
      n.label = label;
      sel = n.id;
      render();
      if (!position || savedView) focusPrints(true);
    }
    function printCard(n) {
      return (
        port(n, 'out', 'print', 215) +
        `<div class="title">${ico('result')}<b title="${esc(n.label)}">${esc(n.label)}</b><div class="grow"></div><button data-btn="unpin" class="ic" title="移出画布">${ico('del')}</button></div>
        <button class="pinned-image" data-btn="zoom"><img src="${esc(n.img)}" draggable="false" alt="成品大图"></button>
        <div class="under"><button data-btn="downloadPin">下载</button><div class="grow"></div><button data-btn="refPin">用作参考</button></div>`
      );
    }
    function comparePrints() {
      if (savedView || pins().length) return focusPrints(!savedView);
      const out = graph.nodes.find((n) => n.type === 'result' && input(n, 'mix'));
      if (!out) return tell('从生成记录拖入一张图片');
      const m = input(out, 'mix'),
        z = plan(m),
        current = out.active;
      const v = z.size && preview(m, z, current);
      if (!v) return tell('本镜待回传，先选择有成图的镜头');
      const shot = z.item(current);
      const match = Array.from({ length: Math.min(z.size, 48) }, (_, i) => i).find((i) => {
        const r = z.item(i);
        return (
          i !== current &&
          ['person', 'pose', 'style', 'scene'].every((k) => r[k].join() === shot[k].join()) &&
          preview(m, z, i)
        );
      });
      registerPreview(out, output(out));
      pin(v.img, board.title + ' · ' + D.pad(current));
      if (match !== undefined) pin(preview(m, z, match).img, board.title + ' · ' + D.pad(match));
    }
    $('#showPrints').onclick = comparePrints;
    $('#sgOpen').onclick = () => {
      const selected = node(sel);
      const mix =
        selected?.type === 'mix'
          ? selected
          : selected?.type === 'result'
            ? input(selected, 'mix')
            : graph.nodes.find((m) => m.type === 'mix' && types.some((k) => input(m, k) === selected && selected)) ||
              graph.nodes.filter((n) => n.type === 'mix').at(-1);
      if (!mix) return CS.series.blank();
      return CS.series.fromMix(mix, plan(mix), bank, lockState(mix));
    };
    function worldPoint(x, y) {
      const r = plane.getBoundingClientRect();
      return [(x - r.x - tx) / scale, (y - r.y - ty) / scale];
    }
    function transform() {
      persist();
      world.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
      $('#pct').textContent = Math.round(scale * 100) + '%';
      plane.style.backgroundPosition = `${tx}px ${ty}px`;
    }
    function fit(focus) {
      if (savedView) focus = { ids: pins().map((n) => n.id) };
      const rects = graph.nodes
        .filter((n) => !focus?.ids || focus.ids.includes(n.id))
        .map((n) => [n.x, n.y, n.x + $('#' + n.id).offsetWidth, n.y + $('#' + n.id).offsetHeight]);
      if (!rects.length) {
        scale = 1;
        tx = 0;
        ty = 0;
        transform();
        return;
      }
      const min = (i) => Math.min(...rects.map((r) => r[i])),
        max = (i) => Math.max(...rects.map((r) => r[i]));
      const w = max(2) - min(0),
        h = max(3) - min(1);
      scale = Math.max(0.12, Math.min(1.65, (plane.clientWidth - 64) / w, (plane.clientHeight - 96) / h));
      tx = (plane.clientWidth - w * scale) / 2 - min(0) * scale;
      ty = 24 + (plane.clientHeight - 96 - h * scale) / 2 - min(1) * scale;
      transform();
    }
    function point(id, side, role) {
      const socket = $('#' + id + ` .${side}[data-role="${role}"]`);
      if (!socket) {
        const n = node(id);
        return [n.x + 300, n.y + 220];
      }
      const r = socket.getBoundingClientRect();
      return worldPoint(r.x + r.width / 2, r.y + r.height / 2);
    }
    function path(a, b) {
      const d = Math.max(65, Math.abs(a[0] - b[0]) * 0.48);
      return `M${a} C${a[0] + d},${a[1]} ${b[0] - d},${b[1]} ${b}`;
    }
    function lines() {
      wires.innerHTML = graph.links
        .map(([a, b], i) => {
          const t = node(a).type,
            A = point(a, 'out', t),
            B = point(b, 'in', t),
            p = path(A, B);
          return `<g class="wire" data-link="${i}"><path d="${p}" class="hit"/><path d="${p}" stroke="${hue(t)}" class="curve"/><g class="cut" transform="translate(${(A[0] + B[0]) / 2} ${(A[1] + B[1]) / 2})"><circle r="11"/><path d="M-4-4L4 4M-4 4L4-4"/></g></g>`;
        })
        .join('');
      if (pending) {
        const a = point(pending.id, pending.side, pending.role),
          b = pending.xy || a;
        wires.innerHTML += `<path class="curve" stroke-dasharray="6 5" stroke="${hue(pending.role)}" d="${pending.side === 'out' ? path(a, b) : path(b, a)}"/>`;
      }
    }
    function render() {
      root.querySelector('.ws-wire-preview')?.remove();
      pending = null;
      $('#tip').textContent = '拖动标题移动组件 · 从彩色圆点拉线 · 双击空白添加';
      persist();
      $('#emptySeries').hidden = $('#example').hidden = $('#startMix').hidden = !!graph.nodes.length;
      cards.innerHTML = graph.nodes
        .map(
          (n) =>
            `<article id="${n.id}" data-studio-node-id="img:${A.space()}:wire-${n.id}" class="${n.type} ${n.id === sel ? 'selected' : ''}" style="left:${n.x}px;top:${n.y}px;--h:${hue(n.type)}">${n.type === 'mix' ? mix(n) : n.type === 'result' ? result(n) : n.type === 'print' ? printCard(n) : n.type === 'edit' ? editCard(n) : source(n)}</article>`,
        )
        .join('');
      if (trialBranch && node(trialBranch) && board.runs[trialBranch])
        showTrial(node(trialBranch), board.runs[trialBranch]);
      if (!pins().length && savedView) focusPrints(false);

      if (!savedView) $('#showPrints').textContent = pins().length ? '只看成品 ' + pins().length : '成品对照';
      refreshSelection(sel);
      graph.nodes.filter((n) => n.type === 'edit' && !n.img).forEach(refreshEdit);
      $('#undo').disabled = !undo.length;
      $('#redo').disabled = !redo.length;
      const total = graph.nodes.filter((n) => n.type === 'mix').reduce((v, n) => v + plan(n).size, 0);
      $('#state').textContent = `${graph.nodes.length} 个组件　${graph.links.length} 条连线　${total} 个任务`;
      lines();
    }

    function tidy() {
      let counts = {},
        lane = 0;
      for (const n of graph.nodes) {
        const i = counts[n.type] || 0;
        counts[n.type] = i + 1;
        if (n.type === 'mix') {
          n.x = 365;
          n.y = 79 + i * 654;
        } else if (['print', 'edit'].includes(n.type)) {
          n.x = 1160 + (i % 3) * 330;
          n.y = Math.floor(i / 3) * 545;
        } else if (n.type === 'result') {
          n.x = 750;
          n.y = 20 + i * 654;
        } else {
          n.x = 0;
          n.y = lane++ * 223;
        }
      }
      render();
      fit();
    }
    function reset() {
      pending = null;
      graph = { nodes: [], links: [] };
      sel = '';
      const sources = types.slice(0, 3).map((t) => make(t, 0, 0));
      const m = make('mix', 0, 0);
      const r = make('result', 0, 0);
      sources.forEach((n) => {
        n.ids = [...W.defaults[n.type]];
        link(n, m);
      });
      link(m, r);
      tidy();
    }
    function zoom(factor, x = center()[0], y = center()[1]) {
      const p = worldPoint(x, y),
        next = Math.max(0.12, Math.min(2.5, scale * factor));
      tx += p[0] * (scale - next);
      ty += p[1] * (scale - next);
      scale = next;
      transform();
    }
    const end = () => {
      pending = null;
      root.querySelectorAll('.ready').forEach((el) => el.classList.remove('ready'));
      $('#tip').textContent = '拖动标题移动组件 · 从彩色圆点拉线 · 双击空白添加';
      lines();
    };
    function disconnect(n, k) {
      if (input(n, k)?.locked) {
        end();
        return tell('先解锁' + names[k]);
      }
      save();
      graph.links = graph.links.filter(([a, b]) => !(b === n.id && node(a).type === k));
      end();
      render();
    }
    function connect(a, b) {
      if (!a || !b || !pairs(b.type).includes(a.type)) return tell('请连接同色接口');
      if (input(b, a.type)?.locked) {
        end();
        return tell('先解锁' + names[a.type]);
      }
      save();
      graph.links = graph.links.filter(([from, to]) => to !== b.id || node(from).type !== a.type);
      link(a, b);
      end();
      render();
    }
    function newCard(type, x, y, dropped = false) {
      const width = type === 'mix' ? 292 : type === 'result' ? 340 : 272;
      const height = type === 'mix' ? 500 : type === 'result' ? 600 : 193;
      while (
        graph.nodes.some((o) => {
          const el = $('#' + o.id);
          return (
            el &&
            x + width + 15 > o.x &&
            y + height + 15 > o.y &&
            x < o.x + el.offsetWidth + 15 &&
            y < o.y + el.offsetHeight + 15
          );
        })
      )
        y += 40;
      save();
      const n = make(type, x, y);
      sel = n.id;

      if (type === 'mix') {
        const dest = make('result', x + 420, y - 59);
        link(n, dest);
      }
      render();
      if (!dropped) fit();
    }
    function newSpot(k) {
      return [
        types.includes(k) ? 0 : k === 'mix' ? 365 : 750,
        Math.max(
          0,
          ...graph.nodes
            .filter((n) => (types.includes(k) ? types.includes(n.type) : n.type === k))
            .map((n) => n.y + (types.includes(k) ? 223 : 654)),
        ),
      ];
    }
    function pop(x, y, html, fn) {
      menu.innerHTML = html;
      menu.hidden = false;
      menu.style.left = Math.min(x, innerWidth - menu.offsetWidth - 10) + 'px';
      menu.style.top = Math.min(y, innerHeight - menu.offsetHeight - 10) + 'px';
      menu.onclick = (e) => {
        const b = e.target.closest('button');
        if (b) {
          menu.hidden = true;
          fn(b.value);
        }
      };
    }
    function insertMenu(x, y, pos) {
      pop(
        x,
        y,
        `<label>添加组件</label>` +
          [...types, 'mix', 'result']
            .map((t) => `<button value="${t}" style="--h:${hue(t)}">${ico(t)} ${names[t]}</button>`)
            .join('') +
          '<label>画布</label><button value="reset">恢复示例</button><button value="clear">清空画布</button>',
        (k) => {
          if (k === 'reset') {
            save();
            reset();
            return;
          }
          if (k === 'clear') {
            save();
            graph = { nodes: [], links: [] };
            sel = '';
            render();
            return;
          }
          newCard(k, ...(pos || newSpot(k)));
        },
      );
    }
    function remove(n) {
      if (n.locked) return tell('先解锁' + names[n.type]);
      save();
      graph.nodes = graph.nodes.filter((x) => x !== n);
      graph.links = graph.links.filter((l) => !l.includes(n.id));
      sel = '';
      end();
      render();
    }
    function modal(title, body, actions = '') {
      dialog.innerHTML = `<div class="title"><b>${esc(title)}</b><div class="grow"></div><button class="ic" id="close">${ico('del')}</button></div>${body}<div class="row" style="justify-content:flex-end;margin-top:14px">${actions}</div>`;
      $('#close').onclick = () => dialog.close();
      if (!dialog.open) dialog.showModal();
    }

    function pick(n, mode = '全部') {
      if (n.locked) return tell('先解锁' + names[n.type]);
      if (n.type === 'person' && mode !== '单张人像') {
        return CS.castLibrary.choose({
          title: '选择角色卡 · 替换当前人像',
          current: bank[n.ids.find((i) => !n.off.includes(i))]?.asset,
          other: '单张人像',
          onOther: () => pick(n, '单张人像'),
          onSelect(c) {
            if (n.locked || node(n.id) !== n) return;
            const ids = CS.continuity.identityRefs(c).map((v, i) => {
              const key = 'c-' + c.id + '-' + i;
              return bank[key]?.img === v.img
                ? key
                : lib.person.find((id) => bank[id].asset === c.id && bank[id].img === v.img);
            });
            if (ids.some((i) => !i)) return tell('缺少身份参考');
            save();
            n.ids = ids.map(freezeAsset);
            n.off = [];
            n.each = 0;
            render();
          },
        });
      }
      if (['pose', 'wear'].includes(n.type)) {
        const mix = graph.nodes.find((m) => m.type === 'mix' && input(m, n.type) === n);
        const hint = [
          mix?.prompt,
          board.title,
          ...(mix ? input(mix, 'scene')?.ids || [] : []).map((i) => titles[i]),
        ].join(' ');
        const initial = n.ids
          .filter((i) => !n.off.includes(i))
          .map((i) => bank[i])
          .filter(Boolean);
        return CS.atlas.choose(n.type, {
          bank,
          mode,
          initial,
          hint,
          multi: true,
          wire: true,
          title: n.type === 'pose' ? '选择白模 · 按机位编排' : '选择服装 · 同款多视图',
          onApply(files) {
            if (n.locked || node(n.id) !== n) return;
            save();
            n.ids = files.map((f) => (f.snapshotOf ? f.id : freezeAsset(f.id)));
            n.off = [];
            render();
          },
        });
      }
      const k = n.type,
        ids = new Set(n.ids.filter((i) => !n.off.includes(i)));
      const options = [...n.ids.filter((i) => bank[i]?.snapshotOf || bank[i]?.transient), ...lib[k]];
      const draw = () => {
        const scroll = dialog.scrollTop;
        modal(
          '选择' + names[k],
          `<div class="list">${options.map((i) => `<button data-pic="${esc(i)}" class="${ids.has(i) ? 'on' : ''}"><img src="${esc(images[i])}" alt=""><span>${ids.has(i) ? [...ids].indexOf(i) + 1 + ' · ' : ''}${esc(titles[i])}${bank[i].snapshotOf ? ' · 已锁定' : ''}</span></button>`).join('')}</div>`,
          `<button id="fromAll" class="outline">统一选图</button><button id="local" class="outline">本地图片</button><button class="primary" id="ok">应用 (${ids.size})</button>`,
        );
        dialog.scrollTop = scroll;
        dialog.querySelectorAll('[data-pic]').forEach(
          (el) =>
            (el.onclick = () => {
              const i = el.dataset.pic;
              ids.has(i) ? ids.delete(i) : ids.add(i);
              draw();
            }),
        );
        $('#ok').onclick = () => {
          save();
          n.ids = [...ids].map(freezeAsset);
          n.off = [];
          dialog.close();
          render();
        };
        $('#fromAll').onclick = () => {
          dialog.close();
          CS.pick.open({ tab: 'assets', role: k, wireTarget: n });
        };
        $('#local').onclick = () => {
          uploadTo = n.id;
          pickSelection = [...ids];
          $('#upload').click();
        };
      };
      draw();
    }
    function exportPlan() {
      const ms = graph.nodes.filter((n) => n.type === 'mix');
      if (!ms.length) return tell('还没有合成组件');
      const tasks = [];
      for (const m of ms) {
        const rows = recipes(m);
        if (!rows) return;
        for (const r of rows)
          tasks.push({
            shot: tasks.length + 1,
            branch: m.id,
            bindings: r.bindings,
            prompt: r.text,
            model: r.input.model,
            ratio: r.input.ratio,
            inputs: Object.fromEntries(
              Object.entries(r.wireInputs).map(([k, v]) => [names[k], v.map((id) => titles[id])]),
            ),
          });
      }
      const blob = new Blob([JSON.stringify({ title: board.title, tasks }, null, 2)], { type: 'application/json' }),
        a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = board.title + '-出图计划.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    function branch(n) {
      const parent = n.type === 'mix' ? n : input(n, 'mix');
      if (!parent) return;
      save();
      const [x, y] = newSpot('mix'),
        m = make('mix', x, y);
      m.prompt = parent.prompt;
      m.notes = structuredClone(parent.notes || {});
      m.mode = parent.mode;
      m.model = parent.model;
      if (board.runs[parent.id])
        board.runs[m.id] = { ...structuredClone(board.runs[parent.id]), branch: m.id, id: A.id() };
      const dst = make('result', x + 420, Math.max(y - 59, newSpot('result')[1]));
      link(m, dst);
      for (const role of types) {
        const ref = input(parent, role);
        if (ref) link(ref, m);
      }
      sel = m.id;
      render();
      fit();
      tell('已复制合成分支，共用上游素材');
    }

    function refreshSelection(id) {
      sel = id;
      const n = node(sel);
      cards.querySelectorAll('article').forEach((el) => el.classList.toggle('selected', sel === el.id));
      state.selection = n
        ? {
            studio: 'image',
            spaceId: A.space(),
            nodeId: $('#' + id).dataset.studioNodeId,
            role: n.type,
            assetId: n.ids.find((v) => !n.off.includes(v)) || id,
            locked: !!n.locked,
            inputLocks: n.type === 'mix' ? lockState(n) : undefined,
            aspect: '2:3',
            resolution: '2K',
            prompt: n.prompt,
          }
        : null;
    }
    cards.oninput = (e) => {
      if (e.target.matches('[data-strength]')) {
        const n = node(e.target.closest('article').id);
        n.amount = +e.target.value;
        e.target.nextElementSibling.textContent = n.amount + '%';
        if (n.img) {
          delete n.img;
          graph.links = graph.links.filter((edge) => edge[0] !== n.id);
          e.target.closest('article').querySelector('.out')?.remove();
          lines();
        }
        refreshEdit(n);
        persist();
        return;
      }
      if (!e.target.matches('textarea')) return;
      const m = node(e.target.closest('article').id);
      m.prompt = e.target.value;
      for (const n of graph.nodes)
        if (n.type === 'result' && input(n, 'mix') === m) $('#' + n.id).innerHTML = result(n);
      persist();
      refreshSelection(m.id);
    };

    cards.onfocusin = (e) => {
      if (e.target.matches('textarea')) save();
    };
    cards.onchange = (e) => {
      if (e.target.matches('select')) {
        save();
        node(e.target.closest('article').id).each = +e.target.value;
        render();
      }
    };
    cards.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.side) {
        if (e.detail === 0) {
          if (pending) finishConnection(b);
          else arm(socketInfo(b));
        }
        return;
      }
      const n = node(b.closest('article').id),
        d = b.dataset,
        m = n.type === 'mix' ? n : input(n, 'mix');
      if (d.btn === 'lock') {
        if (!n.locked && !n.ids.some((i) => !n.off.includes(i))) return tell('先选择素材');
        save();
        n.locked = !n.locked;
        render();
        return;
      }
      if (d.btn === 'match') return pick(n, '智能匹配');
      if (n.locked && (d.toggle != null || d.btn === 'upload')) return tell('先解锁' + names[n.type]);
      if (d.btn === 'pull') return choices(n, e.clientX, e.clientY);
      if (d.btn === 'applyEdit') return commitEdit(n);
      if (d.btn === 'versionBoard') {
        const found = targetRun(n);
        if (!found) return tell('请先保存新版');
        const { run, item, parent } = found;
        item.version = parent;
        if (board.runs[run.branch] === run) {
          board.last = run.branch;
          run.active = run.items.indexOf(item);
          board.focus = run.branch;
          state.desk = 'board';
          CS.render();
        } else light.versionDialog(item);
        return;
      }
      if (d.toggle != null) {
        const id = n.ids[+d.toggle];
        save();
        const bundle = n.each === 2 ? setsFor(n, true).find((set) => set.includes(id)) : [id];
        n.off = n.off.includes(id) ? n.off.filter((v) => !bundle.includes(v)) : [...new Set([...n.off, ...bundle])];
        render();
      }
      if (d.mode) {
        save();
        n.mode = d.mode;
        render();
      }
      if (d.edit) pick(input(n, d.edit));
      if (d.unlink) disconnect(n, d.unlink);
      if (d.connect) {
        const k = d.connect,
          choices = graph.nodes.filter((x) => x.type === k);
        pop(
          e.clientX,
          e.clientY,
          choices
            .map((x) => `<button value="${x.id}">${names[k]} · ${esc(titles[x.ids[0]] || '空组件')}</button>`)
            .join('') + `<button value="new">＋ 新建${names[k]}</button>`,
          (v) => {
            if (v === 'new') {
              save();
              const a = make(k, ...newSpot(k));
              link(a, n);
              render();
              fit();
              pick(a);
            } else connect(node(v), n);
          },
        );
      }
      if (d.shot != null) {
        n.active = +d.shot;
        render();
      }
      if (d.next) {
        const z = plan(m);
        n.active = (n.active + +d.next + z.size) % z.size;
        render();
      }
      if (n.type === 'result' && (d.shot != null || d.next)) {
        const data = output(n);
        if (data) light.publishImage(data.img, data.label, '画布选片');
      }
      if (d.btn === 'openBoard') {
        CS.boardFromWire();
        return;
      }
      if (d.btn === 'pick') pick(n);
      if (d.btn === 'upload') {
        uploadTo = n.id;
        pickSelection = null;
        $('#upload').click();
      }
      if (d.btn === 'plan')
        inspect(
          m,
          n.type === 'mix'
            ? graph.nodes.find((o) => o.type === 'result' && input(o, 'mix') === m)?.active || 0
            : n.active,
        );
      if (['pack', 'delta'].includes(d.btn)) {
        const tasks = recipes(m);
        if (tasks) A.jobPack(d.btn === 'delta' ? tasks.filter((r) => !W.prior(board, m, r)) : tasks, [], board.title);
      }
      if (d.btn === 'series') return CS.series.fromMix(m, plan(m), bank, lockState(m));
      if (d.btn === 'review')
        schedule(m, graph.nodes.find((o) => o.type === 'result' && input(o, 'mix') === m)?.active || 0);
      if (d.btn === 'pin') registerPreview(n, output(n));
      if (d.btn === 'pin')
        pin(
          b.closest('article').querySelector('.frame img').getAttribute('src'),
          board.title + ' · ' + D.pad(n.active),
        );
      if (d.btn === 'unpin') remove(n);
      if (d.btn === 'refPin') {
        focusPrints(false);
        CS.shelf.asRef(n.img, n.label);
      }
      if (d.btn === 'downloadPin') CS.imageTools.download(n.img, n.label);
      if (d.btn === 'zoom') {
        const src = b.querySelector('img').getAttribute('src');
        modal(
          n.label || '组图预览',
          `<img id="full" src="${esc(src)}" alt="">`,
          '<button class="primary" id="sfRef">用作参考</button>',
        );
        $('#sfRef').onclick = () => {
          dialog.close();
          focusPrints(false);
          CS.shelf.asRef(src, n.label || board.title + ' · ' + D.pad(n.active));
        };
      }
      if (d.btn === 'more')
        pop(
          e.clientX,
          e.clientY,
          (types.includes(n.type)
            ? '<button value="duplicate">复制素材组</button>'
            : '<button value="branch">复制分支</button>') + '<button value="delete">移除组件</button>',
          (v) => {
            if (v === 'delete') remove(n);
            if (v === 'branch') branch(n);
            if (v === 'duplicate') {
              save();
              const [x, y] = newSpot(n.type);
              graph.nodes.push({ ...structuredClone(n), id: 'n' + ++board.serial, x, y });
              render();
              fit();
            }
          },
        );
    };
    function socketInfo(el) {
      return { role: el.dataset.role, side: el.dataset.side, id: el.closest('article').id };
    }
    function finishConnection(el) {
      const target = socketInfo(el),
        src = pending;
      if (src.side === target.side || src.role !== target.role) {
        end();
        tell('请连接同色接口');
        return;
      }
      const [a, b] = src.side === 'out' ? [src, target] : [target, src];
      connect(node(a.id), node(b.id));
    }
    function arm(s) {
      pending = s;
      $('#tip').textContent = '连接到同色接口 · Esc 取消';
      cards
        .querySelectorAll(`.${s.side === 'out' ? 'in' : 'out'}[data-role="${s.role}"]`)
        .forEach((el) => el.classList.add('ready'));
    }
    listen('pointerdown', (e) => {
      if (!menu.contains(e.target)) menu.hidden = true;
    });
    plane.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const socket = e.target.closest('.socket'),
        card = e.target.closest('article'),
        wire = e.target.closest('.wire');
      if (card) refreshSelection(card.id);
      if (socket && pending) {
        finishConnection(socket);
        return;
      }
      if (pending) end();
      if (wire) {
        if (node(graph.links[+wire.dataset.link][0])?.locked) return tell('先解锁组件');
        save();
        graph.links.splice(+wire.dataset.link, 1);
        render();
        return;
      }
      if (e.target.closest('input,button,select,textarea') && !socket) return;

      if (socket) {
        arm(socketInfo(socket));
        drag = { kind: 'wire', s: socket };
      } else if (card) {
        refreshSelection(card.id);
        if (!e.target.closest('.title')) return;
        const n = node(card.id);
        drag = { kind: 'card', n, x: n.x, y: n.y };
      } else {
        refreshSelection('');
        drag = { kind: 'pan', x: tx, y: ty };
        plane.classList.add('moving');
      }
      drag.cx = e.clientX;
      drag.cy = e.clientY;
      plane.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    listen('pointermove', (e) => {
      if (!drag && pending) {
        pending.xy = worldPoint(e.clientX, e.clientY);
        lines();
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.cx,
        dy = e.clientY - drag.cy;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (drag.kind === 'pan') {
        tx = drag.x + dx;
        ty = drag.y + dy;
        transform();
      }
      if (drag.kind === 'card') {
        if (!drag.moved) save();
        const n = drag.n;
        n.x = drag.x + dx / scale;
        n.y = drag.y + dy / scale;
        Object.assign($('#' + n.id).style, { left: n.x + 'px', top: n.y + 'px' });
        lines();
        $('#undo').disabled = false;
      }
      if (drag.kind === 'wire') {
        pending.xy = worldPoint(e.clientX, e.clientY);
        lines();
      }
      drag.moved = true;
    });
    function release(e) {
      if (!drag) return;
      persist();
      const tmp = drag;
      drag = null;
      plane.classList.remove('moving');
      if (tmp.kind === 'wire' && pending?.side === 'out' && ['print', 'edit', 'result'].includes(pending.role)) {
        const src = node(pending.id);
        end();
        return choices(src, e.clientX, e.clientY, tmp.moved ? worldPoint(e.clientX, e.clientY) : null);
      }
      if (tmp.kind === 'wire' && tmp.moved && pending) {
        const hit = document.elementFromPoint(e.clientX, e.clientY),
          socket = hit?.closest('.socket'),
          card = hit?.closest('article');
        const auto = card?.querySelector(`.${pending.side === 'in' ? 'out' : 'in'}[data-role="${pending.role}"]`);
        if (socket || auto) finishConnection(socket || auto);
        else if (!card && pending.side === 'in') disconnect(node(pending.id), pending.role);
        else end();
      }
    }
    listen('pointerup', release);
    listen('pointercancel', () => {
      drag = null;
      end();
    });
    plane.ondblclick = (e) => {
      if (!e.target.closest('article,.wire')) insertMenu(e.clientX, e.clientY, worldPoint(e.clientX, e.clientY));
    };
    plane.onwheel = (e) => {
      if (e.target.closest('textarea,select,.thumbs,.photos')) return;
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY);
    };
    const palette = $('#palette');
    palette.innerHTML = [...types, 'mix', 'result']
      .map(
        (k) =>
          `<button title="拖入或点击添加${names[k]}" draggable="true" data-new="${k}" style="--h:${hue(k)}">${ico(k, 19)}${k === 'mix' ? '合成' : names[k]}</button>`,
      )
      .join('');
    palette.ondragstart = (e) => {
      const b = e.target.closest('[data-new]');
      if (b) e.dataTransfer.setData('text/x-studio', b.dataset.new);
    };
    palette.onclick = (e) => {
      const btn = e.target.closest('[data-new]');
      if (btn) newCard(btn.dataset.new, ...newSpot(btn.dataset.new));
    };

    cards.ondragstart = (e) => {
      const frame = e.target.closest('.frame');
      if (frame && frame.querySelector('img')) {
        e.dataTransfer.setData('text/x-print', frame.closest('article').id);
        return;
      }
      const thumb = e.target.closest('[data-toggle]');
      if (!thumb) return;
      e.dataTransfer.setData(
        'text/x-wire-picture',
        JSON.stringify([thumb.closest('article').id, +thumb.dataset.toggle]),
      );
    };
    async function upload(n, files, selection) {
      if (n?.locked) return tell('先解锁组件');
      if (!n) return;
      const added = [];
      for (const file of files) {
        try {
          const img = await CS.imageTools.readPhoto(file);
          const id = 'user' + A.id();
          const item = { id, img, name: file.name, kind: n.type, source: '本地导入' };
          if (n.type === 'style') {
            item.style = {
              id,
              name: file.name,
              swatches: await CS.imageEngine.palette(img),
              prompt: '参考画面的色彩和光影层次。',
              files: [{ img, role: '取色' }],
            };
          }
          if (n.locked || !root.isConnected || node(n.id) !== n) return;
          board.uploads[id] = bank[id] = item;
          added.push(id);
        } catch {}
      }
      if (added.length) {
        save();
        list();
        if (selection) {
          n.ids = selection.map(freezeAsset);
          n.off = [];
        }
        n.ids.push(...added);
        shelf.draw();
        if (dialog.open) dialog.close();
        render();
        tell('已加入 ' + added.length + ' 张图片' + (files.length > added.length ? ' · 部分无法读取' : ''));
      } else tell('请选择有效的 PNG、JPEG 或 WebP 图片');
    }

    plane.ondragover = (e) => {
      e.preventDefault();
      const card = e.target.closest('article');
      cards.querySelectorAll('.drop').forEach((el) => el.classList.remove('drop'));
      if (card && types.includes(node(card.id).type)) card.classList.add('drop');
    };
    plane.ondragleave = (e) => {
      if (!plane.contains(e.relatedTarget))
        cards.querySelectorAll('.drop').forEach((el) => el.classList.remove('drop'));
    };
    plane.ondrop = (e) => {
      e.preventDefault();
      cards.querySelectorAll('.drop').forEach((el) => el.classList.remove('drop'));
      const type = e.dataTransfer.getData('text/x-studio'),
        pos = worldPoint(e.clientX, e.clientY);
      if ([...types, 'mix', 'result'].includes(type)) return newCard(type, pos[0] - 100, pos[1] - 20, true);
      const n = node(e.target.closest('article')?.id);

      const outputNode = node(e.dataTransfer.getData('text/x-print'));
      if (outputNode?.type === 'result') registerPreview(outputNode, output(outputNode));
      if (outputNode?.type === 'result')
        return pin(
          $('#' + outputNode.id + ' .frame img')?.getAttribute('src'),
          board.title + ' · ' + D.pad(outputNode.active),
          pos,
        );
      const cardIndex = e.dataTransfer.getData('text/x-shelf');
      if (cardIndex) {
        const row = shelf.get(+cardIndex);
        if (!row) return;
        if (row.post) {
          const target = types.includes(n?.type) ? n : null;
          return CS.pick.open({ post: row.post, role: target?.type, wireTarget: target, dropPoint: pos });
        }
        if (row.kind) return CS.shelfTarget(row, n, pos);
        if (!n || !types.includes(n.type)) return pin(row.imgs[0], row.name, pos);
        CS.shelf
          .convert(row.imgs[0], row.name, n.type)
          .then((v) => {
            if (!root.isConnected) return;
            v.transient = true;
            board.uploads[v.id] = v;
            CS.shelfTarget({ kind: n.type, ids: [v.id] }, n, pos);
          })
          .catch(() => tell('图片无法读取'));
        return;
      }
      const pic = e.dataTransfer.getData('text/x-wire-picture');
      if (pic) {
        let from, j;
        try {
          [from, j] = JSON.parse(pic);
        } catch {
          return;
        }
        const origin = node(from),
          id = origin?.ids[j];
        if (n?.locked) return tell('先解锁组件');
        if (!id || n?.type !== origin.type) return tell('拖到同类组件中');
        const target = e.target.closest('[data-toggle]');
        save();
        const moved = origin.each === 2 ? setsFor(origin, true).find((set) => set.includes(id)) : [id];
        const dest = target ? n.ids[+target.dataset.toggle] : null;
        if (moved.includes(dest)) return;
        n.ids = n.ids.filter((v) => !moved.includes(v));
        let at = dest ? n.ids.indexOf(dest) : n.ids.length;
        if (origin === n && target && +target.dataset.toggle > j)
          at += n.each === 2 ? setsFor(n, true).find((set) => set.includes(dest)).length : 1;
        n.ids.splice(at, 0, ...moved);
        render();
        return;
      }
      if (n && types.includes(n.type)) return upload(n, e.dataTransfer.files);

      const files = Array.from(e.dataTransfer.files);
      if (files.length)
        pop(e.clientX, e.clientY, types.map((k) => `<button value="${k}">加入${names[k]}</button>`).join(''), (k) => {
          newCard(k, ...pos);
          const fresh = node(sel);
          fresh.ids = [];
          render();
          upload(fresh, files);
        });
    };
    $('#upload').onchange = (e) => {
      upload(node(uploadTo), Array.from(e.target.files), pickSelection);
      e.target.value = '';
    };
    $('#layout').onclick = () => {
      save();
      tidy();
    };
    $('#fit').onclick = fit;
    $('#minus').onclick = () => zoom(0.85);
    $('#plus').onclick = () => zoom(1.15);
    $('#pct').onclick = () => zoom(1 / scale);

    $('#emptySeries').onclick = () => CS.series.blank();
    $('#startMix').onclick = () => newCard('mix', 404, 79);
    $('#export').onclick = () => exportPlan();
    $('#add').onclick = (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      insertMenu(r.left, r.bottom + 5);
    };
    function history(from, to) {
      if (!from.length) return;
      end();
      to.push(snap());
      graph = from.pop();
      render();
      fit();
    }
    $('#undo').onclick = () => history(undo, redo);
    $('#redo').onclick = () => history(redo, undo);
    listen('keydown', (e) => {
      if (e.key === 'Escape') {
        if (savedView && !dialog.open) focusPrints(false);
        drag = null;
        menu.hidden = true;
        end();
        return;
      }
      if (
        root.inert ||
        drag ||
        document.querySelector('.backdrop.open') ||
        dialog.open ||
        e.target.closest('textarea,select,input')
      )
        return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        (e.shiftKey ? $('#redo') : $('#undo')).click();
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (node(sel)) remove(node(sel));
      }
      if (e.key === '0') fit();
    });

    listen('pagehide', A.persist);
    const resize = new ResizeObserver(() => {
      if (plane.clientWidth !== board.view?.w || plane.clientHeight !== board.view?.h) fit();
    });
    resize.observe(plane);
    CS.disposeWire = () => {
      events.abort();
      resize.disconnect();
      clearTimeout(timer);
      clearTimeout(write);
      CS.shelfTarget = CS.refreshBank = null;
      CS.boardFromWire = null;
      CS.disposeWire = null;
      A.persist();
    };
    const shelf = CS.shelf.mount($('#sfDock'), board, true);
    root.classList.toggle('sf-closed', !!board.closed);
    $('#sfToggle').onclick = () => {
      board.closed = root.classList.toggle('sf-closed');
      fit();
    };
    $('#example').onclick = () => {
      save();
      reset();
    };
    $('#blank').onclick = () => CS.hub.startWire();
    CS.refreshBank = () => {
      Object.assign(bank, W.catalog(board));
      list();
    };
    CS.shelfTarget = (row, target, pos) => {
      if (row.pin) return pin(row.imgs[0], row.name);
      focusPrints(false);
      CS.refreshBank();
      const k = row.kind;
      if (!types.includes(k) || row.ids.some((id) => !bank[id])) return tell('找不到素材');
      const mixes = graph.nodes.filter((o) => o.type === 'mix');
      const current = node(sel);
      let m = target?.type === 'mix' ? target : current?.type === 'mix' ? current : mixes.at(-1);
      if (target && target.type !== k && target.type !== 'mix') target = null;
      if ((target?.type === k ? target : !row.separate && m && input(m, k))?.locked) return tell('先解锁' + names[k]);
      save();
      if (!m && !graph.nodes.length) {
        m = make('mix', 365, 79);
        link(m, make('result', 750, 20));
      }
      let n = target?.type === k ? target : !row.separate && m ? input(m, k) : null;
      let fitNew = false;
      if (!n) {
        const spot = newSpot(k);
        if (pos && !target && graph.nodes.length > 2) {
          const [x, y] = [pos[0] - 130, pos[1] - 65];
          if (
            !graph.nodes.some(
              (o) =>
                x + 285 > o.x &&
                y + 215 > o.y &&
                x < o.x + $('#' + o.id).offsetWidth + 12 &&
                y < o.y + $('#' + o.id).offsetHeight + 12,
            )
          )
            spot.splice(0, 2, x, y);
        }
        n = make(k, ...spot);
        fitNew =
          n.y * scale + ty + 210 * scale > plane.clientHeight - 65 ||
          n.y * scale + ty < 0 ||
          n.x * scale + tx < 0 ||
          n.x * scale + tx + 280 * scale > plane.clientWidth;
        if (m && !input(m, k)) link(n, m);
      }
      const existing = new Map(n.ids.map((id) => [bank[id]?.snapshotOf || id, id]));
      const addIds =
        k === 'pose' &&
        row.ids.length > 1 &&
        row.ids.every((id) => bank[id].asset === bank[row.ids[0]].asset) &&
        bank[row.ids[0]].asset?.startsWith('study-')
          ? [
              row.ids.find(
                (id) => bank[id].img === state.image.refs.pose.find((v) => v.id === bank[id].asset)?.thumb,
              ) || row.ids[0],
            ]
          : row.ids;
      const incoming = addIds.map((id) => existing.get(id) || freezeAsset(id));
      if (k === 'person' && n.ids.length && incoming.every((id) => !n.ids.includes(id)) && !row.separate) {
        n.ids = [];
        n.off = [];
      }
      n.ids = [...new Set([...n.ids, ...incoming])];
      n.off = n.off.filter((id) => !incoming.includes(id));
      if (k === 'wear' || k === 'pose') n.each = 2;
      sel = n.id;
      render();
      if (row.separate) shelf.draw();
      if (fitNew || graph.nodes.length <= 3) fit();
      tell('已加入' + names[k] + ' · ' + incoming.length + ' 张');
    };
    if (!graph && CS.shelfItem) {
      graph = { nodes: [], links: [] };
      board.title = '未命名画布';
      $('#canvasName').value = board.title;
    }
    if (!graph) reset();
    else {
      renderInitial();
    }
    if (CS.shelfItem) {
      const item = CS.shelfItem;
      CS.shelfItem = null;
      CS.shelfTarget(item);
    }
    if (board.focus) {
      const id = board.focus;
      delete board.focus;
      sel = id;
      refreshSelection(id);
      const targets = graph.links.filter((l) => l[0] === id).map((l) => l[1]);
      const sources = graph.links.filter((l) => l[1] === id).map((l) => l[0]);
      fit({ ids: [id, ...sources, ...targets] });
    }
    if (startComparison) {
      startComparison = false;
      comparePrints();
    }
    if (CS.outputIntent) {
      const data = CS.outputIntent;
      delete CS.outputIntent;
      pin(data.img, data.label);
      const src = node(sel);
      src.shotId = data.id;
      src.parent = data.parent;
      if (data.key !== 'pin') derivative(src, data.key);
      persist();
    }
    function renderInitial() {
      const v = board.view;
      render();
      if (!v || v.w !== plane.clientWidth || v.h !== plane.clientHeight) {
        fit();
        return;
      }
      scale = v.scale;
      tx = v.tx;
      ty = v.ty;
      transform();
    }
  };
})();
