(function () {
  'use strict';
  const { state, esc, shell, imageTools: tools, imageEngine: E } = CS,
    im = state.image;
  const template = structuredClone(im.characters[0].groups);
  const validatedLink = (value) =>
    typeof value === 'string' && /^https:\/\/x\.com\/[\w]+\/status\/\d+$/.test(value) ? value : undefined;
  const reference = (c) => c.approvedRefs?.[0]?.img || c.avatar;
  const source = (c) =>
    ({
      upload: '图片导入',
      sheet: '整板切片',
      create: '本地样稿',
      extract: '作品取材',
      file: '角色文件',
      X: 'X 原帖',
    })[c.source] || '示例';
  function show(c) {
    im.activeCharId = c.id;
    CS.navigate('img-card');
  }
  function added(c) {
    Object.assign(CS.hub.viewState('characters'), { page: 0, query: '', filter: '全部' });
    show(c);
  }
  // One portable file contains the current views and identity references, never the source canvas.
  async function download(c) {
    const sources = [
      ...new Set([
        c.avatar,
        c.cover || c.avatar,
        ...Object.values(c.slices),
        ...(c.anchors || []),
        ...(c.approvedRefs || []).map((r) => r.img),
      ]),
    ];
    const images = [];
    for (const src of sources) {
      if (src.startsWith('data:image/')) images.push(src);
      else {
        if (!src.startsWith('assets/')) throw Error('有图片无法导出');
        const response = await fetch(src);
        if (!response.ok) throw Error('有图片无法导出');
        images.push(await tools.readPhoto(await response.blob()));
      }
    }
    const payload = {
      format: 'creator-studio.character.v1',
      sourceUrl: c.sourceUrl,
      name: c.name,
      fixedTraits: c.fixedTraits,
      stripNativeOutfit: c.stripNativeOutfit,
      avatar: sources.indexOf(c.avatar),
      cover: sources.indexOf(c.cover || c.avatar),
      baseAccepted: !!c.baseAccepted,
      images,
      slots: Object.entries(c.slices).map(([slot, img]) => ({
        slot: +slot,
        sourceUrl: c.plateHistory?.[slot]?.[c.plateVersion?.[slot] ?? c.plateHistory[slot].length - 1]?.sourceUrl,
        image: sources.indexOf(img),
        origin: c.plateHistory?.[slot]?.[c.plateVersion?.[slot] ?? c.plateHistory[slot].length - 1]?.origin,
      })),
      anchors: c.anchors?.map((img) => sources.indexOf(img)),
      references: c.approvedRefs?.map((r) => ({
        image: sources.indexOf(r.img),
        label: r.label,
        sourceUrl: r.sourceUrl,
      })),
    };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    link.download = c.name.replace(/[^\w\u4e00-\u9fff-]+/g, '-') + '.character.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function importFile(file, active) {
    const data = JSON.parse(await file.text());
    const { images, slots, anchors = [], references = [], fixedTraits = [] } = data;
    if (
      data.format !== 'creator-studio.character.v1' ||
      typeof data.name !== 'string' ||
      !Array.isArray(images) ||
      images.length > 38 ||
      !Array.isArray(slots) ||
      !slots.length ||
      slots.length > 32 ||
      !Array.isArray(anchors) ||
      anchors.length > 2 ||
      !Array.isArray(references) ||
      references.length > 2 ||
      !Array.isArray(fixedTraits) ||
      !fixedTraits.every((x) => typeof x === 'string')
    )
      throw Error();
    for (const img of images) {
      if (typeof img !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(img))
        throw Error();
      await E.load(img);
    }
    const resolve = (i) => {
      if (!Number.isInteger(i) || !images[i]) throw Error();
      return images[i];
    };
    const c = {
      name: data.name,
      avatar: resolve(data.avatar),
      cover: resolve(data.cover ?? data.avatar),
      id: tools.id(),
      fixedTraits,
      source: 'file',
      sourceUrl: validatedLink(data.sourceUrl),
      palette: [],
      groups: structuredClone(template),
      slices: {},
      plateHistory: {},
      stripNativeOutfit: data.stripNativeOutfit !== false,
      rights: '待核对',
    };
    for (const item of slots) {
      if (!Number.isInteger(item.slot) || item.slot < 0 || item.slot >= 32 || c.slices[item.slot]) throw Error();
      const img = resolve(item.image);
      c.slices[item.slot] = img;
      c.plateHistory[item.slot] = [
        {
          img,
          sourceUrl: validatedLink(item.sourceUrl),
          origin: typeof item.origin === 'string' ? item.origin : '导入',
        },
      ];
    }
    if (anchors.length) c.anchors = anchors.map(resolve);
    if (references.length)
      c.approvedRefs = references.map((r) => ({
        img: resolve(r.image),
        label: String(r.label || '身份参考'),
        sourceUrl: validatedLink(r.sourceUrl),
      }));
    c.baseAccepted = !!data.baseAccepted && [0, 5, 6, 7].every((n) => c.slices[n]);
    if (!active()) return;
    shell.openDialog({
      title: '导入角色卡',
      body: `<div class="is-form"><div class="rc-preview"><img src="${esc(reference(c))}" alt=""><div><b>${slots.length} / 32 格</b><p>${esc(fixedTraits.join('、'))}</p></div></div>
      <label class="is-field">角色名称<input id="rcName" class="input" maxlength="64" value="${esc(c.name)}"></label></div>`,
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="rcConfirm">确认导入</button>',
      onMount(body, foot) {
        foot.querySelector('#rcConfirm').onclick = () => {
          c.name = body.querySelector('#rcName').value.trim();
          if (!c.name) return shell.toast('填写角色名称');
          im.characters.unshift(c);
          shell.closeDialog();
          added(c);
        };
      },
    });
  }
  const posts = () =>
    im.cases
      .filter((c) => c.media?.length && /^https:\/\/x\.com\/yueliangji62497\/status\/\d+$/.test(c.sourceUrl))
      .sort((a, b) => Number(b.id === 'snow-post') - Number(a.id === 'snow-post'));
  const position = {
    'snow-post': [8, 6],
    'x-book': [6, 5],
    'x-robe': [2, 6],
    'x-bloom': [7, 8],
    'x-night': [6, 7],
    'x-river': [7, 8],
    'x-pine': [7, 8],
  };
  const photoRows = () =>
    posts().flatMap((p) =>
      p.media.map((m, i) => ({
        img: m.img,
        name: m.label || p.title,
        title: p.title,
        link: p.sourceUrl,
        slot: position[p.id]?.[i],
        origin: '原帖',
      })),
    );
  function sourceWall(active) {
    let n = 0;
    return `<div class="origin-wall">${posts()
      .map(
        (p) => `<section>
      <div><b>${esc(p.title)}</b><a href="${esc(p.sourceUrl)}" target="_blank" rel="noreferrer">原帖 ↗</a></div>
      <div>${p.media.map((m) => `<button type="button" draggable="true" data-sourcepic="${n++}" aria-pressed="${active === m.img}" title="${esc(m.label || p.title)}"><img src="${esc(m.img)}" alt="${esc(m.label || p.title)}"></button>`).join('')}</div>
      </section>`,
      )
      .join('')}</div>`;
  }
  const slotLabels = [
    '全身正面',
    '全身侧面',
    '全身背面',
    '斜前',
    '斜后',
    '脸部正面',
    '脸部侧面',
    '脸部 45°',
    '俯视',
    '仰视',
    ...template.expressions,
    ...template.details,
    ...template.hair,
  ];
  let draft;
  function start(mode = 'posts', photo) {
    draft = {
      mode,
      pool: [],
      slots: {},
      name: '',
      traits: '',
      selected: null,
      main: null,
      assist: null,
      focus: 5,
      tab: mode,
      cols: 2,
      rows: 2,
    };
    if (photo) {
      draft.selected = photo;
      draft.name = photo.title || photo.name;
      draft.slots[photo.slot ?? 5] = photo;
      draft.focus = photo.slot ?? 5;
      if (photo.slot !== 2) draft.main = photo;
    }
    CS.navigate('img-cast');
  }
  CS.views['img-cast'] = (stage) => {
    const d = (draft ??= {
      mode: 'posts',
      tab: 'posts',
      slots: {},
      pool: [],
      name: '',
      traits: '',
      focus: 5,
      cols: 2,
      rows: 2,
    });
    const imported = d.mode === 'import',
      sources = photoRows(),
      work = im.works.flatMap((w) =>
        w.images.map((img, i) => ({ img, title: w.title, name: w.title + ' · ' + (i + 1), origin: '作品' })),
      );
    const presets = ['ref0', 'ref1', 'ref2', 'face0', ...Array.from({ length: 12 }, (_, i) => 'cast' + i)].map(
      (k, i) => ({
        img: E.path(k),
        title: ['林晚', '许川', '小岚', '安娜'][Math.floor(i / 4)],
        name: ['正面', '斜侧', '侧面', '全身'][i % 4],
        slot: [5, 7, 6, 0][i % 4],
        origin: '本地样稿',
      }),
    );
    const q = (s) => stage.querySelector(s);
    stage.className = 'stage no-scroll';
    stage.innerHTML = `<div class="cast-work"><header class="dt-head"><h2>${imported ? '导入角色卡' : '新建角色'}</h2>
      <input class="input" id="mkTitle" maxlength="64" value="${esc(d.name)}" placeholder="角色名称" aria-label="角色名称">
      <span class="is-space"></span><button class="btn btn-secondary" id="castCancel">取消</button><button class="btn btn-primary" id="mkSave">${imported ? '确认导入' : '创建角色'}</button></header>
      <div class="cast-layout"><aside class="cast-sources"><div class="pm-chips">${(imported
        ? [
            ['import', '图片或文件'],
            ['sheet', '整板切片'],
          ]
        : [
            ['posts', 'X 原帖'],
            ['works', '作品'],
            ['preset', '样稿'],
            ['import', '本地'],
          ]
      )
        .map(([k, n]) => `<button data-source="${k}">${n}</button>`)
        .join('')}</div><div id="castPool"></div></aside>
      <section class="cast-grid-area"><div class="cast-count"><b>角色设定</b><small id="castCount"></small><span class="is-space"></span><small>点选或拖入图片</small></div><div id="castBoard"></div></section>
      <aside class="cast-inspector"><div id="castPhoto"></div>
      <label class="is-field">固定特征<textarea class="textarea" rows="3" id="mkNote" placeholder="脸型、五官、发型等">${esc(d.traits)}</textarea></label>
      <div id="castRefs"></div></aside></div></div>`;
    q('#mkTitle').oninput = (e) => (d.name = e.target.value);
    q('#mkNote').oninput = (e) => (d.traits = e.target.value);
    q('#castCancel').onclick = () => {
      draft = null;
      CS.navigate('img-chars');
    };
    const locate = (x) => Object.keys(d.slots).find((k) => d.slots[k].img === x?.img);
    function place(photo, n) {
      if (!photo) return;
      const before = locate(photo),
        other = d.slots[n];
      if (before != null && +before !== n) {
        if (other) d.slots[before] = other;
        else delete d.slots[before];
      }
      d.armed = null;
      d.slots[n] = photo;
      d.selected = photo;
      d.focus = n;
      if (!d.name) q('#mkTitle').value = d.name = photo.title || photo.name;
      if (!d.main || locate(d.main) == null) d.main = n === 2 ? null : photo;
      if (locate(d.assist) == null || d.assist?.img === d.main?.img) d.assist = null;
      draw();
    }
    function choose(x) {
      const used = locate(x);
      if (used != null) {
        d.selected = d.slots[used];
        d.focus = +used;
        draw();
        return;
      }
      const free = [d.armed, x.slot, d.focus, 5, 7, 6, 0, ...slotLabels.keys()].find((n) => n != null && !d.slots[n]);
      if (free == null) {
        shell.toast('已放满 32 格，可拖动替换');
        return;
      }
      place(x, free);
    }
    let drag;
    const thumb = (x, k) =>
      `<button draggable="true" data-candidate="${k}" title="${esc(x.name)}"><img src="${esc(x.img)}" alt=""><small>${esc(x.name)}</small></button>`;
    function pool() {
      const host = q('#castPool'),
        sheet = d.tab === 'sheet';
      stage
        .querySelectorAll('[data-source]')
        .forEach((el) => el.setAttribute('aria-pressed', el.dataset.source === d.tab));
      const list = d.tab === 'posts' ? sources : d.tab === 'works' ? work : d.tab === 'preset' ? presets : d.pool;
      host.innerHTML =
        d.tab === 'posts'
          ? `<p>@yueliangji62497 · ${posts().length} 帖</p>${sourceWall(d.selected?.img)}`
          : `${
              ['import', 'sheet'].includes(d.tab)
                ? `<label class="mk-upload">${sheet ? '选择设定板' : '添加图片或角色文件'}<input type="file" hidden ${sheet ? '' : 'multiple'} id="mkFiles" accept="image/png,image/jpeg,image/webp${sheet ? '' : ',.json'}"></label>
        ${sheet ? `<div class="cast-sheet"><label>列<input type="number" class="input" min="1" max="32" id="mkCols" value="${d.cols}"></label><label>行<input type="number" class="input" min="1" max="32" id="mkRows" value="${d.rows}"></label><button id="mkCut" class="btn btn-secondary">切片</button></div>${d.sheet ? `<img id="mkImage" src="${d.sheet}" alt="设定板">` : ''}` : '<p>同一人物 · 1–32 张，或角色卡 JSON</p>'}`
                : ''
            }
        ${
          d.tab === 'preset'
            ? Array.from(
                { length: 4 },
                (_, i) =>
                  `<div class="cast-set"><b>${presets[i * 4].title}</b><button data-set="${i}">用这四张</button></div><div class="cast-samples">${presets
                    .slice(i * 4, i * 4 + 4)
                    .map((x, j) => thumb(x, i * 4 + j))
                    .join('')}</div>`,
              ).join('')
            : `<div class="cast-samples">${list.map(thumb).join('')}</div>`
        }`;
      host.querySelectorAll('[data-candidate],[data-sourcepic]').forEach((el) => {
        const x = list[+(el.dataset.candidate ?? el.dataset.sourcepic)];
        el.onclick = () => choose(x);
        el.ondragstart = (e) => {
          drag = x;
          e.dataTransfer.setData('text/plain', x.name);
        };
        el.ondragend = () => (drag = null);
      });
      host.querySelectorAll('[data-set]').forEach(
        (el) =>
          (el.onclick = () => {
            const set = presets.slice(+el.dataset.set * 4, +el.dataset.set * 4 + 4);
            for (const x of set) place(x, x.slot);
            d.main = set[0];
            d.assist = set[1];
            d.selected = set[0];
            d.focus = 5;
            draw();
          }),
      );
      const input = q('#mkFiles');
      if (!input) return;
      const valid = () => input.isConnected && draft === d;
      function append(images) {
        if (!valid()) return;
        const order =
          images.length === 32
            ? Array.from(slotLabels.keys())
            : [5, 7, 6, 0, ...Array.from(slotLabels.keys()).filter((i) => ![5, 7, 6, 0].includes(i))];
        const free = order.filter((i) => !d.slots[i]);
        if (images.length > free.length) return shell.toast('剩余 ' + free.length + ' 格');
        d.pool.push(...images);
        images.forEach((x, i) => place(x, free[i]));
        d.selected = images[0];
        d.focus = +locate(d.selected);
        if (images.length === 32) {
          d.main = d.slots[5];
          d.selected = d.main;
          d.focus = 5;
        }
        pool();
        draw();
      }
      input.onchange = async () => {
        const files = [...input.files];
        if (!files.length) return;
        try {
          if (!sheet && files.some((f) => /\.json$/i.test(f.name))) {
            if (files.length !== 1) return shell.toast('一次选择一个角色文件');
            return await importFile(files[0], valid);
          }
          if (files.length > 32) return shell.toast('一次最多导入 32 张');
          const images = await Promise.all(
            files.map(async (f) => ({
              img: await tools.readPhoto(f),
              name: f.name.replace(/\.[^.]+$/, ''),
              origin: '导入',
            })),
          );
          if (!valid()) return;
          if (sheet) {
            d.sheet = images[0].img;
            pool();
          } else append(images);
        } catch {
          if (valid()) shell.toast('无法读取文件，请检查图片或角色卡格式');
        }
      };
      if (sheet) {
        q('#mkCols').oninput = (e) => (d.cols = +e.target.value);
        q('#mkRows').oninput = (e) => (d.rows = +e.target.value);
        q('#mkCut').onclick = async () => {
          if (!d.sheet) return shell.toast('先选择设定板');
          if (![d.cols, d.rows].every((n) => Number.isInteger(n) && n > 0) || d.cols * d.rows > 32)
            return shell.toast('切片数量应在 1–32 格');
          try {
            const imgs = await E.cut(d.sheet, d.cols, d.rows);
            append(imgs.map((img, i) => ({ img, name: '切片 ' + (i + 1), origin: '整板' })));
          } catch {
            shell.toast('无法切片');
          }
        };
      }
    }
    function draw() {
      const x = d.selected;
      q('#castCount').textContent = Object.keys(d.slots).length + ' / 32 格';
      q('#mkSave').disabled = !d.main;
      q('#mkSave').title = d.main ? '' : '选择看清五官的照片，设为身份主图';
      q('#castBoard').innerHTML = slotLabels
        .map((label, n) => {
          const cell = d.slots[n];
          return `<button data-cast-slot="${n}" draggable="${!!cell}" aria-pressed="${d.focus === n}"><div>${cell ? `<img src="${esc(cell.img)}" alt="">${cell.img === d.main?.img ? '<em>主图</em>' : cell.img === d.assist?.img ? '<em>辅助</em>' : ''}` : '＋'}</div><small>${esc(label)}</small></button>`;
        })
        .join('');
      q('#castBoard')
        .querySelectorAll('button')
        .forEach((el) => {
          const n = +el.dataset.castSlot;
          el.onclick = () => {
            if (!d.slots[n] && x) return place(x, n);
            d.selected = d.slots[n];
            d.armed = d.selected ? null : n;
            d.focus = n;
            draw();
          };
          el.ondragstart = (e) => {
            drag = d.slots[n];
            e.dataTransfer.setData('text/plain', drag.name);
          };
          el.ondragover = (e) => e.preventDefault();
          el.ondrop = (e) => {
            e.preventDefault();
            if (drag) place(drag, n);
            drag = null;
          };
          el.ondragend = () => (drag = null);
        });
      q('#castPool')
        .querySelectorAll('[data-sourcepic],[data-candidate]')
        .forEach((el) => {
          const src = el.querySelector('img').getAttribute('src');
          el.setAttribute('aria-pressed', src === x?.img);
          el.classList.toggle('used', locate({ img: src }) != null);
        });
      q('#castPhoto').innerHTML = x
        ? `<div class="cast-count"><b>${esc(slotLabels[d.focus])}</b>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noreferrer">X 原帖 ↗</a>` : ''}</div><img src="${esc(x.img)}" alt="${esc(x.name)}"><small>${esc(x.title || x.origin)} · ${esc(x.name)}</small>
        <div class="pm-chips"><button id="mkPrimary" aria-pressed="${x === d.main}">身份主图</button><button id="mkAssist" aria-pressed="${x === d.assist}" ${x === d.main ? 'disabled' : ''}>辅助参考</button><button id="mkRemove">移出</button></div>`
        : '<p>选择一张能看清五官的照片作为身份主图</p>';
      q('#castRefs').innerHTML = [d.main, d.assist]
        .map(
          (p, i) =>
            `<figure>${p ? `<img src="${esc(p.img)}" alt="">` : '<i>＋</i>'}<figcaption>${i ? '辅助参考' : '身份主图'}</figcaption></figure>`,
        )
        .join('');
      if (!x) return;
      q('#mkPrimary').onclick = () => {
        if (d.assist === x) d.assist = null;
        d.main = x;
        draw();
      };
      q('#mkAssist').onclick = () => {
        d.assist = d.assist === x ? null : x;
        draw();
      };
      q('#mkRemove').onclick = () => {
        delete d.slots[d.focus];
        if (d.main === x) d.main = null;
        if (d.assist === x) d.assist = null;
        d.selected = null;
        draw();
      };
    }
    stage.querySelectorAll('[data-source]').forEach(
      (el) =>
        (el.onclick = () => {
          d.tab = el.dataset.source;
          pool();
          draw();
        }),
    );
    q('#mkSave').onclick = () => {
      if (!d.main) return;
      const refs = [d.main, d.assist].filter(Boolean);
      const c = {
        id: tools.id(),
        name: d.name.trim() || d.main.name,
        source: d.main.link
          ? 'X'
          : d.main.origin === '整板'
            ? 'sheet'
            : d.main.origin === '作品'
              ? 'extract'
              : d.main.origin === '导入'
                ? 'upload'
                : 'create',
        avatar: d.main.img,
        sourceUrl: d.main.link,
        anchors: refs.map((x) => x.img),
        approvedRefs: refs.map((x) => ({ img: x.img, label: x.name, sourceUrl: x.link })),
        groups: structuredClone(template),
        slices: {},
        plateHistory: {},
        fixedTraits: d.traits
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        palette: [],
        stripNativeOutfit: true,
        rights: '待核对',
      };
      for (const [n, v] of Object.entries(d.slots)) {
        c.slices[n] = v.img;
        c.plateHistory[n] = [{ img: v.img, origin: v.origin, sourceUrl: v.link }];
      }
      draft = null;
      im.characters.unshift(c);
      added(c);
    };
    pool();
    draw();
  };
  CS.views['img-chars'] = (stage) => {
    state.selection = null;
    draft = null;
    const view = CS.hub.viewState('characters', { size: 12, query: '', filter: '全部' });
    stage.className = 'stage no-scroll';
    stage.innerHTML = `<section class="page-wide rc-list">
    <div class="hub-heading"><div><h1>角色卡</h1><small>${im.characters.length} 位角色</small></div>
    <div class="hub-actions"><button class="btn btn-secondary" id="rcImport">${CS.ICONS.upload} 导入角色卡</button><button class="btn btn-primary" id="rcCreate">＋ 新建角色</button></div></div>
    <div class="rc-origin"><div class="cast-count"><b>从原帖创建</b><small>@yueliangji62497 · ${posts().length} 帖</small></div>${sourceWall()}</div>
    <div class="rc-tools"><div class="hub-filter">${['全部', '已确认', '待确认'].map((k) => `<button data-rc-filter="${k}">${k}</button>`).join('')}</div><input class="input" type="search" value="${esc(view.query)}" placeholder="搜索角色或特征"></div>
    <div class="rc-grid"></div><div class="rc-pager"></div></section>`;
    const q = (x) => stage.querySelector(x);
    q('#rcCreate').onclick = () => start();
    stage
      .querySelectorAll('[data-sourcepic]')
      .forEach((el) => (el.onclick = () => start('posts', photoRows()[+el.dataset.sourcepic])));
    q('#rcImport').onclick = () => start('import');
    const grid = q('.rc-grid');
    function draw() {
      const rows = im.characters.filter(
        (c) =>
          (view.filter === '全部' || !!c.baseAccepted === (view.filter === '已确认')) &&
          [c.name, ...c.fixedTraits].join(' ').toLowerCase().includes(view.query.trim().toLowerCase()),
      );
      const page = CS.hub.paginate(q('.rc-pager'), rows, view, draw);
      stage
        .querySelectorAll('[data-rc-filter]')
        .forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.rcFilter === view.filter));
      grid.innerHTML =
        page
          .map((c, i) => {
            const count =
              c.id === 'char-linwan' && !c.slices
                ? 32
                : c.id === 'snow' && !c.initialPlates
                  ? new Set([...Object.keys(c.slices), '5', '7', '6', '0']).size
                  : Object.keys(c.slices || {}).length || 1;
            const refs = CS.continuity.refs(CS.continuity.snapshot(c.id), null, null).length;
            return `<article class="rc-item">
          <button class="rc-main" data-rc-open="${i}"><span class="rc-photo"><img src="${esc(c.cover || c.avatar)}" alt="${esc(c.name)}"><span>${source(c)}</span></span>
          <strong>${esc(c.name)}</strong></button>
          <div class="rc-meta"><span>${refs} 张身份参考</span><span>${count} / 32 格</span></div>
          <div class="rc-bottom"><span class="${c.baseAccepted ? 'ready' : ''}">${c.baseAccepted ? '定妆已确认' : '定妆待确认'}</span>
          <button data-rc-series="${i}">${CS.series.returnTitle ? '加入组图' : '新建组图'} ›</button></div>
        </article>`;
          })
          .join('') || '<div class="hub-empty">没有匹配的角色</div>';
      grid.querySelectorAll('[data-rc-open]').forEach((el) => (el.onclick = () => show(page[+el.dataset.rcOpen])));
      grid
        .querySelectorAll('[data-rc-series]')
        .forEach(
          (el) =>
            (el.onclick = () =>
              CS.series.returnTitle
                ? CS.series.bring('char', page[+el.dataset.rcSeries].id)
                : CS.series.fromCharacter(page[+el.dataset.rcSeries])),
        );
      grid.scrollTop = 0;
    }
    stage.querySelectorAll('[data-rc-filter]').forEach(
      (btn) =>
        (btn.onclick = () => {
          view.filter = btn.dataset.rcFilter;
          view.page = 0;
          draw();
        }),
    );
    q('input').oninput = (e) => {
      view.query = e.target.value;
      view.page = 0;
      draw();
    };
    draw();
  };
  CS.characters = {
    show,
    added,
    importFile,
    download,
    sourceWall,
    posts,
    start,
    get draftTitle() {
      return draft?.mode === 'import' ? '导入角色卡' : '新建角色';
    },
  };
})();
