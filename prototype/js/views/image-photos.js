(function () {
  'use strict';

  const { state, esc, shell, ICONS: I, series, imageTools: T, imageSession: A, imageEngine: E } = CS;
  const im = state.image;
  const names = { person: '人像', pose: '动作姿势', wear: '服装穿搭' };
  const titles = { person: '人像颜值库', pose: '动作姿势库', wear: '服装穿搭库', ref: '成品组图库' };
  const field = { char: 'person', pose: 'pose', costume: 'wear' };
  const pad = CS.desks.pad;
  const P = CS.photoPlan;
  const { sides: slots, size, total, recipes } = P;
  const empty = () => ({
    id: A.id(),
    pair: false,
    cast: { A: {}, B: {} },
    groups: [],
    refs: [],
    note: '',
    set: false,
    count: 1,
    each: 6,
  });
  const desk = () => (im.photoDesk ??= { current: empty(), drafts: {} });
  const form = () => P.prepare(desk().current);
  const personNames = (f) =>
    slots(f)
      .map((k) => f.cast[k].person?.name)
      .filter(Boolean)
      .join(' × ');
  const label = (f) => personNames(f) || f.note.trim().slice(0, 18) || (f.pair ? '双人照' : '单人照');
  const book = () => CS.hub.byId(form().workId);
  const keyOf = (x) => x?.cardId || x?.asset || x?.id;
  let picker = null,
    showWorks = null,
    large = null,
    legacy = null;
  const worksPage = { page: 0, size: 12, query: '' };
  const assetFiles = (k) => CS.reference.options(k === 'wear' ? 'costume' : 'pose');
  const characters = () => im.characters.filter((c) => !c.transient && CS.continuity.identityRefs(c)[0]?.img);
  function item(k, r, extra = {}) {
    if (k === 'person') return series.cardIdentity(r);
    const f =
      k === 'wear'
        ? r.files[extra.costumeView?.index || 0]
        : r.files.find(
            (x) =>
              x.channel === extra.poseVariant &&
              (!extra.poseView || extra.poseView === x.angle || extra.poseView === x.view),
          );
    const v = series.asset(f || CS.atlas.preferred(r, r.files, extra.query || ''));
    v.asset = r.id;
    v.name = r.name;
    if (k === 'wear') v.views = r.files.filter((x) => x.id !== v.id).map(series.asset);
    return v;
  }
  function find(k, id, extra) {
    if (!id) return;
    const source = k === 'person' ? characters() : assetFiles(k);
    const r = source.find((x) => x.id === id);
    return r && item(k, r, extra);
  }
  function remember() {
    const f = form();
    f.updated = Date.now();
    desk().drafts[f.id] = f;
    A.persist();
  }
  function activate(f) {
    desk().current = P.prepare(f);
    picker = null;
    large = null;
    legacy = null;
    showWorks = !f.workId && !f.trial;
    if (f.trial) large = 0;
    if (f.workId && CS.hub.byId(f.workId))
      large = f.set ? Math.min(f.g * f.each + f.i, CS.hub.byId(f.workId).images.length - 1) : 0;
    A.persist();
  }
  function newPhoto() {
    activate(empty());
    picker = { slot: 'A-person', query: '', page: 0, size: 18 };
    worksPage.page = 0;
    worksPage.query = '';
  }
  function start() {
    newPhoto();
    shell.closeDialog();
    CS.navigate('img-studio', 'create');
  }
  function open(w, index) {
    const f = structuredClone(w.draft.photoSetup);
    f.id = A.id();
    f.workId = w.id;
    activate(f);
    large = index ?? large;
    if (index != null) selectResult(index);
    CS.navigate('img-studio', 'create');
  }
  function use(key, id, extra) {
    const k = field[key],
      picked = find(k, id, extra);
    if (!picked) return shell.toast('这项素材暂不可用');
    const f = form(),
      slot = f.pair && P.role(f, 'A')[k] && !P.role(f, 'B')[k] ? 'B' : 'A';
    if (k === 'person' && f.pair && keyOf(f.cast[slot === 'A' ? 'B' : 'A'].person) === id) {
      shell.toast('两人需选不同的人像');
      return;
    }
    P.assign(f, slot, k, picked);
    remember();
    picker = null;
    large = null;
    legacy = null;
    showWorks = !book();
    shell.closeDialog();
    CS.navigate('img-studio', 'create');
  }

  function trialWork() {
    const trial = form().trial;
    if (!trial || !form().set) return null;
    return { id: 'trial', title: '试拍 · ' + trial.recipe.name, images: [trial.preview.img], trial };
  }
  function currentWork() {
    return legacy || book() || trialWork();
  }
  function actionLabel(host) {
    const f = form(),
      work = book(),
      n = total(f);
    const { indices, update, reuseTrial, changed } = P.changes(f, work);
    const btn = host.querySelector('[data-ph=make]');
    const again = work && !changed.length;
    const text = update ? '只更新' : reuseTrial ? '续拍' : again ? '再生成' : '生成';
    btn.innerHTML = I.spark + ' ' + text + ' ' + indices.length + ' 张';
    const info = host.querySelector('.ph-inputs footer small');
    info.textContent = update
      ? '保留 ' + (n - indices.length) + ' 张'
      : reuseTrial
        ? '沿用试拍 1 张'
        : (f.pair ? '双人同框' : '单人照') + ' · ' + (f.set ? f.count + ' 组，共 ' + n + ' 张' : '1 张');
    const current = work?.shots?.[large];
    const mark = host.querySelector('[data-ph-stale]');
    if (mark) mark.hidden = f.trial && !work ? !!reuseTrial : !current || !changed.includes(large);
    for (const thumb of host.querySelectorAll('[data-print]'))
      thumb.classList.toggle('ph-changed', !!work && changed.includes(+thumb.dataset.print));
  }
  async function generate(host, trialOnly = false) {
    const f = P.snapshot(form()),
      plans = recipes(f),
      prev = book();
    const { indices, update, reuseTrial } = P.changes(f, prev, plans);
    const index = f.set ? f.g * f.each + f.i : 0;
    const todo = trialOnly ? [index] : indices;
    const missing = todo.map((i) => plans[i]).find((x) => !x.text.trim());
    if (missing) {
      P.select(form(), missing.groupIndex, missing.photoIndex);
      inputs(host);
      return shell.toast('请填写或重置提示词');
    }
    host.inert = true;
    const submit = host.querySelector(trialOnly ? '[data-ph=trial]' : '[data-ph=make]');
    const previousLabel = submit.innerHTML;
    submit.textContent = '生成中…';
    try {
      const kept = plans.map((_, i) =>
        update && !indices.includes(i)
          ? A.frame(prev.shots[i])
          : !trialOnly && reuseTrial && i === f.trial.index
            ? f.trial.preview
            : null,
      );
      const prior = update ? prev.choices : !trialOnly && reuseTrial ? f.trial.choices : null;
      const { result: previews, choices } = await CS.photoSamples.sample(
        f,
        plans,
        kept,
        todo,
        prior,
        prev?.choices || f.trial?.choices,
      );
      if (!host.isConnected || form().id !== f.id) return;
      if (trialOnly) {
        form().trial = {
          index,
          recipe: plans[index],
          preview: previews[index],
          choices,
          count: f.count,
          each: f.each,
        };
        picker = null;
        legacy = null;
        large = 0;
        showWorks = false;
        remember();
        render(host);
        return;
      }
      delete f.trial;
      const images = previews.map((p) => p.img);
      const shots = plans.map((recipe, i) => {
        if (kept[i] && update) return prev.shots[i];
        const before = update ? prev.shots[i] : null;
        const versions = before ? [...before.versions] : [];
        versions.push({ recipe, img: images[i], origin: previews[i].origin, parent: before?.version });
        return {
          id: before?.id || A.id(),
          recipe,
          version: versions.length - 1,
          picked: before?.picked ?? true,
          versions,
        };
      });
      const title = label(f) + ' · ' + (f.set ? f.count + ' 组 ' + images.length + ' 张' : '单张');
      const work = {
        id: 'iw-' + A.id(),
        title,
        images,
        shots,
        cover: images[0],
        count: images.length,
        kind: f.set ? 'set' : 'single',
        status: '草稿',
        updatedAt: '刚刚',
        model: '本地预览',
        choices,
        ratio: plans[0].input.ratio,
        category: '人像摄影',
        features: [personNames(f)].filter(Boolean),
        recipe: {
          char: personNames(f),
          costume: [
            ...new Set(plans.flatMap((p) => Object.values(p.cast).map((x) => x.wear?.name)).filter(Boolean)),
          ].join(' / '),
          poses: [...new Set(plans.flatMap((p) => Object.values(p.cast).map((x) => x.pose?.name)).filter(Boolean))],
        },
        draft: { title, photoSetup: f },
      };
      delete desk().drafts[f.id];
      CS.hub.storeWork(work, update ? { workId: prev.id } : {});
      CS.creator.register(work);
      activate({ ...structuredClone(f), id: A.id(), workId: work.id });
      large = update && !indices.includes(index) ? indices[0] : index;
      selectResult(large);
      if (update) shell.toast('已更新 ' + indices.length + ' 张 · 保留 ' + (plans.length - indices.length) + ' 张');
      worksPage.page = 0;
      worksPage.query = '';
      render(host);
    } catch {
      shell.toast('样片读取失败，已保留本次选择');
    } finally {
      submit.innerHTML = previousLabel;
      host.inert = false;
    }
  }

  function collected(w, n) {
    const per = size(w.draft.photoSetup);
    const group = w.images.slice(n * per, n * per + per);
    return CS.wirePlan
      .create()
      .gallery?.some(
        (post) =>
          post.workId === w.id && post.photoGroup === n && group.every((img, i) => post.media[i]?.img === img),
      );
  }
  function collect(w, n) {
    if (collected(w, n)) return;
    const g = CS.creator.register(w)[n];
    if (!g) return;
    if (g.status === 'cancelled') g.status = 'pending';
    CS.creator.approve(g);
    shell.toast('已存入成品组图库');
  }
  const img = (x, portrait = false) =>
    `<img src="${esc(x.img)}" ${portrait ? CS.portrait.style(x) : ''} loading="lazy" draggable="false" alt="${esc(x.name || '')}">`;
  const symbol = {
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    pose: '<circle cx="13" cy="4" r="2"/><path d="m4 8 7 2 9-3M11 10l-1 5-6 5m6-5 6 1 3 5"/>',
    wear: '<path d="M8 4a4 4 0 0 0 8 0l6 3-2 5-3-1v10H7V11l-3 1-2-5z"/>',
  };
  function slot(k, side) {
    const selected = form().cast[side][k],
      name = names[k];
    const action = side + '-' + k;
    return `<div class="ph-slot"><button data-ph-slot="${action}" aria-label="${side} 选择${name}" aria-pressed="${picker?.slot === action}" data-studio-node-id="img:${form().id}:${action}">
      ${selected ? `<span class="ph-photo">${img(selected, k === 'person')}<small>${name}</small></span><span>${esc(selected.name)}</span>` : `<span class="ph-placeholder"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${symbol[k]}</svg></span><span>${name} · 随机</span>`}
      </button>${selected ? `<button class="ph-x" aria-label="移除${name}" data-ph-clear="${action}">×</button>` : ''}</div>`;
  }
  const switcher = (key, value, options) =>
    `<div class="ph-switch">${options.map((x, i) => `<button data-ph-switch="${key}" data-flag="${i}" aria-pressed="${value === !!i}">${x}</button>`).join('')}</div>`;
  function count(key, title, max) {
    return `<div class="ph-amount">${title}<span><button data-count="${key}" data-by="-1" aria-label="减少${title}" ${form()[key] === 1 ? 'disabled' : ''}>−</button><b>${form()[key]}</b><button data-count="${key}" data-by="1" aria-label="增加${title}" ${form()[key] >= max ? 'disabled' : ''}>＋</button></span></div>`;
  }
  function castButton(f, side) {
    const x = f.cast[side].person,
      action = side + '-person';
    const who = f.pair ? (side === 'A' ? '左侧' : '右侧') : '人像';
    return `<div class="ph-cast">
    <button data-ph-slot="${action}" aria-pressed="${picker?.slot === action}" data-studio-node-id="img:${f.id}:${action}">
    <span>${x ? img(x, true) : I.plus}</span>
    <b>${esc(x?.name || '随机人像')}<small>${who} · 全部组</small></b></button>
    ${x ? `<button class="ph-x" aria-label="移除${who}人像" data-ph-clear="${action}">×</button>` : ''}</div>`;
  }
  function cell(f, side, g, i) {
    const kind = i == null ? 'wear' : 'pose';
    const coord = kind === 'wear' ? g : g + '-' + i;
    const action = side + '-' + kind + '-' + coord;
    const x = P.role(f, side, g, i ?? 0)[kind];
    const prefix = f.pair ? (side === 'A' ? '左侧' : '右侧') : '';
    const name = '第 ' + (g + 1) + ' 组 ' + prefix + (kind === 'wear' ? '穿搭' : '第 ' + pad(i) + ' 张动作');
    const active = picker?.slot === action;
    const focused = kind === 'pose' && g === f.g && i === f.i;
    return `<div class="ph-cell" data-cell="${kind}">
      <button data-ph-slot="${action}" data-studio-node-id="img:${f.id}:${action}" aria-label="${name}" title="${esc(name + ' · ' + (x?.name || '随机生成'))}" aria-pressed="${active}" aria-current="${focused}">
        ${x ? img(x) : `<span>${kind === 'wear' ? '穿搭' : '随机'}</span>`}
        ${kind === 'pose' ? `<small>${pad(i)}</small>` : x ? '' : '<small>＋</small>'}
      </button>
      ${x ? `<button class="ph-x" aria-label="清除${name}" title="恢复随机" data-ph-clear="${action}">×</button>` : ''}
    </div>`;
  }
  function sheet(f) {
    return `<section class="ph-sheet">${Array.from({ length: f.count }, (_, g) => {
      const row = f.groups[g],
        sides = slots(f);
      const filled = sides.reduce((n, s) => n + row[s].poses.slice(0, f.each).filter(Boolean).length, 0);
      const wear = sides.map((s) => row[s].wear?.name || '随机穿搭').join(' / ');
      return `<div class="ph-group" data-row-group="${g}">
        <div class="ph-line"><b>第 ${g + 1} 组</b><small title="${esc(wear)}">${esc(wear)}</small><small>动作 ${filled}/${f.each * sides.length}</small></div>
        ${sides
          .map(
            (
              side,
            ) => `<div class="ph-sequence" data-dual="${f.pair}">${f.pair ? `<small>${side === 'A' ? '左' : '右'}</small>` : ''}
        ${cell(f, side, g, null)}
        <div class="ph-motions">${Array.from({ length: f.each }, (_, i) => cell(f, side, g, i)).join('')}</div></div>`,
          )
          .join('')}
      </div>`;
    }).join('')}</section>`;
  }
  function controls(f) {
    return `<aside class="ph-inputs" data-set="${f.set}">
    <div class="ph-scroll">
      <div class="ph-line ph-output">${f.set ? '' : '<h2>出图</h2>'}${switcher('set', f.set, ['单张', '组图'])}
        ${f.set ? `<div class="ph-count">${count('count', '组数', 6)}<span>×</span>${count('each', '每组张数', 12)}</div>` : ''}</div>
      <div class="ph-line ph-people">
        ${
          f.set
            ? `<div class="ph-cast-list">${slots(f)
                .map((s) => castButton(f, s))
                .join('')}</div>`
            : '<h2>人物 <small>留空随机生成</small></h2>'
        }
        ${switcher('pair', f.pair, ['单人', '双人'])}
      </div>
      ${
        f.set
          ? sheet(f)
          : slots(f)
              .map(
                (s, i) =>
                  `${f.pair ? `<small class="ph-who">${i ? '右侧人物' : '左侧人物'}</small>` : ''}<div class="ph-slots">${['person', 'wear', 'pose'].map((k) => slot(k, s)).join('')}</div>`,
              )
              .join('')
      }
      <section class="ph-extra">
        <div class="ph-line"><h2>参考图 <small>选填</small></h2></div>
        <div class="ph-add">${f.refs.map((x, i) => `<div>${img(x)}<button class="ph-x" aria-label="移除参考图" data-remove="${i}">×</button></div>`).join('')}
        <label>${I.upload} 上传图片<input type="file" hidden accept="image/jpeg,image/png,image/webp" multiple></label>
        <button data-ph-slot="ref" aria-pressed="${picker?.slot === 'ref'}">${I.image} 成品组图库</button></div>
      </section>
      ${f.set ? `<label class="ph-shared">共用要求<textarea class="textarea" aria-label="共用要求" placeholder="应用到所有照片（选填）" rows="1">${esc(f.note)}</textarea></label>` : ''}
    </div>
    <section class="ph-prompt"></section>
    <footer><div class="ph-line"><small>${f.pair ? '双人同框' : '单人照'} · ${f.set ? f.count + ' 组，共 ' + total(f) + ' 张' : '1 张'}</small>
      ${f.set && total(f) > 1 && !book() ? `<button class="btn btn-secondary" data-ph="trial">${f.trial ? '重新试拍' : '试拍本张'}</button>` : ''}
      <button class="btn btn-primary" data-ph="make">${I.spark} 生成 ${total(f)} 张</button></div></footer>
    </aside>`;
  }

  function selectResult(index) {
    const f = form(),
      saved = book()?.draft.photoSetup;
    if (f.set && index < total(f) && (!saved || saved.each === f.each))
      P.select(f, Math.floor(index / f.each), index % f.each);
  }
  function showPrompt(host) {
    const target = host.querySelector('.ph-prompt');
    const f = form(),
      n = f.set ? f.g * f.each + f.i : 0;
    const { recipe, auto, key, signature, manual } = P.build(f);
    const prev = target.querySelector('.ph-prompt-text');
    const same = target.dataset.index === String(n) && prev?.value === recipe.text;
    const pos = same ? prev.scrollTop : 0;
    target.dataset.index = String(n);
    const labels = { char: '人像', costume: '服装', pose: '姿势', main: '参考' };
    target.innerHTML = `<div class="ph-line"><h2>提示词</h2>
      ${
        f.set
          ? `<div class="ph-pager"><button data-ph="before" aria-label="上一张提示词" ${n === 0 ? 'disabled' : ''}>‹</button>
       <b>${recipe.name}</b><button data-ph="after" aria-label="下一张提示词" ${n + 1 === total(f) ? 'disabled' : ''}>›</button></div>`
          : ''
      }
      <button data-ph="reset" ${manual ? '' : 'disabled'}>${I.refresh} 重置</button>
      <button data-ph="copy">${I.copy} 复制</button></div>
      ${recipe.refs.length ? `<div class="ph-figures">${recipe.refs.map((x, j) => `<span title="${esc(x.name)}">${img(x, x.key === 'char')}图 ${j + 1} · ${labels[x.key] || '参考'}</span>`).join('')}</div>` : ''}
      <textarea class="textarea ph-prompt-text" aria-label="完整提示词" spellcheck="false">${esc(recipe.text)}</textarea>`;
    const text = target.querySelector('.ph-prompt-text');
    text.scrollTop = pos;
    text.oninput = () => {
      f.edits ??= {};
      if (text.value === auto) delete f.edits[key];
      else
        f.edits[key] = {
          signature,
          text: text.value,
          append: text.value.startsWith(auto) ? text.value.slice(auto.length) : '',
        };
      actionLabel(host);
      target.querySelector('[data-ph=reset]').disabled = !f.edits[key];
      remember();
    };
  }

  function library(k, query) {
    if (k === 'person')
      return characters().map((c) => {
        const p = CS.continuity.identityRefs(c)[0];
        return { id: c.id, name: c.name, img: p.img, crop: p.crop, search: CS.actor.summary(c), raw: c };
      });
    if (k === 'ref')
      return CS.shelf.posts().flatMap((p) =>
        (p.media || [])
          .filter((m) => m.img)
          .map((m, i) => ({
            id: p.id + '-' + i,
            img: m.img,
            name: p.title + ' · ' + pad(i),
            search: [m.label, CS.shelf.styleOf(p)].join(' '),
          })),
      );
    return assetFiles(k).map((r) => ({
      id: r.id,
      img: CS.atlas.preferred(r, r.files, query).img,
      name: r.name,
      search: r.search,
      raw: r,
    }));
  }

  function projectList() {
    const drafts = Object.values(desk().drafts).map((f) => ({
      id: f.id,
      title: label(f),
      time: f.updated,
      draft: f,
      images: [
        ...slots(f).map((s) => f.cast[s].person),
        ...(f.set ? f.groups?.slice(0, f.count).map((g) => g.A.wear) || [] : [f.cast.A.pose, f.cast.A.wear]),
        ...f.refs,
      ]
        .filter(Boolean)
        .map((v) => v.img),
    }));
    const saved = CS.hub
      .recent()
      .map((row) => (row.work?.draft?.photoSetup ? { ...row, images: row.work.images } : row));
    return [...drafts, ...saved].sort((a, b) => (b.time || 0) - (a.time || 0));
  }
  function selectProject(row, host) {
    if (row.draft) activate(structuredClone(row.draft));
    else if (row.work?.draft?.photoSetup)
      activate({ ...structuredClone(row.work.draft.photoSetup), id: A.id(), workId: row.work.id });
    else {
      const work = row.work,
        setup = row.setup || work?.draft || {};
      const links = work?.shots?.[0] ? CS.imageLinks.shot(work.shots[0]) : [];
      const f = empty();
      f.pair = links.length > 1 || !!row.cast?.B;
      for (const [i, s] of slots(f).entries()) {
        const b = links[i] || {},
          c = row.cast?.[s];
        f.cast[s] = {
          person: c?.person || find('person', b.characterId || (!i && setup.charId)),
          pose: c?.pose || find('pose', b.poseId || (!i && setup.poseIds?.[0])),
          wear: c?.wear || find('wear', b.costumeId || (!i && setup.costumeIds?.[0])),
        };
      }
      f.note = setup.prompt || '';
      f.set = row.images.length > 1;
      if (f.set) f.each = Math.min(12, row.images.length);
      activate(f);
      legacy = row;
      showWorks = false;
    }
    render(host);
  }

  function chooseSlot(f, slot) {
    const [side, k, g, i] = slot.split('-');
    if (g !== undefined) P.select(f, +g, i === undefined ? (f.g === +g ? f.i : 0) : +i);
    const sameLibrary = picker?.slot.split('-')[1] === k && k !== undefined;
    picker = { slot, query: sameLibrary ? picker.query : '', page: sameLibrary ? picker.page : 0, size: 18 };
    if (f.set && g !== undefined) {
      picker.sequence = !P.role(f, side)[k];
      picker.target = { g: f.g, i: f.i };
    }
  }
  function place(f, choice, k, side, x) {
    if (!choice.target) {
      P.assign(f, side, k, x);
      return;
    }
    const { g, i } = choice.target;
    P.assign(f, side, k, x, g, i);
    choice.slot = side + '-' + k + '-' + g + (k === 'pose' ? '-' + i : '');
    choice.next = choice.sequence ? P.nextEmpty(f, side, k, g, i) : null;
    choice.complete = choice.sequence && !choice.next;
    if (choice.next) choice.target = choice.next;
    else choice.sequence = false;
  }
  function placement(f, k, side, choice, id) {
    if (k === 'ref') return f.refs.some((t) => t.id === id) ? '✓' : '';
    if (!choice.target) return keyOf(P.role(f, side)[k]) === id ? '✓' : '';
    if (k === 'wear')
      return f.groups
        .slice(0, f.count)
        .flatMap((r, g) => (keyOf(r[side].wear) === id ? [g + 1] : []))
        .join('·');
    return f.groups[f.g][side].poses
      .slice(0, f.each)
      .flatMap((p, i) => (keyOf(p) === id ? [pad(i)] : []))
      .join('·');
  }
  function pickerTitle(f, choice, k, side) {
    if (!choice) return '我的作品';
    const name = titles[k] + (f.pair && k !== 'ref' ? (side === 'A' ? ' · 左侧' : ' · 右侧') : '');
    if (!choice.target) return name;
    if (choice.complete) return name + '<small>已填完</small>';
    const { g, i } = choice.target;
    const where = k === 'pose' ? P.title(f, g, i) : '第 ' + (g + 1) + ' 组';
    return name + '<small>' + (choice.next ? '下一格 · ' : '') + where + '</small>';
  }

  function panel(host, root) {
    const f = form(),
      choice = picker,
      view = choice || worksPage;
    const [side, k] = choice?.slot === 'ref' ? ['A', 'ref'] : choice ? choice.slot.split('-') : ['', ''];
    const title = pickerTitle(f, choice, k, side);
    root.innerHTML = `<header class="ph-line"><h2>${title}</h2><div class="ph-line">
      <input class="input" type="search" value="${esc(view.query)}" aria-label="搜索${choice ? titles[k] : title}" placeholder="搜索${choice ? names[k] || '参考图' : '作品'}">
      ${choice ? '<button class="btn btn-secondary" data-ph="done">完成</button>' : currentWork() ? '<button class="btn btn-secondary" data-ph="results">返回照片</button>' : ''}
      </div></header><div class="ph-grid" data-kind="${k || 'works'}"></div><div class="ph-pages"></div>`;
    const pool = root.querySelector('.ph-grid'),
      search = root.querySelector('input');
    const data = choice ? null : projectList();
    function draw() {
      const words = view.query.trim().toLowerCase().split(/\s+/);
      const rows = (data || library(k, view.query)).filter((r) =>
        words.every((w) =>
          [r.name, r.title, r.search, r.meta, choice && k !== 'ref' ? CS.creator.code(k, r.id) : '']
            .join(' ')
            .toLowerCase()
            .includes(w),
        ),
      );
      const page = CS.hub.paginate(root.querySelector('.ph-pages'), rows, view, draw, true);
      if (choice) root.querySelector('h2').innerHTML = pickerTitle(f, choice, k, side);
      pool.innerHTML =
        page
          .map((x, i) => {
            if (!choice) {
              const samples = x.images.slice(0, 3);
              const setup = x.work?.draft?.photoSetup;
              const desc = x.draft
                ? '草稿'
                : setup?.set
                  ? setup.count + ' 组 · ' + x.images.length + ' 张'
                  : x.images.length + ' 张';
              return `<button class="ph-card" data-row="${i}"><div class="ph-cover" data-n="${samples.length}">${samples.map((src) => img({ img: src })).join('') || I.image}</div><div><b>${esc(x.title)}</b><small>${desc}</small></div></button>`;
            }
            const badge =
                k === 'ref' ? (f.refs.some((t) => t.img === x.img) ? '✓' : '') : placement(f, k, side, choice, x.id),
              selected = !!badge;
            const other = k === 'person' && f.pair && keyOf(f.cast[side === 'A' ? 'B' : 'A'].person) === x.id;
            return `<button class="ph-card" data-row="${i}" aria-pressed="${selected}" ${other ? 'disabled' : ''}><div class="ph-cover">${img(x, k === 'person')}${selected ? `<span>${badge}</span>` : ''}</div><div><b>${k !== 'ref' ? `<i class="cr-code">${CS.creator.code(k, x.id)}</i> ` : ''}${esc(x.name)}</b>${other ? '<small>另一人已选</small>' : ''}</div></button>`;
          })
          .join('') || '<div class="ph-none">没有匹配的图片</div>';
      pool.scrollTop = 0;
      pool.onclick = (e) => {
        const btn = e.target.closest('[data-row]');
        if (!btn) return;
        const x = page[+btn.dataset.row];
        if (!choice) return selectProject(x, host);
        if (choice.complete) return shell.toast('已填完，点左侧格子可替换');
        if (k === 'ref') {
          const found = f.refs.findIndex((r) => r.img === x.img);
          if (found >= 0) f.refs.splice(found, 1);
          else f.refs.push({ id: x.id, img: x.img, name: x.name });
        } else {
          place(f, choice, k, side, item(k, x.raw, { query: view.query }));
          state.selection = { studio: 'image', nodeId: 'img:' + f.id + ':' + choice.slot, assetId: x.id, role: k };
        }
        remember();
        inputs(host);
        const y = pool.scrollTop;
        draw();
        pool.scrollTop = y;
      };
    }
    search.oninput = () => {
      view.query = search.value;
      view.page = 0;
      draw();
    };
    draw();
  }
  function results(root, w) {
    const photos = w.images,
      setup = w.draft?.photoSetup;
    const per = setup ? size(setup) : Math.max(1, photos.length);
    const step = large !== null;
    const active = step ? w.shots?.[large] : null;
    const summary = active ? A.frame(active).origin : w.trial?.preview.origin || (setup ? '本地预览' : '');
    const currentGroup = step ? Math.floor(large / per) : 0;
    const stored = setup && collected(w, currentGroup);
    root.innerHTML = `<header class="ph-line"><h2>${esc(w.title)} <small>${summary}</small> <small data-ph-stale hidden>待更新</small></h2>
      <div class="ph-line">${active?.version > 0 ? '<button class="btn btn-secondary" data-ph="compare">看上版</button>' : ''}${step && photos.length > 1 ? '<button class="btn btn-secondary" data-ph="all">看全部</button>' : ''}<button class="btn btn-secondary" data-ph="works">我的作品</button></div></header>
      <div class="ph-results"></div>`;
    const area = root.querySelector('.ph-results');
    if (step) {
      const pos = setup?.set
        ? '第 ' + (currentGroup + 1) + ' 组 · ' + ((large % per) + 1) + ' / ' + per
        : large + 1 + ' / ' + photos.length;
      area.innerHTML = `<div class="ph-large"><button class="ph-zoom" data-ph="zoom" title="放大查看"><img src="${esc(photos[large])}" alt="第 ${large + 1} 张"></button>
        <div class="ph-line">${photos.length > 1 ? `<button class="btn btn-secondary" data-ph="prev" ${large === 0 ? 'disabled' : ''}>‹</button>${pos}<button class="btn btn-secondary" data-ph="next" ${large + 1 === photos.length ? 'disabled' : ''}>›</button>` : ''}
        <button class="btn btn-secondary" data-ph="download">下载</button>
        ${setup ? `<label class="btn btn-secondary">导入成图<input hidden type="file" accept="image/png,image/jpeg,image/webp" data-ph-import></label><button class="btn btn-secondary" data-save-group="${currentGroup}" ${stored ? 'disabled' : ''}>${stored ? '已存入图库' : '存入图库'}</button>` : ''}
        </div>
        ${photos.length > 1 ? `<div class="ph-film">${photos.map((src, i) => `<button data-print="${i}" aria-label="第 ${i + 1} 张" aria-pressed="${large === i}" data-studio-node-id="img:${w.id}:photo-${i}">${img({ img: src })}<small>${Math.floor(i / per) + 1}·${pad(i % per)}</small></button>`).join('')}</div>` : ''}
        </div>`;
      const strip = area.querySelector('.ph-film');
      if (strip) {
        const selected = strip.querySelector('[aria-pressed=true]');
        strip.scrollLeft = selected.offsetLeft - strip.clientWidth / 2 + selected.clientWidth / 2;
      }
      const upload = area.querySelector('[data-ph-import]');
      if (upload && active)
        upload.onchange = async () => {
          const file = upload.files[0],
            index = large;
          if (!file) return;
          try {
            const src = await T.readPhoto(file);
            active.versions.push({ img: src, origin: '导入成图', parent: active.version, recipe: active.recipe });
            active.version = active.versions.length - 1;
            w.images[index] = src;
            if (index === 0) w.cover = src;
            CS.creator.register(w);
            A.persist();
            if (root.isConnected && book() === w) results(root, w);
          } catch {
            shell.toast('图片读取失败');
          }
        };
      return;
    }
    if (!photos.length) {
      area.innerHTML = '<div class="ph-none">暂无照片</div>';
      return;
    }
    area.innerHTML = Array.from({ length: Math.ceil(photos.length / per) }, (_, n) => {
      const stored = setup && collected(w, n);
      const group = photos.slice(n * per, n * per + per);
      const looks = setup?.set
        ? slots(setup)
            .map((s) => P.role(P.prepare(structuredClone(setup)), s, n, 0).wear?.name || '随机穿搭')
            .join(' / ')
        : '';
      return `<section><div class="ph-line"><b>${setup?.set ? '第 ' + (n + 1) + ' 组 · ' : ''}${group.length} 张 <small>${esc(looks)}</small></b>
      ${setup ? `<button class="btn btn-secondary" data-save-group="${n}" ${stored ? 'disabled' : ''}>${stored ? '已存入图库' : '存入图库'}</button>` : ''}</div>
      <div class="ph-prints" style="--ph-columns:${Math.min(6, group.length)}" data-single="${group.length === 1}" data-pair="${!!setup?.pair}">${group.map((src, i) => `<button data-print="${n * per + i}" data-studio-node-id="img:${w.id}:photo-${n * per + i}" aria-label="查看第 ${n * per + i + 1} 张">${img({ img: src })}<small>${pad(i)}</small></button>`).join('')}</div></section>`;
    }).join('');
  }
  function followShot(host) {
    const f = form(),
      work = book(),
      setup = work?.draft?.photoSetup;
    if (!setup?.set || !f.set || showWorks || legacy || large === null || setup.each !== f.each || f.g >= setup.count)
      return;
    const n = f.g * f.each + f.i;
    if (n === large) return;
    large = n;
    results(host.querySelector('.ph-body'), work);
  }
  function show(host) {
    const root = host.querySelector('.ph-body');
    const shelf = host.querySelector('.ph-shelf');
    const visible = !!currentWork() && !showWorks;
    shelf.hidden = !(visible && picker);
    if (!visible) panel(host, root);
    else {
      results(root, currentWork());
      actionLabel(host);
      if (picker) panel(host, shelf);
    }
    if (shelf.hidden) shelf.innerHTML = '';
  }
  function inputs(host) {
    const old = host.querySelector('.ph-inputs');
    const y = old?.querySelector('.ph-scroll').scrollTop || 0;
    if (old) old.outerHTML = controls(form());
    else host.insertAdjacentHTML('afterbegin', controls(form()));
    host.querySelector('.ph-scroll').scrollTop = y;
    showPrompt(host);
    followShot(host);
    actionLabel(host);
    const shared = host.querySelector('.ph-shared textarea');
    if (shared)
      shared.oninput = (e) => {
        form().note = e.target.value;
        showPrompt(host);
        actionLabel(host);
        remember();
      };
    const area = host.querySelector('.ph-add');
    const upload = async (files) => {
      if (!files.length) return;
      const f = form();
      try {
        const data = await Promise.all(files.map((file) => T.readPhoto(file)));
        if (!host.isConnected || form() !== f) return;
        data.forEach((src, n) => {
          if (!f.refs.some((x) => x.img === src)) f.refs.push({ id: A.id(), name: files[n].name, img: src });
        });
        remember();
        inputs(host);
        if (picker?.slot === 'ref') show(host);
      } catch {
        shell.toast('请选择 JPG、PNG 或 WebP 图片');
      }
    };
    area.querySelector('input').onchange = (e) => upload([...e.target.files]);
    area.ondragover = (e) => {
      e.preventDefault();
      area.classList.add('ph-over');
    };
    area.ondragleave = () => area.classList.remove('ph-over');
    area.ondrop = (e) => {
      e.preventDefault();
      area.classList.remove('ph-over');
      upload([...e.dataTransfer.files]);
    };
  }
  let initial = true;
  function example() {
    if (!initial) return;
    initial = false;
    const url = new URL(location.href),
      sample = url.searchParams.get('sample');
    if (!['three-sets', 'two-refs', 'three-refs'].includes(sample)) return;
    const f = empty();
    const looks = assetFiles('wear'),
      motions = assetFiles('pose');
    const get = (key, items, id) => {
      const found = items.find((x) => x.id === id);
      return found && item(key, found);
    };
    if (sample !== 'two-refs') f.cast.A.person = find('person', 'snow');
    if (sample === 'three-sets') {
      f.set = true;
      f.count = 3;
      P.prepare(f);
      const plan = [
        ['snow-dress', 'snow-side', 'snow-down', 'snow-stand', 'study-book0', 'study-book1', 'study-pine1'],
        ['snow-red-robe', 'snow-down', 'snow-side', 'snow-stand', 'study-robe0', 'study-robe1', 'study-bloom0'],
        ['outfit-coat', 'study-night0', 'study-river1', 'study-pine1', 'study-book0', 'study-bloom0', 'study-robe1'],
      ];
      plan.forEach(([wear, ...poses], g) => {
        f.groups[g].A.wear = get('wear', looks, wear);
        f.groups[g].A.poses = poses.map((id) => get('pose', motions, id));
      });
    } else {
      f.cast.A.wear = get('wear', looks, 'snow-dress');
      f.cast.A.pose = get('pose', motions, 'snow-side');
    }
    activate(f);
    if (location.protocol !== 'file:') {
      url.searchParams.delete('sample');
      history.replaceState(history.state, '', url);
    }
  }
  function render(host) {
    example();
    if (showWorks === null) {
      showWorks = !currentWork();
      if (!showWorks)
        large = book() && form().set ? Math.min(form().g * form().each + form().i, book().images.length - 1) : 0;
    }
    host.classList.add('ph-studio', 'page-canvas');
    host.innerHTML = `<main class="ph-main"><div class="ph-body"></div><section class="ph-shelf" hidden></section></main>`;
    inputs(host);
    host
      .querySelector('.ph-inputs')
      .insertAdjacentHTML(
        'beforebegin',
        '<div class="ph-heading"><h2>照片创作</h2><button class="btn btn-secondary" data-ph="new">＋ 新建</button></div>',
      );
    show(host);
    host.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button || button.closest('.ph-grid,.ph-pages')) return;
      const d = button.dataset,
        f = form(),
        action = d.ph;
      if (action === 'compare') {
        const o = book().shots[large],
          previous = button.getAttribute('aria-pressed') !== 'true';
        const v = previous ? o.versions[A.frame(o).parent ?? o.version - 1] : A.frame(o);
        host.querySelector('.ph-zoom img').src = v.img;
        button.setAttribute('aria-pressed', String(previous));
        button.textContent = previous ? '看新版' : '看上版';
        host.querySelector('[data-ph=download]').disabled = previous;
        return;
      }
      if (action === 'zoom') {
        const photo = button.querySelector('img').cloneNode();
        const viewer = document.createElement('dialog');
        viewer.className = 'ph-viewer';
        viewer.innerHTML = '<button aria-label="关闭预览">×</button>';
        viewer.append(photo);
        document.body.append(viewer);
        viewer.onclick = () => viewer.close();
        viewer.onclose = () => viewer.remove();
        viewer.showModal();
        return;
      }
      if (action === 'trial') return generate(host, true);
      if (action === 'copy') return T.copyText(P.build(f).recipe.text);
      if (action === 'reset') {
        delete f.edits[P.build(f).key];
        remember();
        showPrompt(host);
        actionLabel(host);
        return;
      }
      if (action === 'before' || action === 'after') {
        const n = f.g * f.each + f.i + (action === 'before' ? -1 : 1);
        P.select(f, Math.floor(n / f.each), n % f.each);
        if (picker?.target) {
          const [s, k] = picker.slot.split('-');
          chooseSlot(f, s + '-' + k + '-' + f.g + (k === 'pose' ? '-' + f.i : ''));
          show(host);
        }
        inputs(host);
        return;
      }
      if (d.phSlot) {
        if (picker?.slot === d.phSlot && !picker.target) picker = null;
        else chooseSlot(f, d.phSlot);
      } else if (d.phClear) {
        const [s, k, g, i] = d.phClear.split('-');
        P.assign(f, s, k, null, g === undefined ? f.g : +g, i === undefined ? 0 : +i);
        if (picker?.target) chooseSlot(f, d.phClear);
        remember();
      } else if (d.remove != null) {
        f.refs.splice(+d.remove, 1);
        remember();
      } else if (d.phSwitch) {
        f[d.phSwitch] = d.flag === '1';
        if (d.phSwitch === 'set' && picker?.slot !== 'ref' && !picker?.slot.endsWith('person')) picker = null;
        P.prepare(f);
        if (!f.pair && picker?.slot.startsWith('B-')) picker = null;
        if (f.pair && f.cast.A.person && keyOf(f.cast.A.person) === keyOf(f.cast.B.person)) delete f.cast.B.person;
        remember();
      } else if (d.count) {
        f[d.count] += Number(d.by);
        P.prepare(f);
        if (picker?.target) {
          const [s, k] = picker.slot.split('-');
          chooseSlot(f, s + '-' + k + '-' + f.g + (k === 'pose' ? '-' + f.i : ''));
          show(host);
        }
        remember();
        inputs(host);
        return;
      } else if (d.print != null) {
        large = +d.print;
        state.selection = { studio: 'image', nodeId: button.dataset.studioNodeId, role: 'output' };
      } else if (d.saveGroup != null) {
        collect(book(), +d.saveGroup);
        button.textContent = '已存入图库';
        button.disabled = true;
        return;
      } else if (action === 'new') {
        newPhoto();
      } else if (action === 'make') return generate(host);
      else if (action === 'works') {
        large = null;
        picker = null;
        showWorks = true;
      } else if (action === 'results') {
        showWorks = false;
        if (trialWork()) large = 0;
      } else if (action === 'done') picker = null;
      else if (action === 'all') large = null;
      else if (action === 'next') large++;
      else if (action === 'prev') large--;
      else if (action === 'download')
        return T.download(currentWork().images[large], currentWork().title + '-' + pad(large));
      else return;
      if (large !== null && (d.print != null || action === 'prev' || action === 'next')) {
        selectResult(large);
        if (picker?.target) {
          const [side, kind] = picker.slot.split('-');
          chooseSlot(f, side + '-' + kind + '-' + f.g + (kind === 'pose' ? '-' + f.i : ''));
        }
      }
      const track = host.querySelector('.ph-grid, .ph-results');
      const keepScroll =
        d.phClear ||
        d.remove != null ||
        d.phSwitch ||
        (d.phSlot && picker?.target && host.querySelector('.ph-grid')?.dataset.kind === picker.slot.split('-')[1]);
      const top = track?.scrollTop;
      inputs(host);
      show(host);
      const next = host.querySelector('.ph-grid, .ph-results');
      if (keepScroll && top && next) next.scrollTop = top;
    };
  }
  CS.desks.renderers.create = render;
  CS.desks.names.create = '照片创作';
  CS.photos = { open, use, start, empty, find };
})();
