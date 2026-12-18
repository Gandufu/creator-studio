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
  const thumb = (v) => v?.avatar || v?.thumb;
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
    if (!recipe?.input) return [];
    if (recipe.bindings) return recipe.bindings;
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
  function shot(o) {
    return o ? read(CS.imageSession.frame(o)?.recipe || o.recipe) : [];
  }
  const labels = (rows) =>
    (rows || []).flatMap((r) => fields.flatMap(([k]) => [r[k + 'Id'], r[k + 'Name']]).filter(Boolean));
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
  function mount(root, rows, photo, onSave) {
    const host = root.querySelector('.img-parts');
    if (!host) return;
    let draft,
      active = 0,
      field = 'character';
    function editor() {
      const row = draft[active];
      const items =
        field === 'pose' ? CS.poses.list().filter((p) => !p.preset) : catalog(field).filter((v) => !v.transient);
      host.innerHTML = `<header><b>关联档案</b><button data-cancel>取消</button><button data-save>保存</button></header>
 <div class="pm-chips">${draft.map((r, i) => `<button data-actor="${i}" aria-pressed="${active === i}">角色 ${r.slot}</button>`).join('')}${draft.length < 4 ? '<button data-add>＋ 人物</button>' : ''}</div>
 <div class="pm-chips">${fields.map(([k, t]) => `<button data-part="${k}" aria-pressed="${field === k}">${t}${row[k + 'Id'] ? ' ✓' : ''}</button>`).join('')}<button data-unset>清空</button></div>
 <input class="input" type="search" placeholder="搜索名称或 ID"><div class="part-wall"></div>`;
      const q = (s) => host.querySelector(s);
      function list() {
        const query = q('input').value.trim().toLowerCase();
        q('.part-wall').innerHTML =
          items
            .map((x, i) =>
              (x.name + ' ' + x.id).toLowerCase().includes(query)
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
      host.innerHTML =
        `<header><b>图片组成</b>${rows.length && rows.every((r) => r.characterId) ? '<button data-recast>沿用搭配</button>' : ''}${photo ? '<button data-adjust>关联档案</button>' : ''}</header>` +
        rows
          .map(
            (
              row,
            ) => `<div class="part-group">${rows.length > 1 ? `<small>角色 ${esc(row.slot)}　${esc(row.position || '')}</small>` : ''}
 ${fields
   .map(([key, label]) => {
     const id = row[key + 'Id'],
       asset = lookup(key, id);
     if (!id)
       return row[key + 'Ref'] ? `<div class="part-row"><small>${label}</small><small>仅参考图</small></div>` : '';
     const name = row[key + 'Name'] || asset?.name || id;
     return `<div class="part-row"><small>${label}</small><button data-link-key="${key}" data-link-id="${esc(id)}" title="${esc(name)}" ${asset ? '' : 'disabled'}>${esc(name)}${asset ? '' : ' · 已移除'}</button><button data-copy-part="${esc(id)}" title="复制 ID · ${esc(id)}">${esc(id)}</button></div>`;
   })
   .join('')}</div>`,
          )
          .join('');
      host
        .querySelectorAll('[data-link-key]')
        .forEach((el) => (el.onclick = () => open(el.dataset.linkKey, el.dataset.linkId)));
      host
        .querySelectorAll('[data-copy-part]')
        .forEach((el) => (el.onclick = () => CS.imageTools.copyText(el.dataset.copyPart)));
      const recast = host.querySelector('[data-recast]');
      if (recast) recast.onclick = () => CS.series.fromBindings(rows);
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
  CS.imageLinks = { read, shot, resolve, labels, mount };
})();
