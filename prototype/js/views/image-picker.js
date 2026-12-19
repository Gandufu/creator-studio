(function () {
  'use strict';
  const { state, esc, shell, imageSession: A, imageEngine: E, imageTools: T, wirePlan: W, desks: D } = CS;
  const im = state.image,
    copy = structuredClone;
  const close = () => shell.closeDialog();
  const kinds = { person: '身份', wear: '服装', pose: '姿势', scene: '场景', style: '风格' };
  const tabs = {
    recent: '最近使用',
    assets: '图库',
    works: '选片与定稿',
    outputs: '生成记录',
    upload: '本地上传',
  };
  const image = (src) => `<img src="${esc(src)}" alt="">`;
  const options = (obj, v) =>
    Object.entries(obj)
      .map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${esc(l)}</option>`)
      .join('');
  const photo = (img, name, origin = '', purpose) => ({ img, name, origin, purpose });
  function workRow(work, revision) {
    const releases = work.releases || [];
    const latest = work.status === '草稿' ? -1 : releases.length - 1;
    const selected = revision ?? latest;
    const w = selected === latest ? work : releases[selected];
    const label = w.status === '草稿' ? '工作稿' : '定稿' + (selected >= 0 ? ' V' + (selected + 1) : '');
    return {
      title: w.title,
      editions: releases.length && latest !== 0 ? { work, selected } : null,
      cover: w.cover,
      meta: label,
      items: w.images.map((img, i) => photo(img, w.title + ' · ' + D.pad(i), w.id + ' · ' + label)),
    };
  }
  function sources(board) {
    const bank = W.catalog(board);
    const assets = CS.shelf
      .assets(board, bank)
      .filter((row) => !CS.shelf.isCharacter(row))
      .map((row) => ({
        title: row.name,
        cover: row.imgs[0],
        meta: row.meta,
        kind: row.kind,
        preset: bank[row.ids[0]].style,
        items: row.imgs.map((img, i) =>
          photo(
            img,
            row.labels[i] || row.name,
            row.source || row.name,
            row.kind === 'style' ? row.labels[i] : undefined,
          ),
        ),
      }));
    const outputs = CS.hub.stacks().map((stack) => {
      const row = stack.main;
      return {
        title: row.name,
        cover: row.imgs[0],
        meta: row.run.draft.title + ' · 版本',
        items: stack.versions.map((r) => photo(r.imgs[0], r.name + ' · v' + (r.j + 1), r.run.id)),
      };
    });
    const recent = (board.recentRefs || []).map((x) => ({
      title: x.name,
      cover: x.img,
      items: [x],
      meta: '最近使用',
    }));
    const posts = CS.shelf
      .posts()
      .filter((c) => c.media?.length)
      .map((c) => ({
        kind: c.workId ? 'final' : 'reference',
        post: c,
        title: c.title,
        cover: c.cover || c.media[0].img,
        meta: CS.albums.album(c) ? CS.albums.title(c) : CS.shelf.styleOf(c),
        items: c.media
          .filter((m) => m.img)
          .map((m) => ({
            ...photo(m.img, m.label || c.title, c.sourceUrl),
            note:
              m.custom ||
              m.promptZh ||
              m.promptOverride ||
              (m.inherit === false ? '' : c.promptZh || c.promptOriginal),
          })),
      }))
      .filter((x) => x.items.length);
    return {
      recent,
      assets: [...posts, ...assets],
      works: CS.hub.scopedWorks().map((w) => workRow(w)),
      outputs,
      upload: [],
    };
  }
  function remember(b, items) {
    b.recentRefs = [...items, ...(b.recentRefs || []).filter((v) => !items.some((i) => v.img === i.img))].slice(
      0,
      30,
    );
  }
  async function styleFor(items, name) {
    const files = items.map((item, i) => ({
      img: item.img,
      role: item.purpose || ['取色', '光影', '质感'][i % 3],
      sourceUrl: item.origin,
      name: item.name,
    }));
    const colors = await Promise.all(files.filter((f) => f.role === '取色').map((f) => E.palette(f.img)));
    const palette =
      colors[0]?.map(
        (_, i) =>
          '#' +
          [1, 3, 5]
            .map((j) =>
              Math.round(colors.reduce((n, a) => n + parseInt(a[i].slice(j, j + 2), 16), 0) / colors.length)
                .toString(16)
                .padStart(2, '0'),
            )
            .join(''),
      ) || (await E.palette(files[0].img));
    return {
      id: A.id(),
      name,
      files,
      swatches: palette,
      grade: { mix: 38 },
      prompt: '仅沿用指定的视觉特征，保留当前主体。',
    };
  }
  function saveLook(look) {
    const v = copy(look);
    const family = im.styles.find((x) => x.name === v.name);
    const same = im.styles.find((x) => x.name === v.name && CS.series.sameLook(x, v));
    if (same) return { look: same, exists: true };
    v.id = A.id();
    v.family = family?.family || family?.id || v.id;
    v.edition = family ? (family.edition || 1) + 1 : 1;
    im.styles.unshift(v);
    A.persist();
    return { look: v, exists: false };
  }
  // Temporary references belong to the canvas. Only explicit saves appear in the shelf.
  async function place(board, items, kind, name, save = false, preset = null) {
    const ids = [],
      family = A.id(),
      pool = Object.values(W.catalog(board));
    let created = false;
    if (kind === 'style') {
      const style = preset ? copy(preset) : await styleFor(items, name);
      if (save) {
        const result = saveLook({ ...style, name });
        return { created: !result.exists, style: result.look };
      }
      const prior = pool.find(
        (x) => x.kind === 'style' && x.transient && x.style && CS.series.sameLook(x.style, style),
      );
      if (prior) ids.push(prior.id);
      else {
        const id = 'user' + A.id();
        board.uploads[id] = { id, name, style, kind, transient: true, img: items[0].img, source: items[0].origin };
        ids.push(id);
      }
    } else {
      for (const item of items) {
        const prior = pool.find(
          (v) => !v.snapshotOf && v.kind === kind && v.img === item.img && (!save || !v.transient),
        );
        if (prior) {
          ids.push(prior.id);
          continue;
        }
        const id = 'user' + A.id();
        board.uploads[id] = {
          id,
          kind,
          name: items.length === 1 ? name : item.name,
          asset: family,
          pack: name,
          img: item.img,
          source: item.origin,
          transient: !save,
        };
        created = true;
        ids.push(id);
      }
    }
    return { kind, ids, created };
  }
  function send(row) {
    if (CS.shelfTarget) CS.shelfTarget(row);
    else {
      CS.shelfItem = row;
      CS.navigate('img-studio', 'wire');
    }
  }
  function ref(img, name, save = false) {
    open({ initialItem: photo(img, name, '成图复用'), role: 'person', save });
  }
  function open({
    tab = 'assets',
    portrait,
    post,
    whole,
    filterKind = '',
    role,
    receive,
    initialItem,
    work,
    revision,
    initial,
    save = false,
    wireTarget,
    dropPoint,
  } = {}) {
    const board = W.create(),
      data = sources(board);
    const sections = { ...tabs };
    if (portrait?.photosOnly) {
      delete sections.recent;
      delete data.recent;
    }
    if (portrait) data.assets = data.assets.filter((row) => row.post);
    if (portrait) {
      if (portrait.library?.length) {
        sections.actor = '角色用图';
        data.actor = portrait.library.map((v) => ({
          title: v.name,
          cover: v.img,
          meta: v.title || v.origin,
          items: [v],
        }));
      }
      if (portrait.samples?.length) {
        sections.examples = '样稿';
        data.examples = portrait.samples;
      }
    }
    if (tab === 'posts') {
      tab = 'assets';
      filterKind = 'reference';
    }
    const roles = receive ? { photo: '新增画面', ...kinds } : kinds;
    let kind = role || (receive ? 'photo' : 'person'),
      query = '',
      category = filterKind,
      chosen = [],
      group = work ? workRow(work, revision) : post ? data.assets.find((row) => row.post === post) : null;
    if (initialItem) {
      group = { title: initialItem.name, items: [initialItem] };
      tab = 'recent';
      chosen = [initialItem];
    }
    if (group && initial != null) chosen = [group.items[initial]];
    if (group && whole) chosen = group.items.map((item) => ({ ...item }));
    let preset = null;
    shell.openDialog({
      title: portrait?.title || (save ? '存为素材' : '统一选图'),
      wide: true,
      body: `<div class="pick-layout"><nav>${Object.entries(sections)
        .map(([k, l]) => `<button data-source="${k}">${l}<small>${data[k].length || ''}</small></button>`)
        .join('')}</nav>
      <section><div class="pick-head"><input type="search" class="input" placeholder="跨来源搜索名称、作者或用途"><select id="pkFilter" class="select">${options({ '': '全部素材', reference: '参考图', final: '成品', ...kinds }, category)}</select><label class="btn btn-secondary">本地上传<input hidden type="file" multiple accept="image/jpeg,image/png,image/webp"></label></div>
      <div class="pick-path"></div><div class="pick-grid"></div>
      <div class="pick-pager"></div><div class="pick-selection"></div></section></div>`,
      foot: `<select class="select" aria-label="选图用途" id="pkRole">${options(roles, kind)}</select><input class="input" maxlength="48" id="pkName" placeholder="素材或风格名称" value="${esc(group?.title || '')}"><span class="is-space"></span><button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-secondary" id="pkSave">存为素材</button><button id="pkApply" class="btn btn-primary"></button>`,
      onMount(body, foot) {
        body.parentElement.classList.add('pick-modal');
        const q = (s) => body.querySelector(s),
          grid = q('.pick-grid'),
          path = q('.pick-path'),
          tray = q('.pick-selection'),
          search = q('[type=search]'),
          filter = q('#pkFilter');
        const field = foot.querySelector('#pkName'),
          apply = foot.querySelector('#pkApply'),
          store = foot.querySelector('#pkSave'),
          roleMenu = foot.querySelector('#pkRole');
        function select(item) {
          const i = chosen.findIndex((x) => x.img === item.img);
          if (i < 0) {
            if (portrait?.single) chosen = [];
            chosen.push({ ...item });
          } else chosen.splice(i, 1);
          preset = null;
          if (!field.value.trim()) field.value = group?.title || item.name;
          draw();
        }
        function showTray() {
          tray.innerHTML = `<b>已选 ${chosen.length} 张</b><div>${chosen.map((x, i) => `<span>${image(x.img)}${kind === 'style' ? `<select data-purpose="${i}" aria-label="第 ${i + 1} 张分工">${['取色', '光影', '质感', '空间', '笔触', '构图'].map((y) => `<option ${(x.purpose || ['取色', '光影', '质感'][i % 3]) === y ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}<button data-remove="${i}" title="移除">×</button></span>`).join('')}</div>${chosen.length ? '<button id="pkClear">清空</button>' : ''}`;
          tray
            .querySelectorAll('[data-remove]')
            .forEach((el) => (el.onclick = () => select(chosen[+el.dataset.remove])));
          tray.querySelectorAll('[data-purpose]').forEach(
            (el) =>
              (el.onchange = () => {
                chosen[+el.dataset.purpose].purpose = el.value;
                preset = null;
              }),
          );
          if (q('#pkClear'))
            q('#pkClear').onclick = () => {
              chosen = [];
              field.value = '';
              preset = null;
              draw();
            };
          roleMenu.hidden = !!portrait;
          store.hidden = save || kind === 'photo';
          field.hidden = kind === 'photo';
          apply.textContent = portrait
            ? portrait.action
            : save
              ? '确认保存'
              : kind === 'style'
                ? '应用风格'
                : receive && kind === 'photo'
                  ? '添加画面'
                  : '放入画布';
          apply.disabled = store.disabled = !chosen.length;
        }
        const pages = new Map();
        function draw(reset = false) {
          const old = reset ? 0 : grid.scrollTop;
          body
            .querySelectorAll('[data-source]')
            .forEach((el) => el.setAttribute('aria-pressed', !query && el.dataset.source === tab));
          const single = !!group;
          const list = query
            ? Object.entries(data).flatMap(([scope, rows]) => rows.map((x) => ({ ...x, scope })))
            : data[tab];
          let rows = single
            ? group.items
            : list.filter(
                (x) =>
                  (!category || x.kind === category) &&
                  [x.title, x.meta, ...x.items.map((i) => i.name)].join(' ').toLowerCase().includes(query),
              );
          path.innerHTML = single
            ? `<button id="pkBack">‹ ${query ? '搜索结果' : sections[tab]}</button><b>${esc(group.title)}</b><button id="pkAll">选择整组</button>`
            : `<b>${query ? '搜索结果' : sections[tab]} · ${rows.length}</b>`;
          filter.hidden = !!portrait || single || tab !== 'assets' || !!query;
          if (single) {
            if (group.editions) {
              const { work, selected } = group.editions;
              const versions = work.releases
                .map((v, i) => [i, '定稿 V' + (i + 1) + ' · ' + v.images.length + ' 张'])
                .reverse();
              if (work.status === '草稿') versions.unshift([-1, '工作稿 · ' + work.images.length + ' 张']);
              const menu = document.createElement('select');
              menu.className = 'select';
              menu.id = 'pkVersion';
              menu.setAttribute('aria-label', '定稿版本');
              for (const [key, label] of versions) menu.add(new Option(label, key, false, key === selected));
              menu.onchange = () => {
                group = workRow(work, +menu.value);
                draw(true);
              };
              q('#pkAll').before(menu);
            }
            if (group.post && !portrait) {
              const create = document.createElement('button');
              create.id = 'pkSeries';
              create.textContent = '新建组图';
              create.onclick = () => CS.series.fromCase(group.post);
              q('#pkAll').before(create);
            }
            q('#pkBack').onclick = () => {
              group = null;
              draw(true);
            };
            q('#pkAll').hidden = !!portrait?.single;
            q('#pkAll').onclick = () => {
              for (const item of group.items) if (!chosen.some((x) => x.img === item.img)) chosen.push({ ...item });
              if (!field.value) field.value = group.title;
              preset =
                chosen.length === group.items.length && chosen.every((x, i) => x.img === group.items[i].img)
                  ? group.preset
                  : null;
              draw();
            };
          }
          const listKey = single ? group : JSON.stringify([tab, query, category]);
          if (!pages.has(listKey)) pages.set(listKey, { page: 0, size: 24 });
          const state = pages.get(listKey);
          const pager = q('.pick-pager');
          rows = CS.hub.paginate(pager, rows, state, () => draw(true));
          if (single && group.items.length <= 6) pager.hidden = true;
          grid.innerHTML =
            rows
              .map((x, i) => {
                const item = single ? x : x.items.length === 1 && !x.editions ? x.items[0] : null;
                const n = item ? chosen.findIndex((y) => y.img === item.img) : -1;
                const cover = single ? x.img === group.cover : false;
                const meta = single
                  ? (cover ? '封面 · ' : '') + D.pad(i + state.page * state.size)
                  : [x.scope ? sections[x.scope] : '', x.meta].filter(Boolean).join(' · ');
                return `<button data-choice="${i}" aria-pressed="${n >= 0}"><div>${!single && CS.albums.album(x.post) ? CS.albums.montage(x.items.map((m) => m.img)) : image(single ? x.img : x.cover)}
              ${n >= 0 ? `<em>✓ ${n + 1}</em>` : !item ? `<em>${x.items.length} 张 ›</em>` : ''}</div>
              <b>${esc(single ? x.name : x.title)}</b><small>${esc(meta)}</small></button>`;
              })
              .join('') ||
            `<div class="hub-empty">${tab === 'upload' && !query ? '从本机选择图片，或拖到这里' : '没有匹配的图片'}</div>`;
          grid.querySelectorAll('[data-choice]').forEach(
            (el) =>
              (el.onclick = () => {
                const x = rows[+el.dataset.choice];
                if (single) return select(x);
                if (x.items.length > 1 || x.editions) {
                  group = x;
                  draw(true);
                } else {
                  select(x.items[0]);
                  if (chosen.length === 1 && chosen[0].img === x.items[0].img) preset = x.preset;
                }
              }),
          );
          grid.scrollTop = old;
          showTray();
        }
        function go(key) {
          tab = key;
          group = null;
          category = query = search.value = filter.value = '';
          draw(true);
        }
        body.querySelectorAll('[data-source]').forEach((el) => (el.onclick = () => go(el.dataset.source)));
        search.oninput = () => {
          query = search.value.trim().toLowerCase();
          group = null;
          category = filter.value = '';
          draw(true);
        };
        filter.onchange = () => {
          category = filter.value;
          draw(true);
        };
        roleMenu.disabled = !!wireTarget;
        if (!post && wireTarget && tab === 'assets') category = filter.value = kind;
        roleMenu.onchange = () => {
          kind = roleMenu.value;
          showTray();
        };
        async function upload(files) {
          try {
            const items = await Promise.all(
              [...files].map(async (f) => photo(await T.readPhoto(f), f.name, '本地上传')),
            );
            if (portrait?.single && items.length > 1) return shell.toast('本次选一张图片');
            if (portrait?.single) chosen = [];
            data.upload.push(...items.map((x) => ({ items: [x], title: x.name, cover: x.img, meta: '本机' })));
            for (const x of items) if (!chosen.some((y) => y.img === x.img)) chosen.push(x);
            preset = null;
            go('upload');
          } catch {
            shell.toast('请选择 JPG、PNG 或 WebP 图片');
          }
        }
        q('[type=file]').onchange = (e) => upload(e.target.files);
        grid.ondragover = (e) => e.preventDefault();
        grid.ondrop = (e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        };
        async function finish(keep) {
          const items = copy(chosen),
            name = field.value.trim() || items[0].name;
          if (kind === 'style' && items.length > 12) return shell.toast('风格参考最多 12 张');
          apply.disabled = store.disabled = true;
          try {
            const look = kind === 'style' ? preset || (await styleFor(items, name)) : null;
            if (!grid.isConnected || !document.querySelector('#dialogBackdrop.open') || W.board() !== board) return;
            if (receive && !keep) {
              if (receive(items, kind, look) === false) return;
              remember(board, items);
              close();
              A.persist();
              return;
            }
            const row = await place(board, items, kind, name, keep, look);
            if (!grid.isConnected || W.board() !== board) return;
            if (!keep) remember(board, items);
            close();
            A.persist();
            if (keep) {
              CS.render();
              shell.toast(row.created ? '已保存到图库' : '图库已有相同内容');
            } else if ((wireTarget || dropPoint) && CS.shelfTarget) CS.shelfTarget(row, wireTarget, dropPoint);
            else send(row);
          } catch {
            shell.toast('图片无法读取，请重新选择');
          } finally {
            apply.disabled = store.disabled = false;
          }
        }
        apply.onclick = () => finish(save);
        store.onclick = () => finish(true);
        draw();
      },
    });
  }
  function pickPhoto(title, apply, action = '选用照片') {
    open({
      tab: 'assets',
      role: 'photo',
      portrait: { title, action, single: true, photosOnly: true },
      receive(items) {
        if (items.length !== 1) return false;
        apply(items[0].img, items[0]);
      },
    });
  }
  CS.pick = { open, ref, saveLook, photo: pickPhoto };
})();
