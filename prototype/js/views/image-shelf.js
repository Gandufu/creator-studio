(function () {
  'use strict';

  const { esc, state, shell, imageSession: A, imageTools: T, wirePlan: W, ICONS: I, desks: D } = CS;
  const im = state.image;
  const kinds = { person: '人像', wear: '服装', pose: '白模', style: '风格', scene: '场景' };
  const tabs = { assets: '素材', outputs: '生成记录', works: '作品' };
  const btn = (k, t, p = false, disabled = false) =>
    `<button data-sf="${k}" class="btn btn-${p ? 'primary' : 'secondary'}" ${disabled ? 'disabled' : ''}>${t}</button>`;
  const act = (root, key, fn) => {
    const el = root.querySelector(`[data-sf="${key}"]`);
    if (el) el.onclick = fn;
  };
  const badge = (s) => `<span class="sf-label">${esc(s)}</span>`;
  const stamp = (run) =>
    run.created
      ? new Date(run.created).toLocaleString('zh-CN', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '本地批次';
  function runs(b) {
    return [...Object.values(b.runs), ...(b.past || [])].sort((a, b) => (b.created || 0) - (a.created || 0));
  }
  function openRun(b, run, index) {
    if (W.board() !== b) return;
    const k = run.branch || Object.keys(b.runs).find((k) => b.runs[k] === run);
    if (!k) return;
    if (b.runs[k] !== run) {
      b.past = b.past.filter((v) => v.id !== run.id);
      if (b.runs[k]) b.past.unshift({ ...b.runs[k], branch: k });
      b.runs[k] = run;
    }
    run.active = index ?? run.active;
    state.wireReview = b.last = k;
    shell.closeDialog();
    A.persist();
    CS.navigate('img-studio', 'review');
  }
  function history() {
    const b = W.create(),
      rows = runs(b);
    shell.openDialog({
      title: '批次记录',
      body: `<div class="sf-history">${rows.map((v, i) => `<button data-h="${i}"><img src="${esc(A.frame(v.items[0]).img)}" alt=""><span>${esc(v.draft.title)}<small>${stamp(v)} · ${v.id.slice(0, 6)} · ${v.remaining ? '试拍' : '组图'}</small></span><b>${v.items.filter((o) => A.frame(o).review?.result === '通过').length} / ${v.items.length} 通过</b></button>`).join('') || '暂无画布批次'}</div>`,
      onMount(body) {
        body.querySelectorAll('[data-h]').forEach((el) => (el.onclick = () => openRun(b, rows[+el.dataset.h])));
      },
    });
  }
  function send(entry) {
    shell.closeDialog();
    if (CS.shelfTarget) return CS.shelfTarget(entry);
    CS.shelfItem = entry;
    CS.navigate('img-studio', 'wire');
  }
  async function convert(img, name, kind) {
    const id = 'user' + A.id(),
      item = { id, kind, img, name, source: '成图复用' };
    if (kind === 'style')
      item.style = {
        id,
        name,
        swatches: await CS.imageEngine.palette(img),
        prompt: '取色与明暗关系，保留人物固有色。',
        files: [{ img, role: '取色' }],
      };
    return item;
  }
  function asRef(img, name) {
    const b = W.create();
    shell.openDialog({
      title: '用作参考',
      body: `<div class="sf-ref"><img src="${esc(img)}" alt=""><div><h3>${esc(name)}</h3><select id="sfRole" class="select">${Object.entries(
        kinds,
      )
        .map(([k, t]) => `<option value="${k}">${t}参考</option>`)
        .join('')}</select></div></div>`,
      foot: btn('cancel', '取消') + btn('send', '放入画布', true),
      onMount(body, f) {
        act(f, 'cancel', shell.closeDialog);
        act(f, 'send', async (e) => {
          const k = body.querySelector('select').value;
          e.currentTarget.disabled = true;
          try {
            const v = await convert(img, name, k);
            if (!body.querySelector('#sfRole') || W.board() !== b) return;
            b.uploads[v.id] = v;
            A.persist();
            send({ kind: k, ids: [v.id], separate: true });
          } catch {
            shell.toast('无法读取参考图');
            f.querySelector('[data-sf=send]').disabled = false;
          }
        });
      },
    });
  }
  function assets(b, bank) {
    const rows = new Map();
    for (const v of Object.values(bank)) {
      if (v.snapshotOf || !kinds[v.kind]) continue;
      const key = v.kind + '-' + (v.asset || v.id);
      if (!rows.has(key))
        rows.set(key, {
          kind: v.kind,
          asset: v.asset,
          ids: [],
          imgs: [],
          labels: [],
          name: v.pack || v.name,
          source: v.source,
        });
      let row = rows.get(key);
      if (!row.imgs.includes(v.img)) {
        row.ids.push(v.id);
        row.imgs.push(v.img);
        row.labels.push(v.name);
      }
    }
    const featured = ['snow', 'snow-dress', 'snow-red-robe', 'snow-side', 'snow-down', 'snow-stand', 'snow-light'];
    for (const r of rows.values()) {
      r.name =
        { snow: '雪落窗前 · 青衣', 'snow-dress': '青瓷 · 轻纱披帛', 'snow-red-robe': '绛红 · 轻纱披帛' }[r.asset] ||
        r.name;
      if (r.kind === 'style') {
        const files = bank[r.ids[0]].style?.files;
        if (files) {
          r.imgs = files.map((x) => x.img);
          r.labels = files.map((x) => x.role);
        }
      }
      r.meta =
        kinds[r.kind] +
        ' · ' +
        (r.imgs.length > 1
          ? r.imgs.length + ' 张套包'
          : r.source === '本地导入'
            ? '本地导入'
            : r.labels[0] === r.name
              ? '单张'
              : r.labels[0]);
      r.rank = b.uploads[r.ids[0]] ? -1 : featured.includes(r.asset) ? featured.indexOf(r.asset) : 100;
    }
    return [...rows.values()].sort((x, y) => x.rank - y.rank);
  }
  function outputs(b) {
    const seen = new Map(),
      rows = [];
    const all = [...CS.series.runs(), ...runs(b), ...Object.values(im.quickRuns || {}).filter((v) => v.projectId === A.space())].sort(
      (a, b) => b.created - a.created,
    );
    for (const run of all)
      run.items.forEach((o, i) => {
        for (let j = o.versions.length - 1; j >= 0; j--) {
          const v = o.versions[j],
            key = o.id + '-' + j;
          if (v.pending || seen.get(key)?.has(v.img)) continue;
          if (!seen.has(key)) seen.set(key, new Set());
          seen.get(key).add(v.img);
          const r = v.recipe || o.recipe;
          rows.push({
            name: r.name || run.draft.title,
            imgs: [v.img],
            meta: `${D.pad(r.order)} 镜 · v${j + 1} · ${v.review?.result || '待审'}`,
            source: v.origin,
            run,
            i,
            j,
            r,
          });
        }
      });
    return rows;
  }
  function works() {
    return im.works
      .filter((w) => w.projectId === A.space())
      .map((w) => ({ work: w, name: w.title, imgs: w.images, meta: w.status + ' · ' + w.count + ' 张' }));
  }
  function inspect(row, b) {
    const { run, r, kind } = row;
    if (row.work) return CS.openImageWork(row.work);
    const desc = run
      ? `${esc(run.draft.title)} · ${esc(row.source)} · ${stamp(run)}`
      : row.source?.startsWith('https://')
        ? '原帖参考'
        : esc(row.source || '素材库');
    const minis = row.imgs
      .map(
        (img, i) =>
          `<button data-img="${i}" aria-pressed="${i === 0}"><img src="${esc(img)}" alt=""><span>${esc(row.labels?.[i]?.split(' · ').pop() || '')}</span></button>`,
      )
      .join('');
    shell.openDialog({
      title: row.name,
      wide: true,
      body: `<div class="sf-inspect"><div><img class="sf-hero" src="${esc(row.imgs[0])}" alt=""><div class="sf-minis">${minis}</div></div><section>${badge(row.meta)}<h2>${esc(row.name)}</h2><p>${desc}</p>
 ${run ? `<h4>本镜配方</h4><div class="sf-reflist">${r.refs.map((v) => `<img src="${esc(v.img)}" title="${esc(v.name)}" alt="">`).join('')}</div><p>${esc(r.input.prompt)}</p><small>${esc(r.input.model)} · ${esc(r.input.ratio)} · ${esc(r.input.resolution)}</small>` : `<h4>套包内容</h4>${row.labels.map((x, i) => `<p>${D.pad(i)}　${esc(x)}</p>`).join('')}`}
 <div class="sf-actions">${btn('dl', '下载本张')}${run?btn('pin','放到画布'):''}${run?.draft.wire || run?.draft.series ? btn('review', '回到审片') : ''}</div></section></div>`,
      foot: run
        ? btn('ref', '用作参考') + (run.draft.wire ? btn('copy', '复制整组') + btn('one', '复用本镜', true) : '')
        : (row.ids.length > 1 ? btn('single', '仅用本张') : '') +
          btn('full', row.imgs.length > 1 ? '整套加入' : '加入画布', true),
      onMount(body, f) {
        let n = 0;
        body.querySelectorAll('[data-img]').forEach(
          (el) =>
            (el.onclick = () => {
              n = +el.dataset.img;
              body.querySelector('.sf-hero').src = row.imgs[n];
              body.querySelectorAll('[data-img]').forEach((v) => v.setAttribute('aria-pressed', el === v));
            }),
        );
        act(body,'pin',()=>send({...row,pin:true}));
        act(body, 'dl', () => T.download(row.imgs[n], row.name + '-' + (n + 1)));
        act(body, 'review', () => {
          if(run.draft.series)return CS.series.openOutput(run,run.items[row.i],row.j);
          run.items[row.i].version = row.j;
          openRun(b, run, row.i);
        });
        act(f, 'ref', () => asRef(row.imgs[n], row.name));
        act(f, 'single', () => send({ kind, ids: [row.ids[n]] }));
        act(f, 'full', () => send(row));
        for (const k of ['one', 'copy'])
          act(f, k, () => {
            shell.closeDialog();
            const shots = structuredClone(run.items);
            shots[row.i].version = row.j;
            W.reopen({ projectId: A.space(), draft: run.draft, shots }, k === 'one' ? row.i : undefined);
          });
      },
    });
  }
  function importPack(b, done, files) {
    const list = Array.from(files);
    if (!list.length) return;
    shell.openDialog({
      title: '导入素材',
      body: `<div class="is-form"><label class="is-field">用途<select class="select" id="packKind">${Object.entries(
        kinds,
      )
        .map(([k, v]) => `<option value="${k}">${v}</option>`)
        .join('')}</select></label>
 <label class="is-field">名称<input class="input" id="packName" value="${esc(list[0].name.replace(/\.[^.]+$/, ''))}"></label>
 <select class="select" id="packMode"><option value="together">合为一个套包 · ${list.length} 张</option><option value="single">分别入库</option></select>
 <div id="sfFiles">${list.map((v, i) => `<div><span>${esc(v.name)}</span><input class="input" aria-label="第 ${i + 1} 张视角" value="${['正面', '侧面', '背面'][i] || '细节 ' + (i + 1)}"></div>`).join('')}</div><small id="sfIssue"></small></div>`,
      foot: btn('cancel', '取消') + btn('import', '确认导入', true),
      onMount(body, f) {
        const q = (id) => body.querySelector('#' + id);
        act(f, 'cancel', shell.closeDialog);
        const refresh = () => {
          q('sfFiles').hidden = q('packMode').value === 'single';
          const roles = {
            scene: ['全景', '中景', '细节'],
            person: ['正面', '侧面', '斜侧'],
            wear: ['正面', '侧面', '背面'],
            style: ['取色', '光影', '质感'],
            pose: ['白模', '骨架', '深度'],
          };
          q('sfFiles')
            .querySelectorAll('input')
            .forEach((el, i) => (el.value = roles[q('packKind').value][i] || '细节 ' + (i + 1)));
        };
        q('packKind').onchange = refresh;
        q('packMode').onchange = refresh;
        refresh();
        act(f, 'import', async (e) => {
          const name = q('packName').value.trim(),
            kind = q('packKind').value,
            group = q('packMode').value === 'together',
            asset = A.id(),
            inputs = Array.from(q('sfFiles').querySelectorAll('input')).map((x) => x.value.trim());
          if (!name) return (q('sfIssue').textContent = '填写名称后导入');
          const button = e.currentTarget;
          button.disabled = true;
          try {
            const batch = [];
            for (const [i, file] of list.entries()) {
              const img = await T.readPhoto(file);
              if (batch.some((v) => v.img === img)) continue;
              const v = await convert(img, group ? name + ' · ' + inputs[i] : file.name, kind);
              v.source = '本地导入';
              if (group) {
                v.asset = asset;
                v.pack = name;
              }
              batch.push(v);
            }
            if (!button.isConnected || W.board() !== b) return;
            if (group && kind === 'style') {
              batch[0].style.files = batch.map((v, i) => ({ img: v.img, role: inputs[i] }));
              batch[0].style.name = name;
              batch.splice(1);
            }
            for (const x of batch) b.uploads[x.id] = x;
            shell.closeDialog();
            b.shelfTab = 'assets';
            A.persist();
            done(kind);
            shell.toast('已导入 ' + name);
          } catch {
            if (q('sfIssue')) q('sfIssue').textContent = '有图片无法读取，请检查格式';
            button.disabled = false;
          }
        });
      },
    });
  }

  function mount(host, b, docked = false) {
    let kind = 'all',
      query = '',
      page = 0,
      rows = [];
    host.className = 'shelf ' + (docked ? 'sf-dock' : 'sf-page page-wide');
    host.innerHTML = `<div class="sf-top"><div><h2>${docked ? '素材库' : '统一素材库'}</h2><small>${esc(CS.projectName(A.space()))} · 本地</small></div><div class="sf-actions">${docked ? '<button data-sf="expand" title="展开素材库">↗</button>' : btn('canvas', '回到画布')}${btn('add', I.upload + ' 导入', true)}</div></div>
 <input type="file" multiple hidden accept="image/jpeg,image/png,image/webp" id="sfUpload"><div class="sf-bar"><nav></nav><div class="sf-search"><input class="input" type="search" placeholder="搜索素材、套包或作品"></div></div>
 <div class="sf-filters"></div><div class="sf-list"></div><div class="sf-foot"></div>`;
    const q = (s) => host.querySelector(s);
    act(host, 'expand', () => CS.navigate('img-library'));
    act(host, 'canvas', () => CS.navigate('img-studio', 'wire'));
    act(host, 'add', () => q('#sfUpload').click());
    const upload = (files) =>
      importPack(
        b,
        (k) => {
          kind = k;
          q('input[type=search]').value = query = '';
          page = 0;
          draw();
          CS.refreshBank?.();
        },
        files,
      );
    q('#sfUpload').onchange = (e) => {
      upload(e.target.files);
      e.target.value = '';
    };
    host.ondragover = (e) => e.preventDefault();
    host.ondrop = (e) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
    };
    q('input[type=search]').oninput = (e) => {
      query = e.target.value.trim().toLowerCase();
      page = 0;
      draw();
    };
    function draw() {
      const bank = W.catalog(b),
        tab = b.shelfTab || 'assets',
        raw = { assets: assets(b, bank), outputs: outputs(b), works: works() };
      q('nav').innerHTML = Object.entries(tabs)
        .map(
          ([k, v]) =>
            `<button data-sftab="${k}" aria-pressed="${k === tab}">${v}${docked ? '' : ' <small>' + raw[k].length + '</small>'}</button>`,
        )
        .join('');
      const filters =
        tab === 'assets'
          ? { all: '全部', ...kinds }
          : tab === 'outputs'
            ? { all: '全部', pass: '通过', rest: '待处理' }
            : { all: '全部', draft: '草稿', final: '定稿' };
      if (!Object.hasOwn(filters, kind)) kind = 'all';
      q('.sf-filters').innerHTML =
        Object.entries(filters)
          .map(([k, v]) => `<button data-kindfilter="${k}" aria-pressed="${k === kind}">${v}</button>`)
          .join('') + (tab === 'outputs' ? btn('past', '批次记录') : '');
      act(host, 'past', history);
      host.querySelectorAll('[data-sftab]').forEach(
        (el) =>
          (el.onclick = () => {
            b.shelfTab = el.dataset.sftab;
            query = q('input[type=search]').value = '';
            page = 0;
            kind = 'all';
            draw();
          }),
      );
      host.querySelectorAll('[data-kindfilter]').forEach(
        (el) =>
          (el.onclick = () => {
            kind = el.dataset.kindfilter;
            page = 0;
            draw();
          }),
      );
      const results = raw[tab].filter((r) => {
        const category =
          r.kind ||
          (r.work ? (r.work.status === '定稿' ? 'final' : 'draft') : r.meta.endsWith('通过') ? 'pass' : 'rest');
        return (
          (kind === 'all' || kind === category) &&
          [r.name, r.meta, r.run?.draft.title, ...(r.labels || [])].join(' ').toLowerCase().includes(query)
        );
      });
      const size = docked ? 16 : 24,
        total = Math.max(1, Math.ceil(results.length / size));
      page = Math.min(page, total - 1);
      rows = results.slice(page * size, page * size + size);
      q('.sf-list').innerHTML =
        rows
          .map((r, i) => {
            const imgs = r.imgs;
            const label =
              r.kind === 'person' && r.asset === 'snow'
                ? 'sf-face'
                : r.kind === 'wear'
                  ? 'sf-garment'
                  : r.kind === 'pose'
                    ? 'sf-rig'
                    : '';
            return `<div class="sf-card ${label}" data-card="${i}" draggable="true" tabindex="0" role="button" title="${esc(r.name)}"><div class="sf-art"><img src="${esc(imgs[0])}" alt="" draggable="false">${imgs.length > 1 ? `<span>${imgs.length} 张</span>` : ''}${
              r.kind === 'style'
                ? `<div class="sf-colors">${(bank[r.ids[0]].style.swatches || [])
                    .filter((x) => /^#[a-f\d]{6}$/i.test(x))
                    .map((x) => `<i style="background:${x}"></i>`)
                    .join('')}</div>`
                : ''
            }</div>
 <div class="sf-caption"><b>${esc(r.name)}</b><small>${esc(r.meta)}</small><button title="${r.kind ? '加入画布' : '用作参考'}" data-place="${i}">＋</button></div></div>`;
          })
          .join('') ||
        `<div class="sf-empty">${query ? '没有匹配的素材' : tab === 'outputs' ? '暂无生成产物' : '暂无素材'}${btn('reset', query ? '清空搜索' : tab === 'outputs' ? '去创作' : '导入素材')}</div>`;
      q('.sf-list').scrollTop = 0;
      act(host, 'reset', () => {
        if (query) {
          query = q('input[type=search]').value = '';
          draw();
        } else if (tab === 'outputs') {
          if (docked) {
            b.shelfTab = 'assets';
            draw();
          } else CS.navigate('img-studio', 'wire');
        } else q('#sfUpload').click();
      });
      host.querySelectorAll('[data-card]').forEach((el) => {
        const r = rows[+el.dataset.card];
        el.onclick = (e) => {
          if (e.target.closest('[data-place]')) return r.kind ? send(r) : asRef(r.imgs[0], r.name);
          inspect(r, b);
        };
        el.onkeydown = (e) => {
          if (e.key === 'Enter' && e.target === el) el.click();
        };
        el.ondragstart = (e) => e.dataTransfer.setData('text/x-shelf', el.dataset.card);
      });
      q('.sf-foot').innerHTML =
        `<small>${results.length} 项</small><div>${total > 1 ? btn('prev', '‹', false, page === 0) + ' ' + (page + 1) + ' / ' + total + ' ' + btn('next', '›', false, page === total - 1) : ''}</div>` +
        (docked
          ? ''
          : `<div>${btn('chars', '角色档案')}${btn('refs', '参考图库')}${btn('works', '作品管理')}</div>`);
      for (const key of ['chars', 'refs', 'works']) act(host, key, () => CS.navigate('img-' + key));
      act(host, 'prev', () => {
        page--;
        draw();
      });
      act(host, 'next', () => {
        page++;
        draw();
      });
    }
    draw();
    return { draw, get: (i) => rows[i] };
  }
  CS.views['img-library'] = (stage) => {
    stage.className = 'stage no-scroll';
    stage.innerHTML = '<section></section>';
    mount(stage.firstChild, W.create());
  };
  CS.shelf = { mount, history, asRef, convert, inspect };
})();
