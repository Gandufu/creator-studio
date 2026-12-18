(function () {
  'use strict';
  const { state, esc, imageSession: A, wirePlan: W, desks: D } = CS;
  const cache = new WeakMap();
  D.renderers.wire = (root) => {
    const board = W.create(),
      bank = W.catalog(board);
    root.id = 'wireStudio';
    root.classList.add('page-canvas');
    root.innerHTML = `<header><button class="outline" id="add">＋ 添加组件</button><button id="layout">整理画布</button><div class="line"></div><button class="ic" id="undo" title="撤销" aria-label="撤销"></button><button class="ic" id="redo" title="重做" aria-label="重做"></button><div class="line"></div><input id="canvasName" maxlength="48" aria-label="画布名称" value="${esc(board.title)}"><div class="grow"></div><small id="state"></small><button class="outline" id="export">导出计划</button></header>
<main id="plane"><button id="startMix" class="outline">＋ 新建合成</button><div id="world"><svg id="wires"></svg><div id="cards"></div></div></main>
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
    const types = ['person', 'wear', 'pose', 'style'],
      names = { person: '人像', wear: '服装', pose: '白模', style: '风格', mix: '图像合成', result: '选片' },
      hue = (k) => (types.includes(k) ? `var(--${k})` : 'var(--accent)');
    const drawings = {
      person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2q0-5 8-5t8 5v2',
      wear: 'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z',
      pose: 'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M4 8l8 2 8-2 M12 10v5l-5 6 M12 15l5 6',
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
        if (!v.snapshotOf) lib[v.kind].push(v.id);
        titles[v.id] = v.name;
        images[v.id] = v.img;
      }
    }
    list();

    // A library slot can be edited later. Keep its selected version with the board.
    function freezeAsset(id) {
      if (!/^(c-|pose-|wear-|s-)/.test(id)) return id;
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
      person: ['同一人', '逐人试拍'],
      wear: ['同一款', '逐款试穿'],
      pose: ['同一动作', '逐姿势'],
      style: ['混合参考', '逐风格'],
    };

    if (!cache.has(board)) cache.set(board, { undo: [], redo: [] });
    const { undo, redo } = cache.get(board);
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
      board.view = { scale, tx, ty, w: plane.clientWidth, h: plane.clientHeight };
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
        each: type === 'wear' || type === 'pose',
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
    function plan(m) {
      if (!m) return { size: 0, missing: ['合成'] };
      const sets = types.map((t) => {
        const n = input(m, t);
        if (!n) return [];
        const ids = n.ids.filter((id) => !n.off.includes(id) && bank[id]);
        return n.each ? ids.map((id) => [id]) : ids.length ? [ids] : [];
      });
      const missing = types.filter((k, i) => !sets[i].length && (i < 3 || input(m, k))).map((t) => names[t]);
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
      const tasks = Array.from({ length: z.size }, (_, i) => W.compile(m, z.item(i), i, bank));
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
    async function run(m, index) {
      const tasks = recipes(m);
      if (!tasks) return;
      root.inert = true;
      try {
        await W.review(board, m, tasks, index, root, graph);
      } catch (e) {
        tell('组图准备失败，请检查素材后重试');
      } finally {
        root.inert = false;
      }
    }

    function port(n, side, role, top) {
      const on = side === 'out' ? graph.links.some((v) => v[0] === n.id) : !!input(n, role);
      return `<button class="socket ${side} ${on ? '' : 'blank'}" data-side="${side}" data-role="${role}" title="${names[role]}${side === 'in' ? '输入' : '输出'}" aria-label="${names[role]}${side === 'in' ? '输入' : '输出'}" style="top:${top}px;--h:${hue(role)}"></button>`;
    }
    const topBar = (n) =>
      `<div class="title">${ico(n.type, 18)}<span>${names[n.type]}</span>${types.includes(n.type) ? `<small>${n.ids.length - n.off.length} / ${n.ids.length}</small>` : ''}<div class="grow"></div>${n.type === 'mix' ? '<small class="tip">配方</small>' : ''}${n.type === 'result' ? '<small class="tip">组图预览</small>' : ''}<button class="ic" title="组件菜单" data-btn="more">${ico('more')}</button></div>`;
    function source(n) {
      const k = n.type;
      return (
        topBar(n) +
        `<div class="photos">${n.ids.map((id, i) => `<button data-toggle="${i}" draggable="true" aria-pressed="${!n.off.includes(id)}" class="${n.off.includes(id) ? 'off' : ''}" title="${esc(titles[id])}"><img alt="" src="${esc(images[id])}" draggable="false" data-id="${esc(id)}" data-fit="${k}"><i>${n.off.includes(id) ? '' : '✓'}</i></button>`).join('') || '<button class="empty" data-btn="pick">＋ 选择素材</button>'}</div>
 <div class="under"><select data-group aria-label="分组方式">${groups[k].map((v, i) => `<option value="${i}" ${i === +n.each ? 'selected' : ''}>${v}</option>`).join('')}</select><div class="grow"></div><button data-btn="pick">选材</button><button data-btn="upload" title="添加本地图片" class="ic">${ico('add')}</button></div>${port(n, 'out', k, 94)}`
      );
    }
    function mix(n) {
      const z = plan(n);
      return (
        topBar(n) +
        `<div class="ports">${types
          .map((k, i) => {
            const a = input(n, k);
            return `<div class="port" style="--h:${hue(k)}"><span class="tag">${ico(k, 16)}</span><b>${names[k]}</b><div class="grow"></div>${a ? `<button class="meta" data-edit="${k}">${a.ids.length > a.off.length ? a.ids.length - a.off.length + ' 张 · ' + groups[k][+a.each] : '选材 ＋'}</button><button class="ic" title="断开${names[k]}" data-unlink="${k}">${ico('del', 13)}</button>` : `<button class="pick" data-connect="${k}">${i === 3 ? '可选' : '接入'} ＋</button>`}</div>`;
          })
          .join('')}</div>
 ${types.map((k, i) => port(n, 'in', k, 86 + i * 49)).join('')}${port(n, 'out', 'mix', 224)}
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
 <div class="calc">${z.missing.length ? '缺少 ' + z.missing.join('、') : n.mode === 'pair' ? '按顺序循环搭配' : n.mode === 'one' ? '各取首项' : z.dims[0] + ' 人 × ' + z.dims[1] + ' 款 × ' + z.dims[2] + ' 姿势' + (z.dims[3] > 1 ? ' × ' + z.dims[3] + ' 风格' : '')}<b>${z.size} 张</b></div>
 <div class="prompt"><textarea placeholder="描述画面、光线和细节…" maxlength="1600" aria-label="创作描述">${esc(n.prompt)}</textarea></div><div class="commands"><button class="outline" data-btn="plan" ${z.size && z.size <= 48 ? '' : 'disabled'}>看配方</button><button class="primary" data-btn="review" ${z.size && z.size <= 48 ? '' : 'disabled'}>${z.size > 48 ? '上限 48 镜' : '组图送审'} ${ico('result', 15)}</button></div>`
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
        return `<button data-shot="${id}" class="${id === i ? 'on' : ''}" title="${esc(shot.wear.map((k) => titles[k]).join('+') + ' · ' + titles[shot.pose[0]])}">${v ? `<img src="${esc(v.img)}" alt="第 ${id + 1} 镜">` : id + 1}</button>`;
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
        `<button class="frame" data-btn="${photo ? 'zoom' : 'plan'}" ${!z.size ? 'disabled' : ''}>${photo ? `<img alt="当前样片" src="${esc(photo.img)}"><span class="mark">${esc(photo.origin)} · ${esc(titles[current.wear[0]].split(' · ')[0])} · ${esc(titles[current.pose[0]])}</span>` : `<div class="empty-msg">${ico('result', 27)}${z.size ? '待回传 · 查看配方' : '待连接 ' + z.missing.join('、')}</div>`}</button>
 <div class="thumbs">${thumbs}</div><div class="under"><button data-next="-1" ${!z.size ? 'disabled' : ''}>←</button><span>${z.size ? i + 1 : 0} / ${z.size}</span><button data-next="1" ${!z.size ? 'disabled' : ''}>→</button><div class="grow"></div>${footer}<button data-btn="pack" ${!z.size || z.size > 48 ? 'disabled' : ''}>任务包</button></div>`
      );
    }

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
    function fit() {
      const rects = graph.nodes.map((n) => [
        n.x,
        n.y,
        n.x + $('#' + n.id).offsetWidth,
        n.y + $('#' + n.id).offsetHeight,
      ]);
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
      scale = Math.max(0.12, Math.min(1.65, (plane.clientWidth - 138) / w, (plane.clientHeight - 96) / h));
      tx = 90 + (plane.clientWidth - 118 - w * scale) / 2 - min(0) * scale;
      ty = 24 + (plane.clientHeight - 96 - h * scale) / 2 - min(1) * scale;
      transform();
    }
    function point(id, side, role) {
      const r = $('#' + id + ` .${side}[data-role="${role}"]`).getBoundingClientRect();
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
      pending = null;
      $('#tip').textContent = '拖动标题移动组件 · 从彩色圆点拉线 · 双击空白添加';
      persist();
      $('#startMix').hidden = !!graph.nodes.length;
      cards.innerHTML = graph.nodes
        .map(
          (n) =>
            `<article id="${n.id}" data-studio-node-id="img:${A.space()}:wire-${n.id}" class="${n.type} ${n.id === sel ? 'selected' : ''}" style="left:${n.x}px;top:${n.y}px;--h:${hue(n.type)}">${n.type === 'mix' ? mix(n) : n.type === 'result' ? result(n) : source(n)}</article>`,
        )
        .join('');
      refreshSelection(sel);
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
          n.x = 404;
          n.y = 79 + i * 654;
        } else if (n.type === 'result') {
          n.x = 824;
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
      save();
      graph.links = graph.links.filter(([a, b]) => !(b === n.id && node(a).type === k));
      end();
      render();
    }
    function connect(a, b) {
      if (!a || !b || !pairs(b.type).includes(a.type)) return tell('请连接同色接口');
      save();
      graph.links = graph.links.filter(([from, to]) => to !== b.id || node(from).type !== a.type);
      link(a, b);
      end();
      render();
    }
    function newCard(type, x, y) {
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
      if (type === 'mix') n.prompt = '';
      if (type === 'mix') {
        const dest = make('result', x + 420, y - 59);
        link(n, dest);
      }
      render();
      fit();
    }
    function newSpot(k) {
      return [
        types.includes(k) ? 0 : k === 'mix' ? 404 : 824,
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

    function pick(n) {
      const k = n.type,
        ids = new Set(n.ids.filter((i) => !n.off.includes(i)));
      const options = [...n.ids.filter((i) => bank[i]?.snapshotOf), ...lib[k]];
      const draw = () => {
        const scroll = dialog.scrollTop;
        modal(
          '选择' + names[k],
          `<div class="list">${options.map((i) => `<button data-pic="${esc(i)}" class="${ids.has(i) ? 'on' : ''}"><img src="${esc(images[i])}" alt=""><span>${ids.has(i) ? [...ids].indexOf(i) + 1 + ' · ' : ''}${esc(titles[i])}${bank[i].snapshotOf ? ' · 已锁定' : ''}</span></button>`).join('')}</div>`,
          `<button id="local" class="outline">本地图片</button><button class="primary" id="ok">应用 (${ids.size})</button>`,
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
      m.mode = parent.mode;
      m.model = parent.model;
      if (board.runs[parent.id]) board.runs[m.id] = structuredClone(board.runs[parent.id]);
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
            locked: false,
            aspect: '2:3',
            resolution: '2K',
            prompt: n.prompt,
          }
        : null;
    }
    cards.oninput = (e) => {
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
        node(e.target.closest('article').id).each = !!+e.target.value;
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
      if (d.toggle != null) {
        const id = n.ids[+d.toggle];
        save();
        n.off = n.off.includes(id) ? n.off.filter((v) => v !== id) : [...n.off, id];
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
      if (d.btn === 'pick') pick(n);
      if (d.btn === 'upload') {
        uploadTo = n.id;
        pickSelection = null;
        $('#upload').click();
      }
      if (d.btn === 'plan') inspect(m, n.active);
      if (['pack', 'delta'].includes(d.btn)) {
        const tasks = recipes(m);
        if (tasks)
          A.jobPack(d.btn === 'delta' ? tasks.filter((r) => !W.prior(board, m, r)) : tasks, [], board.title);
      }
      if (d.btn === 'review')
        run(m, graph.nodes.find((o) => o.type === 'result' && input(o, 'mix') === m)?.active || 0);
      if (d.btn === 'zoom') modal('组图预览', `<img id="full" src="${esc(b.querySelector('img').src)}" alt="">`);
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
        save();
        graph.links.splice(+wire.dataset.link, 1);
        render();
        return;
      }
      if (e.target.closest('button,select,textarea') && !socket) return;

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
      const thumb = e.target.closest('[data-toggle]');
      if (!thumb) return;
      e.dataTransfer.setData(
        'text/x-wire-picture',
        JSON.stringify([thumb.closest('article').id, +thumb.dataset.toggle]),
      );
    };
    async function upload(n, files, selection) {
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
          if (!root.isConnected || node(n.id) !== n) return;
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
      if ([...types, 'mix', 'result'].includes(type)) return newCard(type, pos[0] - 100, pos[1] - 20);
      const n = node(e.target.closest('article')?.id);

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
        if (!id || n?.type !== origin.type) return tell('拖到同类组件中');
        const target = e.target.closest('[data-toggle]');
        save();
        n.ids = n.ids.filter((v) => v !== id);
        n.ids.splice(target ? +target.dataset.toggle : n.ids.length, 0, id);
        render();
        return;
      }
      if (n && types.includes(n.type)) return upload(n, e.dataTransfer.files);

      const files = Array.from(e.dataTransfer.files);
      if (files.length)
        pop(
          e.clientX,
          e.clientY,
          types.map((k) => `<button value="${k}">加入${names[k]}</button>`).join(''),
          (k) => {
            newCard(k, ...pos);
            const fresh = node(sel);
            fresh.ids = [];
            render();
            upload(fresh, files);
          },
        );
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
      CS.disposeWire = null;
      A.persist();
    };
    if (!graph) reset();
    else {
      renderInitial();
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
