(function () {
  'use strict';
  const { state, esc, shell, imageTools: tools, imageEngine: E } = CS,
    im = state.image;
  const template = structuredClone(im.characters[0].groups);
  const validatedLink = (value) =>
    typeof value === 'string' && /^https:\/\/x\.com\/[\w]+\/status\/\d+$/.test(value) ? value : undefined;
  const reference = (c) => CS.continuity.identityRefs(c)[0].img;
  function seedCharacters() {
    const studies = [
      ['xu', '许川', '轮廓分明'],
      ['lan', '小岚', ''],
      ['anna', '安娜', ''],
    ];
    for (const [i, [key, name, trait]] of studies.entries()) {
      const id = 'cast-study-' + key;
      const [front, angle, side, body] = [0, 1, 2, 3].map((j) => E.path('cast' + (4 * i + j)));
      if (im.characters.some((c) => c.id === id || c.avatar === front)) continue;
      const slices = { 5: front, 7: angle, 6: side, 0: body };
      im.characters.push({
        id,
        name,
        source: 'create',
        rights: '待核对',
        avatar: front,
        anchors: [front, angle],
        fixedTraits: [trait].filter(Boolean),
        stripNativeOutfit: true,
        palette: [],
        groups: structuredClone(template),
        slices,
        plateHistory: Object.fromEntries(
          Object.entries(slices).map(([slot, img]) => [slot, [{ img, origin: '本地样稿' }]]),
        ),
      });
    }
    if (im.characters.some((c) => c.id === 'cast-book')) return;
    const post = posts().find((p) => p.id === 'x-book');
    if (!post?.media[1]?.img || !post.media[0]?.img) return;
    const [side, front] = post.media;
    const card = {
      id: 'cast-book',
      name: '竹影 · 执扇',
      source: 'X',
      sourceUrl: post.sourceUrl,
      rights: '待核对',
      avatar: front.img,
      anchors: [front.img, side.img],
      fixedTraits: ['中分长发，鬓边留碎发'],
      stripNativeOutfit: true,
      palette: [],
      groups: structuredClone(template),
      slices: { 5: front.img, 6: side.img },
    };
    const snowIndex = im.characters.findIndex((c) => c.id === 'snow');
    im.characters.splice(snowIndex < 0 ? im.characters.length : snowIndex + 1, 0, card);
  }
  const source = (c) =>
    ({
      upload: '图片导入',
      sheet: '整板切片',
      create: '本地样稿',
      extract: '作品取材',
      file: '角色文件',
      X: '图库',
    })[c.source] || '示例';
  function show(c) {
    if (draft?.card !== c) draft = null;
    im.activeCharId = c.id;
    CS.navigate('img-card');
  }
  function added(c) {
    const view = CS.hub.viewState('characters', CS.castLibrary.defaults());
    Object.assign(view, CS.castLibrary.defaults(), { size: view.size });
    show(c);
  }
  // One portable file contains the current views and identity references, never the source canvas.
  async function download(c) {
    const sources = [
      ...new Set([
        c.avatar,
        c.cover || c.avatar,
        ...Object.values(c.slices || {}),
        ...(c.photos || []).map((x) => x.img),
        ...(c.looks || []).map((x) => x.img),
        ...(c.checks || []).flatMap((x) => [x.img, x.reference]),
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
      profile: CS.castLibrary.profile(c),
      ...CS.actor.pack(c, sources),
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
      anchors: c.anchors && CS.continuity.originalRefs(c).map((v) => sources.indexOf(v.img)),
      references: CS.continuity.identityRefs(c).map((r) => ({
        image: sources.indexOf(r.img),
        crop: CS.portrait.region(r),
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
      !images.length ||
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
    if (references.length > 1 && images[references[0].image] === images[references[1].image])
      throw Error('主图与辅助图重复');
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
      profile: data.profile,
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
        crop: CS.portrait.valid(r.crop) ? r.crop : null,
        label: String(r.label || '身份参考'),
        sourceUrl: validatedLink(r.sourceUrl),
      }));
    CS.actor.migrate(c);
    if (data.looks || data.photos || data.checks) CS.actor.unpack(c, data, resolve, validatedLink);
    c.baseAccepted = !!data.baseAccepted && [0, 5, 6, 7].every((n) => c.slices[n]);
    if (!active()) return;
    shell.openDialog({
      title: '导入角色卡',
      body: `<div class="is-form"><div class="rc-preview"><img src="${esc(reference(c))}" alt=""><div><b>${slots.length} / 32 格</b><p>${esc(CS.castLibrary.summary(c))}</p><p>${esc(fixedTraits.join('、'))}</p></div></div>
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
  const basis = [5, 7, 6, 0];
  const order = [...basis, ...Array.from(slotLabels.keys()).filter((i) => !basis.includes(i))];
  const labelAt = (n) => String(n + 1).padStart(2, '0') + ' ' + slotLabels[n];
  const identity = CS.continuity.identityRefs;
  const preview = (c, n) => (c?.id === 'snow' ? E.path('study' + n) : null);
  function prepare(c) {
    if (!c.slices && c.id === 'char-linwan') {
      const files = [
        'face0',
        'face1',
        'face2',
        'face3',
        'detail0',
        'ref0',
        'ref2',
        'ref1',
        'detail1',
        'detail2',
        'ref3',
        ...Array.from({ length: 8 }, (_, i) => 'face' + (4 + i)),
        ...Array.from({ length: 8 }, (_, i) => 'detail' + (4 + i)),
        'face12',
        'face13',
        'face14',
        'face15',
        'detail3',
      ];
      c.slices = Object.fromEntries(files.map((file, i) => [i, E.path(file)]));
    }
    c.slices ??= { [['char-qingyao', 'char-valkyrie'].includes(c.id) ? 7 : 5]: c.avatar };
    if (c.id === 'snow' && !c.initialPlates) {
      for (const n of basis) c.slices[n] ??= preview(c, n);
      c.initialPlates = true;
    }
    c.plateHistory ??= {};
    c.plateVersion ??= {};
    for (const [n, img] of Object.entries(c.slices)) {
      const original = c.anchors?.includes(img) && c.sourceUrl;
      c.plateHistory[n] ??= [
        { img, origin: original ? '原帖' : c.id === 'snow' ? '推演' : '参考', sourceUrl: original || undefined },
      ];
    }
  }
  const cellOf = (info, n) => ({
    img: info.img,
    name: info.label || slotLabels[n] || '参考图',
    link: info.sourceUrl,
    origin: info.origin || (info.sourceUrl ? '原帖' : '参考'),
  });
  function makeBoard(mode, c = null, photo = null) {
    const d = {
      mode,
      card: c,
      slots: {},
      main: null,
      assist: null,
      focus: 5,
      armed: null,
      name: c?.name || '',
      traits: c?.fixedTraits?.join('\n') || '',
      strip: c?.stripNativeOutfit !== false,
      cover: c?.cover,
      confirmed: !!c?.baseAccepted,
      frames: new Map(),
      pool: [],
      cols: 8,
      rows: 4,
      dirty: false,
      history: structuredClone(c?.plateHistory || {}),
      versions: { ...c?.plateVersion },
    };
    if (c) {
      for (const [n, img] of Object.entries(c.slices)) {
        const stack = d.history[n];
        d.slots[n] = cellOf({ ...stack?.[d.versions[n] ?? stack.length - 1], img }, n);
      }
      const resolve = (v) => Object.values(d.slots).find((x) => x.img === v.img) || cellOf(v);
      [d.main, d.assist] = identity(c).map(resolve);
      const main = Object.keys(d.slots).find((n) => d.slots[n] === d.main);
      d.focus = +(main ?? Object.keys(d.slots)[0] ?? 5);
      d.pool = CS.actor.sources(c).map((x) => ({ ...x, link: x.sourceUrl, origin: x.origin || x.title }));
      for (const v of identity(c)) d.frames.set(v.img, CS.portrait.region(v));
    } else if (photo) {
      d.dirty = true;
      d.focus = photo.slot ?? 5;
      d.name = photo.link ? '' : photo.title || photo.name;
      d.slots[d.focus] = photo;
      d.pool.push(photo);
      if (d.focus >= 5 && d.focus <= 9) d.main = photo;
      d.history[d.focus] = [{ img: photo.img, origin: photo.origin, sourceUrl: photo.link, label: photo.name }];
    }
    return d;
  }
  let draft;
  function start(mode = 'posts', photo) {
    draft = makeBoard(mode, null, photo);
    CS.navigate('img-cast');
  }
  CS.views['img-card'] = (stage) => {
    const c = im.characters.find((v) => v.id === im.activeCharId) || im.characters[0];
    prepare(c);
    if (draft?.card !== c) draft = makeBoard('edit', c);
    renderBoard(stage, draft);
  };
  CS.views['img-cast'] = (stage) => {
    if (!draft || draft.card) draft = makeBoard('posts');
    renderBoard(stage, draft);
  };
  function renderBoard(stage, d) {
    const card = d.card;
    const sources = photoRows();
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
    const linked = !!CS.series.returnTitle;
    stage.className = 'stage no-scroll';
    stage.innerHTML = `<div class="cast-work" data-view="cast-board">
      <header class="dt-head"><h2>角色卡</h2><input class="input" id="mkTitle" maxlength="64" value="${esc(d.name)}" placeholder="角色名称" aria-label="角色名称"><small id="castState"></small>
      <span class="is-space"></span>
      <button class="btn btn-secondary" id="castCancel" aria-label="返回人像颜值库">‹ 人像颜值库</button>
      <button class="btn btn-secondary" data-do="exportCard">导出角色卡</button>
      <button class="btn btn-secondary" data-do="use">${linked ? '加入组图' : '用于生成'}</button>
      <button id="mkSave" class="btn btn-primary">保存角色卡</button></header>
      <div class="cast-layout">
       <aside class="cast-portraits">
        <div class="face-heading"><b>人物肖像</b><small>组图共用</small></div>
        <div id="faceBoard"></div>
        <label class="is-field">固定特征<textarea class="textarea" rows="2" id="mkNote" placeholder="如眉形、眼型、痣的位置">${esc(d.traits)}</textarea></label>
        <label class="cast-toggle"><input id="stripOutfitChk" type="checkbox" ${d.strip ? 'checked' : ''}> 换装时忽略原穿搭</label>
       </aside>
       <section class="cast-grid-area"><div class="cast-count"><b>32 格角色卡</b><small id="castCount"></small><span class="is-space"></span><button id="castPick" class="btn btn-secondary">选图</button><button id="castImport" class="btn btn-secondary">导入</button><button id="acceptBase" class="btn btn-secondary">确认四格</button>${card?.id === 'snow' ? '<button id="fillRest" class="btn btn-secondary">补齐余格</button>' : ''}<button id="castSheet" class="btn btn-secondary">导出整板</button></div><div id="castBoard"></div></section>
       <aside class="cast-inspector"><div id="castPhoto"></div><div id="faceCompare"></div></aside>
      </div>
    </div>`;
    const locate = (v) => v && Object.keys(d.slots).find((k) => d.slots[k] === v || d.slots[k].img === v.img);
    const valid = () => draft === d && stage.contains(board);
    const board = q('#castBoard');
    const dirty = () => {
      d.dirty = true;
      q('#castState').textContent = '未保存';
    };
    q('#mkTitle').oninput = (e) => {
      d.name = e.target.value;
      dirty();
    };
    q('#mkNote').oninput = (e) => {
      d.traits = e.target.value;
      dirty();
    };
    q('#stripOutfitChk').onchange = (e) => {
      d.strip = e.target.checked;
      dirty();
    };
    q('#castCancel').onclick = () => CS.navigate('img-chars');
    d.leave = (next) => {
      if (!d.dirty || !valid()) return false;
      const leave = () => {
        draft = null;
        next();
      };
      shell.openDialog({
        title: '保存角色卡？',
        body: '当前修改尚未保存。',
        foot: `<button data-close-dialog class="btn btn-secondary">继续编辑</button><button id="castDiscard" class="btn btn-secondary">放弃修改</button><button id="castKeep" class="btn btn-primary" ${!d.main ? 'disabled' : ''}>保存并返回</button>`,
        onMount(b, f) {
          f.querySelector('#castDiscard').onclick = () => {
            shell.closeDialog();
            leave();
          };
          f.querySelector('#castKeep').onclick = () => {
            shell.closeDialog();
            if (commit()) leave();
          };
        },
      });
      return true;
    };
    function write(n, x, revision) {
      if (d.slots[n]?.img === x?.img && revision == null) return;
      if (basis.includes(+n)) d.confirmed = false;
      if (!x) {
        delete d.slots[n];
        return;
      }
      const stack = (d.history[n] ??= []);
      if (revision == null) {
        stack.push({ img: x.img, origin: x.origin, label: x.name, sourceUrl: x.link });
        revision = stack.length - 1;
      }
      d.versions[n] = revision;
      d.slots[n] = x;
    }
    function select(n, armed = false) {
      d.focus = n;
      d.armed = armed ? n : null;
      draw();
    }
    function place(x, n, revision, from) {
      if (!x) return;
      const other = d.slots[n];
      const i = from ?? locate(x);
      if (i != null && +i === n && revision == null) return select(n);
      if (i != null && +i !== n) {
        x = d.slots[i];
        write(+i, other);
      }
      write(n, x, revision);
      if (!d.name && !x.link) q('#mkTitle').value = d.name = x.title || x.name;
      if (!d.main && !card && n >= 5 && n <= 9 && x.img !== d.assist?.img) d.main = x;
      dirty();
      select(n);
    }
    let drag;
    const P = CS.portrait;
    const frame = (v) => (d.frames.has(v.img) ? d.frames.get(v.img) : P.region(v));
    const headshot = (v) => `<img class="portrait" ${P.style({ ...v, crop: frame(v) })} alt="" src="${esc(v.img)}">`;
    function changedPortrait() {
      const originals = CS.continuity.originalRefs(card),
        current = [d.main, d.assist].filter(Boolean);
      return (
        originals.length !== current.length ||
        originals.some(
          (v, i) => v.img !== current[i].img || JSON.stringify(P.region(v)) !== JSON.stringify(frame(current[i])),
        )
      );
    }
    function portraitPanel() {
      const main = d.main,
        aux = d.assist;
      const describe = (v) => {
        const n = locate(v);
        const label = n != null ? labelAt(+n) : v.name;
        return esc(label) + ' · ' + esc(v.link ? '图库' : v.origin || '已选');
      };
      const front = [main, aux].some((v) => v && locate(v) === '5' && v.origin !== '推演');
      const candidate = d.slots[5];
      const derivedFront = candidate?.origin === '推演' && [main, aux].some((v) => v?.img === candidate.img);
      q('#faceBoard').innerHTML = `
        ${
          main
            ? `<button class="portrait-main" data-focus-ref="main" title="定位主肖像">${headshot(main)}<em>主肖像</em></button>
        <div class="portrait-info"><small>${describe(main)}</small></div>
        <div class="face-actions"><button class="btn btn-secondary" data-frame="main">调整取景</button><button class="cast-link" data-view-ref="main">看原图</button></div>`
            : `<button id="faceBlank" class="face-blank">＋ 选择主肖像</button>`
        }
        <div class="face-heading"><b>辅助角度</b>${aux ? '<button id="dropAssist" class="cast-link">移除</button>' : ''}</div>
        ${
          aux
            ? `<div class="face-side"><button data-focus-ref="assist" title="定位辅助图">${headshot(aux)}</button><div><small>${describe(aux)}</small><button class="cast-link" data-frame="assist">调整取景</button></div></div>`
            : '<button id="faceAssist" class="face-blank small">＋ 添加辅助图</button>'
        }
        ${main && !front ? `<div class="face-hint"><span>${derivedFront ? '正脸为推演' : '未选正脸'}</span><button id="checkFront" class="cast-link">${derivedFront ? '换用原片' : candidate ? (candidate.origin === '推演' ? '对照推演正脸' : '查看第 06 格') : '补正脸'}</button></div>` : ''}
        ${card && changedPortrait() ? '<button class="cast-link" id="restoreRefs">恢复原参考</button>' : ''}`;
      if (q('#restoreRefs'))
        q('#restoreRefs').onclick = () => {
          [d.main, d.assist] = CS.continuity.originalRefs(card).map((v) => cellOf(v));
          d.frames.clear();
          dirty();
          draw();
        };
      if (q('#checkFront'))
        q('#checkFront').onclick = () => {
          select(5, true);
          if (derivedFront) pick(null, main?.img === candidate.img ? 'main' : 'assist');
          else if (!candidate) pick(5);
        };
      if (q('#dropAssist'))
        q('#dropAssist').onclick = () => {
          d.assist = null;
          dirty();
          draw();
        };
      if (!main) q('#faceBlank').onclick = () => pick(null, 'main');
      if (!aux) q('#faceAssist').onclick = () => pick(null, 'assist');
      for (const el of stage.querySelectorAll('[data-frame]'))
        el.onclick = () => {
          const v = d[el.dataset.frame];
          P.adjust({ ...v, crop: frame(v) }, el.dataset.frame === 'main' ? '主肖像' : '辅助图', (crop) => {
            if (!valid()) return;
            d.frames.set(v.img, crop);
            dirty();
            draw();
          });
        };
      if (main) q('[data-view-ref]').onclick = () => inspect(main.img, '主肖像原图');
      stage.querySelectorAll('[data-focus-ref]').forEach(
        (el) =>
          (el.onclick = () => {
            const v = d[el.dataset.focusRef],
              index = locate(v);
            if (index != null) select(+index);
            else inspect(v.img, '身份参考原图');
          }),
      );
    }
    function append(images) {
      if (!valid() || !images.length) return false;
      const slots =
        images.length === 32 ? [...slotLabels.keys()] : [...new Set([d.armed, ...order].filter((n) => n != null))];
      const free = slots.filter((i) => !d.slots[i]);
      if (images.length > free.length) {
        shell.toast('空格不足，选中单格可换图');
        return false;
      }
      const positions = [];
      for (const x of images) {
        const preferred = images.length === 32 ? free[0] : d.armed != null && !positions.length ? d.armed : x.slot;
        const n = free.includes(preferred) ? preferred : free[0];
        free.splice(free.indexOf(n), 1);
        write(n, x);
        positions.push(n);
        if (!d.pool.some((v) => v.img === x.img)) d.pool.push(x);
      }
      const n = [5, 7, 6, 8, 9].find((i) => positions.includes(i)) ?? positions[0];
      if (!d.main && !card && n >= 5 && n <= 9 && d.assist?.img !== d.slots[n].img) d.main = d.slots[n];
      if (!d.name && !images[0].link) q('#mkTitle').value = d.name = images[0].title || images[0].name;
      dirty();
      select(n);
      return true;
    }
    function pick(target = null, role = null) {
      const single = target != null || !!role;
      const currentPhotos = role
        ? Object.entries(d.slots)
            .filter(([n]) => +n >= 5 && +n < 19)
            .map(([, v]) => v)
        : Object.values(d.slots);
      const library = [...new Map([...currentPhotos, ...d.pool].map((x) => [x.img, x])).values()];
      const samples = card
        ? []
        : Array.from({ length: 4 }, (_, i) => ({
            title: presets[4 * i].title,
            cover: presets[4 * i].img,
            meta: '样稿',
            items: presets.slice(4 * i, 4 * i + 4),
          }));
      CS.pick.open({
        role: 'photo',
        tab: role && library.length ? 'actor' : 'assets',
        portrait: {
          samples,
          library,
          single,
          title: role
            ? role === 'main'
              ? '选择主肖像'
              : '选择辅助角度'
            : single
              ? labelAt(target) + ' · 选图'
              : '为 32 格选图',
          action: role ? '确认选用' : single ? (d.slots[target] ? '替换此格' : '填入此格') : '填入空格',
        },
        receive(items) {
          if (!valid()) return false;
          if (single && items.length !== 1) {
            shell.toast('本次选一张图片');
            return false;
          }
          const images = items.map((x) => {
            const original = sources.find((y) => y.img === x.img);
            return (
              original || {
                ...x,
                link: validatedLink(x.link || x.origin),
                origin: x.origin === '本地上传' ? '导入' : x.slot != null ? x.origin : '图库',
              }
            );
          });
          const x = images[0],
            used = locate(x);
          if (role) {
            if ((role === 'assist' ? d.main : d.assist)?.img === x.img) {
              shell.toast('主辅肖像需选不同图片');
              return false;
            }
            if ((used != null && +used >= 19) || x.slot === 2) {
              shell.toast('请选择能看清脸部的肖像');
              return false;
            }
            if (used != null) {
              d[role] = d.slots[used];
              dirty();
              select(+used);
              return;
            }
            const n = [x.slot, ...(role === 'main' ? [5, 7, 6, 8, 9] : [7, 6, 5, 8, 9])].find(
              (i) => i >= 5 && i <= 9 && !d.slots[i],
            );
            if (d[role]?.img === d.slots[5]?.img && d.slots[5]?.origin === '推演') {
              write(5, x);
              d[role] = x;
              dirty();
              select(5);
              return;
            }
            if (n == null) {
              shell.toast('请从已填的脸部格位指定肖像');
              return false;
            }
            write(n, x);
            d[role] = x;
            dirty();
            select(n);
            return;
          }
          if (single) {
            if (used != null && +used !== target) {
              shell.toast('图片已在第 ' + (+used + 1) + ' 格，拖动可换位');
              return false;
            }
            place(x, target);
            return;
          }
          const fresh = images.filter((v) => locate(v) == null);
          if (!fresh.length) {
            shell.toast('所选图片已在板上');
            return false;
          }
          return append(fresh);
        },
      });
    }
    q('#castPick').onclick = () => pick();
    function openImport() {
      shell.openDialog({
        title: '导入角色图片',
        body: `<div class="face-import"><label class="mk-upload">${card ? '选择图片' : '选择图片或角色卡文件'}<input type="file" hidden multiple id="mkFiles" accept="image/png,image/jpeg,image/webp${card ? '' : ',.json'}"></label>
      <label class="cast-toggle"><input type="checkbox" id="mkSheet">整板切片</label>
      <div id="castSlice" hidden><div class="cast-sheet"><label>列<input type="number" class="input" min="1" max="32" id="mkCols" value="${d.cols}"></label><label>行<input type="number" class="input" min="1" max="32" id="mkRows" value="${d.rows}"></label></div><img id="mkImage" hidden alt="设定板"></div></div>`,
        foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button id="mkCut" hidden disabled class="btn btn-primary">切片</button>',
        onMount(b, f) {
          const el = (s) => b.querySelector(s),
            input = el('#mkFiles'),
            cut = f.querySelector('#mkCut'),
            sheet = el('#mkSheet');
          const ready = () => input.isConnected && valid() && !!document.querySelector('#dialogBackdrop.open');
          let src;
          sheet.onchange = () => {
            cut.hidden = el('#castSlice').hidden = !sheet.checked;
            input.multiple = !sheet.checked;
            input.value = '';
          };
          input.onchange = async () => {
            const files = [...input.files];
            if (!files.length) return;
            try {
              if (!card && !sheet.checked && files.some((v) => /\.json$/i.test(v.name))) {
                if (files.length !== 1) return shell.toast('一次选择一个角色卡文件');
                return await importFile(files[0], ready);
              }
              if (files.length > 32) return shell.toast('一次最多导入 32 张');
              const images = await Promise.all(
                files.map(async (f) => ({
                  img: await tools.readPhoto(f),
                  name: f.name.replace(/\.[^.]+$/, ''),
                  origin: '导入',
                })),
              );
              if (!ready()) return;
              if (sheet.checked) {
                src = images[0].img;
                el('#mkImage').src = src;
                el('#mkImage').hidden = cut.disabled = false;
              } else if (append(images)) shell.closeDialog();
            } catch {
              if (ready()) shell.toast('无法读取图片或角色卡');
            }
          };
          cut.onclick = async () => {
            d.cols = +el('#mkCols').value;
            d.rows = +el('#mkRows').value;
            if (![d.cols, d.rows].every((n) => Number.isInteger(n) && n >= 1) || d.cols * d.rows > 32)
              return shell.toast('切片数量应在 1–32 格');
            try {
              const images = await E.cut(src, d.cols, d.rows);
              if (ready() && append(images.map((img, i) => ({ img, name: '切片 ' + (i + 1), origin: '整板' }))))
                shell.closeDialog();
            } catch {
              shell.toast('切片失败');
            }
          };
        },
      });
    }
    q('#castImport').onclick = openImport;
    if (d.mode === 'import' && !d.opened) {
      d.opened = true;
      openImport();
    }

    function inspect(img, title, compare = false) {
      const alt = compare && d.main?.img !== img ? d.main?.img : null;
      shell.openDialog({
        title,
        wide: true,
        body: `<div class="cast-zoom">${alt ? `<figure>${headshot(d.main)}<figcaption>主肖像</figcaption></figure>` : ''}<figure>${alt ? headshot({ img }) : `<img src="${esc(img)}" alt="">`}<figcaption>${esc(title)}</figcaption></figure></div>`,
      });
    }
    async function replace(file, n) {
      try {
        const img = await tools.readPhoto(file);
        if (valid()) place({ img, name: file.name, origin: '导入' }, n);
      } catch {
        shell.toast('请选择可读取的 JPG、PNG 或 WebP 图片');
      }
    }
    board.onclick = (e) => {
      const el = e.target.closest('[data-cast-slot]');
      if (!el) return;
      const n = +el.dataset.castSlot;
      select(n, !d.slots[n]);
    };
    board.ondragstart = (e) => {
      const el = e.target.closest('[data-cast-slot]');
      if (!el || !d.slots[el.dataset.castSlot]) return e.preventDefault();
      const from = +el.dataset.castSlot;
      drag = { photo: d.slots[from], from };
      e.dataTransfer.setData('text/plain', drag.photo.name);
    };
    board.ondragend = () => {
      drag = null;
    };
    board.ondragover = (e) => {
      const cell = e.target.closest('[data-cast-slot]');
      if (!cell) return;
      e.preventDefault();
      cell.classList.add('cast-over');
    };
    board.ondragleave = (e) => e.target.closest('[data-cast-slot]')?.classList.remove('cast-over');
    board.ondrop = (e) => {
      e.preventDefault();
      const el = e.target.closest('[data-cast-slot]');
      if (!el) return;
      el.classList.remove('cast-over');
      const n = +el.dataset.castSlot;
      if (drag) place(drag.photo, n, undefined, drag.from);
      else if (e.dataTransfer.files[0]) replace(e.dataTransfer.files[0], n);
      drag = null;
    };
    function draw() {
      const n = d.focus,
        x = d.slots[n],
        count = Object.keys(d.slots).length,
        stack = d.history[n] || [];
      const selectedVersion = x ? (d.versions[n] ?? stack.length - 1) : -1;
      const sample = preview(card, n);
      const img = x?.img || sample;
      const main = x && x.img === d.main?.img,
        assist = x && x.img === d.assist?.img;
      const ready = basis.every((i) => d.slots[i]);
      const done = d.confirmed && ready;
      q('#castCount').textContent = `已填 ${count} / 32`;
      q('#castState').textContent = count && !d.main ? '请设主图' : d.dirty ? '未保存' : '';
      q('#acceptBase').textContent = done ? '四格已确认' : '确认四格';
      q('#acceptBase').disabled = !ready || done;
      q('#acceptBase').title = '全身正面、脸部正面、侧面和 45°';
      if (q('#fillRest')) q('#fillRest').disabled = !done || count === 32;
      q('#castSheet').disabled = !count;
      for (const b of stage.querySelectorAll('#mkSave,[data-do]')) b.disabled = !count || !d.main;
      board.innerHTML = slotLabels
        .map((label, i) => {
          const cell = d.slots[i],
            pic = cell?.img || preview(card, i);
          const tag = !cell
            ? pic
              ? '预览'
              : ''
            : cell.img === d.main?.img
              ? '主图'
              : cell.img === d.assist?.img
                ? '辅助'
                : cell.origin === '推演'
                  ? '推演'
                  : '';
          return `<button data-cast-slot="${i}" data-studio-node-id="img:${esc(card?.id || 'draft')}:slot-${i}" draggable="${!!cell}" aria-pressed="${n === i}" aria-label="${labelAt(i)}${cell ? '' : ' 待填'}" class="${cell ? 'filled' : ''}">
          <div>${pic ? `<img draggable="false" src="${esc(pic)}" class="${cell ? '' : 'cast-ghost'}" alt="">` : '＋'}${tag ? `<em data-role="${tag}">${tag}</em>` : ''}</div>
          <small><i>${String(i + 1).padStart(2, '0')}</i> ${esc(label)}</small></button>`;
        })
        .join('');
      portraitPanel();
      const title = labelAt(n);
      q('#castPhoto').innerHTML =
        `<div class="cast-count"><b>${title}</b><span class="is-space"></span><button class="cast-link" id="slotPrompt">本格提示词</button></div>
      ${img ? `<button class="cast-enlarge" title="放大查看"><img src="${esc(img)}" alt="${title}"><span>放大</span></button>` : ''}
      <div class="cast-info"><small>${x ? esc(x.link ? '图库' : x.origin) + ' · v' + (selectedVersion + 1) : sample ? '推演预览 · 未填入' : '空格'}</small><label class="cast-link">${x ? '本地换图' : '本地导入'}<input hidden id="castReplace" type="file" accept="image/png,image/jpeg,image/webp"></label>
      ${sample && !x ? '<button id="adoptSample" class="cast-link">填入预览</button>' : ''}
      <button id="castInsert" class="cast-link">${x ? '图库换图' : '从图库选'}</button></div>
      ${x ? `<div class="pm-chips"><button id="mkPrimary" aria-pressed="${main}">${main ? '主肖像' : '设为主肖像'}</button><button id="mkAssist" aria-pressed="${assist}" ${main ? 'disabled' : ''}>${assist ? '取消辅助' : '设为辅助'}</button><button id="mkCover" ${d.cover === x.img ? 'disabled' : ''}>${d.cover === x.img ? '已设封面' : '设封面'}</button><button id="mkRemove">移出</button></div>` : ''}
      ${stack.length > 1 || (!x && stack.length) ? `<div class="cast-history"><small>单格版本</small><div class="pm-chips">${stack.map((v, j) => `<button data-revision="${j}" title="${esc(v.origin)}" aria-pressed="${j === selectedVersion}">v${j + 1}</button>`).join('')}</div></div>` : ''}`;
      q('#slotPrompt').onclick = () => {
        const base = [
          '你是一位专业角色设定师，擅长人物一致性与服装结构设计。',
          '以主肖像为身份依据，保持脸型、五官比例、肤色、年龄感和发型一致。忽略原图背景和机位。',
          d.traits.trim(),
          '仅生成角色卡「' +
            slotLabels[n] +
            '」这一格，按所选视角或表情构图。保持身体比例，服装的剪裁、面料与配饰在动作中自然延续。',
          '使用均匀柔和的棚光与浅灰背景，不编造姓名或身体数据。',
        ]
          .filter(Boolean)
          .join('\n');
        shell.openDialog({
          title: title + ' · 角色设定',
          body:
            '<textarea class="textarea" id="cardPromptText" rows="9" style="width:100%">' + esc(base) + '</textarea>',
          foot: '<button class="btn btn-secondary" data-close-dialog>关闭</button><button class="btn btn-primary" id="copySlotPrompt">复制</button>',
          onMount(body, foot) {
            foot.querySelector('#copySlotPrompt').onclick = () =>
              tools.copyText(body.querySelector('textarea').value);
          },
        });
      };
      q('#castReplace').onchange = (e) => {
        const file = e.target.files[0];
        if (file) replace(file, n);
      };
      if (img) q('.cast-enlarge').onclick = () => inspect(img, title);

      if (q('#adoptSample'))
        q('#adoptSample').onclick = () => place({ img: sample, name: slotLabels[n], origin: '推演' }, n);
      stage.querySelectorAll('[data-revision]').forEach(
        (el) =>
          (el.onclick = () => {
            const j = +el.dataset.revision;
            if (j === selectedVersion) return;
            write(n, cellOf(stack[j], n), j);
            dirty();
            draw();
          }),
      );
      q('#castInsert').onclick = () => pick(n);
      q('#faceCompare').innerHTML =
        img && d.main && img !== d.main.img
          ? `<div class="compare-line"><b>与主肖像对照</b><button class="cast-link" id="openCompare">放大</button></div><button class="face-pair" title="并排查看">${headshot(d.main)}${headshot({ img })}</button>`
          : '';
      if (q('#openCompare')) q('#openCompare').onclick = q('.face-pair').onclick = () => inspect(img, title, true);
      if (!x) return;
      q('#mkPrimary').onclick = () => {
        if (main) return;
        if (assist) d.assist = d.main;
        d.main = x;
        dirty();
        draw();
      };
      if (n >= 19) {
        for (const button of [q('#mkPrimary'), q('#mkAssist')]) {
          button.disabled = true;
          button.title = '请从能看清五官的照片中选择';
        }
      }
      q('#mkAssist').onclick = () => {
        d.assist = assist ? null : x;
        dirty();
        draw();
      };
      q('#mkCover').onclick = () => {
        d.cover = x.img;
        dirty();
        draw();
      };
      q('#mkRemove').onclick = () => {
        if (main) d.main = null;
        if (assist) d.assist = null;
        write(n, null);
        dirty();
        select(n, true);
      };
    }
    q('#acceptBase').onclick = () => {
      d.confirmed = true;
      dirty();
      draw();
    };
    if (q('#fillRest'))
      q('#fillRest').onclick = () => {
        for (const [n, label] of slotLabels.entries())
          if (!d.slots[n]) write(n, { img: preview(card, n), origin: '推演', name: label });
        dirty();
        draw();
      };
    q('#castSheet').onclick = async () => {
      try {
        const img = await E.contact(
          slotLabels.map((_, i) => d.slots[i]?.img),
          8,
          slotLabels,
        );
        tools.download(img, (d.name || '角色') + '-32格');
      } catch {
        shell.toast('整板图片读取失败');
      }
    };
    function commit() {
      if (!d.main || !Object.keys(d.slots).length) return;
      if (card && !d.dirty) return card;
      const picks = [d.main, d.assist].filter(Boolean);
      const c = card || {
        id: tools.id(),
        avatar: d.main.img,
        anchors: picks.map((x) => x.img),
        sourceUrl: d.main.link,
        source: d.main.link ? 'X' : { 整板: 'sheet', 作品: 'extract', 导入: 'upload' }[d.main.origin] || 'create',
        profile: CS.castLibrary.profile(d),
        groups: structuredClone(template),
        palette: [],
        rights: '待核对',
      };
      const old = c.slices || {};
      const changed = slotLabels.map((_, i) => i).filter((i) => old[i] !== d.slots[i]?.img);
      c.name = d.name.trim() || c.name || (d.main.link ? '新角色 ' + (im.characters.length + 1) : d.main.name);
      c.fixedTraits = d.traits
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      c.slices = Object.fromEntries(Object.entries(d.slots).map(([k, x]) => [k, x.img]));
      c.plateHistory = structuredClone(d.history);
      c.plateVersion = { ...d.versions };
      c.baseAccepted = d.confirmed;
      c.stripNativeOutfit = d.strip;
      c.cover = d.cover;
      for (const i of changed) if (c.admitted) c.admitted[i] = false;
      c.approvedRefs = picks.map((x) => ({ img: x.img, label: x.name, sourceUrl: x.link, crop: frame(x) }));
      if (!card) im.characters.unshift(c);
      d.dirty = false;
      tools.persist();
      return c;
    }
    q('#mkSave').onclick = () => {
      const c = commit();
      if (!c) return;
      if (!card) {
        const focus = d.focus;
        draft = makeBoard('edit', c);
        draft.focus = focus;
        added(c);
      } else {
        q('#mkTitle').value = d.name = c.name;
        q('#castState').textContent = '已保存';
      }
      shell.toast('角色卡已保存');
    };
    stage.querySelectorAll('[data-do]').forEach(
      (el) =>
        (el.onclick = async () => {
          const c = commit();
          if (!c) return;
          if (!card) added(c);
          else q('#castState').textContent = '已保存';
          try {
            if (el.dataset.do === 'exportCard') return await download(c);
            CS.useCharacter(c);
          } catch {
            shell.toast('操作失败，请重试');
          }
        }),
    );
    draw();
  }

  CS.views['img-chars'] = (stage) => {
    state.selection = null;
    draft = null;
    stage.className = 'stage no-scroll';
    stage.innerHTML = `<section class="page-wide at-page rc-list rc-library">
      <div class="hub-heading"><div><h1>${CS.shell.ROUTE_META['img-chars'].title}</h1></div>
      <div class="hub-actions"><button class="btn btn-secondary" id="rcImport">${CS.ICONS.upload} 导入角色卡</button><button class="btn btn-primary" id="rcCreate">＋ 新建角色</button></div></div>
      <div id="rcBrowser"></div></section>`;
    CS.castLibrary.mount(stage.querySelector('#rcBrowser'));
    stage.querySelector('#rcCreate').onclick = () => start();
    stage.querySelector('#rcImport').onclick = () => start('import');
  };
  CS.characters = {
    show,
    source,
    seedCharacters,
    prepare,
    pendingExit: (next) => draft?.leave?.(next),
    added,
    importFile,
    download,
    posts,
    start,
    get draftTitle() {
      return draft?.mode === 'import' ? '导入角色卡' : '新建角色';
    },
  };
})();
