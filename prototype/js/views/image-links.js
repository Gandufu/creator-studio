(function () {
  'use strict';
  const { state, esc, shell } = CS;
  const im = state.image;
  const fields = [
    ['character', '角色卡', 'identity'],
    ['pose', '白模', 'pose'],
    ['costume', '服装', 'wear'],
  ];
  const catalog = (key) => (key === 'character' ? im.characters : im.refs[key]);
  const lookup = (key, id) => id && catalog(key).find((v) => v.id === id && !v.transient);
  const thumb = (v) => (v?.avatar ? CS.continuity.identityRefs(v)[0].img : v?.thumb);
  function resolve(a, bank) {
    const row = { slot: a.slot, position: a.position };
    for (const [key, , ref] of fields) {
      const refId = a[ref] || null;
      const candidate = key === 'character' ? a.characterCard : null;
      const id = candidate || a[key + 'Id'] || bank?.[refId]?.asset || refId;
      const item = lookup(key, id);
      row[key + 'Id'] = item?.id || candidate || null;
      row[key + 'Name'] = item?.name || null;
      row[key + 'Ref'] = refId;
    }
    return row;
  }
  // Older plans only stored view keys. Match an exact catalog key, never a name or a face.
  function read(recipe) {
    if (recipe?.bindings) return recipe.bindings;
    if (!recipe?.input) return [];
    const d = recipe.input;
    if (d.actors) {
      const bank = CS.wirePlan.catalog(im.wireBoard || {});
      return d.actors.map((a) => resolve(a, bank));
    }
    const a = {
      slot: 'A',
      position: d.charId ? '主体' : '',
      identity: d.charId,
      pose: d.poseIds?.[0],
      wear: d.costumeIds?.[0],
    };
    if (!a.identity && !a.wear && !a.pose) return [];
    const row = resolve(a);
    if (!d.wire && row.characterId && d.identity?.name) row.characterName = d.identity.name;
    if (d.wire && recipe.wireInputs) {
      for (const [key, , ref] of fields)
        row[key + 'Ref'] = recipe.wireInputs[ref === 'identity' ? 'person' : ref]?.[0] || row[key + 'Ref'];
    }
    if (row.costumeId && d.costumeView?.id === row.costumeId) row.costumeIndex = d.costumeView.index;
    if (row.poseId) row.poseView = [d.poseView, d.poseVariant].filter(Boolean).join(' · ');
    return [row];
  }
  const recipeOf = (o) => o && (CS.imageSession.frame(o)?.recipe || o.recipe);
  const shot = (o) => read(recipeOf(o));
  const metadata = (o) => ({ bindings: structuredClone(shot(o)), cast: structuredClone(recipeOf(o)?.cast) });
  const labels = (rows) =>
    (rows || []).flatMap((r) =>
      fields.flatMap(([k]) => [r[k + 'Name'], lookup(k, r[k + 'Id'])?.name]).filter(Boolean),
    );
  function open(key, id) {
    const v = lookup(key, id);
    if (!v) return shell.toast('原档案已移除');
    shell.closeDialog();
    if (key === 'character') return CS.characters.show(v);
    if (key === 'costume') return CS.wardrobes.inspect(v);
    const pose = CS.poses.list().find((p) => p.id === id);
    CS.poses.inspect(
      pose || {
        ...v,
        files: v.files?.length ? v.files : [{ img: v.thumb, view: v.views?.[0], role: v.variants?.[0] || '参考图' }],
      },
    );
  }
  // Manual labels on imported photos are independent of generated recipe snapshots.
  function mount(root, source, photo, onSave) {
    let rows = read(source);
    const host = root.querySelector('.img-parts');
    if (!host) return;
    let draft,
      active = 0,
      field = 'character';
    function editor() {
      const row = draft[active];
      const items =
        field === 'pose'
          ? CS.poses.list().filter((p) => !p.preset)
          : catalog(field).filter((v) => !v.transient && !v.photoOnly);
      host.innerHTML = `<header><b>关联档案</b><button data-cancel>取消</button><button data-save>保存</button></header>
 <div class="pm-chips">${draft.map((r, i) => `<button data-actor="${i}" aria-pressed="${active === i}">角色 ${r.slot}</button>`).join('')}${draft.length < 4 ? '<button data-add>＋ 人物</button>' : ''}</div>
 <div class="pm-chips">${fields.map(([k, t]) => `<button data-part="${k}" aria-pressed="${field === k}">${t}${row[k + 'Id'] ? ' ✓' : ''}</button>`).join('')}<button data-unset>清空</button></div>
 <input class="input" type="search" placeholder="搜索名称"><div class="part-wall"></div>`;
      const q = (s) => host.querySelector(s);
      function list() {
        const query = q('input').value.trim().toLowerCase();
        q('.part-wall').innerHTML =
          items
            .map((x, i) =>
              x.name.toLowerCase().includes(query)
                ? `<button data-pick-part="${i}" aria-pressed="${row[field + 'Id'] === x.id}"><img loading="lazy" src="${esc(thumb(x))}" alt=""><span>${esc(x.name)}</span></button>`
                : '',
            )
            .join('') || '<small>没有匹配的档案</small>';
        host.querySelectorAll('[data-pick-part]').forEach(
          (el) =>
            (el.onclick = () => {
              const v = items[+el.dataset.pickPart];
              if (field === 'character' && draft.some((r) => r !== row && r.characterId === v.id))
                return shell.toast('该角色已关联');
              row[field + 'Id'] = v.id;
              row[field + 'Name'] = v.name;
              editor();
            }),
        );
      }
      q('input').oninput = list;
      list();
      host.querySelectorAll('[data-actor]').forEach(
        (el) =>
          (el.onclick = () => {
            active = +el.dataset.actor;
            field = 'character';
            editor();
          }),
      );
      host.querySelectorAll('[data-part]').forEach(
        (el) =>
          (el.onclick = () => {
            field = el.dataset.part;
            editor();
          }),
      );
      if (q('[data-add]'))
        q('[data-add]').onclick = () => {
          draft.push(resolve({ slot: [...'ABCD'].find((k) => !draft.some((r) => r.slot === k)) }));
          active = draft.length - 1;
          field = 'character';
          editor();
        };
      q('[data-unset]').onclick = () => {
        row[field + 'Id'] = row[field + 'Name'] = null;
        editor();
      };
      q('[data-cancel]').onclick = draw;
      q('[data-save]').onclick = () => {
        rows = photo.bindings = draft.filter((r) => fields.some(([k]) => r[k + 'Id']));
        CS.imageTools.persist();
        draw();
        onSave?.();
        shell.toast('已保存本张关联');
      };
    }
    function draw() {
      host.hidden = !rows.length && !photo;
      if (host.hidden) return;
      const poses = rows.some((r) => r.poseId && !source.cast?.[r.slot]?.pose) ? CS.poses.list() : [];
      const parts = rows.map((row, index) => {
        const snapshot = source.cast?.[row.slot];
        const tiles = fields
          .map(([key, label, ref]) => {
            const id = row[key + 'Id'],
              item = lookup(key, id);
            const image = snapshot?.[ref === 'identity' ? 'person' : ref === 'wear' ? 'wear' : 'pose'];
            if (!id && !image && !row[key + 'Ref']) return '';
            const name = image?.name || row[key + 'Name'] || item?.name || '参考图';
            const img = image?.img || (key === 'pose' && poses.find((x) => x.id === id)?.thumb) || thumb(item);
            return `<button class="part-item" data-link-key="${key}" data-person="${index}" ${item ? '' : 'disabled'} title="${esc(name)}">
            ${img ? `<img src="${esc(img)}" alt="">` : ''}<small>${label}</small><span>${esc(name)}${!item && id ? ' · 已移除' : ''}</span></button>`;
          })
          .join('');
        return `<div class="part-group">${rows.length > 1 ? `<small>角色 ${esc(row.slot)}　${esc(row.position || '')}</small>` : ''}<div class="part-items">${tiles}</div></div>`;
      });
      host.innerHTML = `<header><b>图片组成</b>${rows.length && rows.every((r) => r.characterId) ? '<button data-recast>沿用搭配</button>' : ''}${photo ? '<button data-adjust>关联档案</button>' : ''}</header>${parts.join('')}`;
      host.querySelectorAll('[data-link-key]').forEach(
        (el) =>
          (el.onclick = () => {
            const key = el.dataset.linkKey;
            open(key, rows[+el.dataset.person][key + 'Id']);
          }),
      );
      const recast = host.querySelector('[data-recast]');
      if (recast) recast.onclick = () => CS.series.fromBindings(rows, source.cast);
      if (photo)
        host.querySelector('[data-adjust]').onclick = () => {
          draft = rows.length ? structuredClone(rows) : [resolve({ slot: 'A' })];
          active = 0;
          field = 'character';
          editor();
        };
    }
    draw();
  }
  CS.imageLinks = { read, shot, recipeOf, metadata, resolve, labels, mount };
})();
