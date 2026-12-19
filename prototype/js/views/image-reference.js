(function () {
  'use strict';
  const { esc, state } = CS;
  const s = state.image.studio;
  const targets = { char: '角色卡', costume: '穿搭', pose: '姿势', main: '场景', style: '风格', baseline: '试拍' };
  const directions = {
    构图: '只取景别、画面留白、主体位置和前后景比例。',
    光影: '只取主光方向、轮廓光、明暗比与阴影软硬，按新主体的位置重建投影。',
    空间: '只取镜头视点、透视消失点、前中后景的遮挡与景深关系。',
    质感: '只取材质的透光性、纹理尺度与高光形态。',
    色彩: '只取主辅色比例、色温与饱和度关系。',
    笔触: '只取笔触方向、疏密、边缘处理与画面颗粒。',
  };
  function additions(input) {
    return (input.supplements || []).map((x) => ({
      ...x,
      key: 'style',
      name: x.purpose,
      rule: directions[x.purpose] + '忽略图中的人物、穿搭和动作。',
    }));
  }
  function purpose(ref) {
    return [
      ...new Set(
        (ref.parts || [ref]).map((v) =>
          v.key === 'char' ? (v.portraitRole === 'auxiliary' ? '辅助肖像' : '主肖像') : v.purpose || targets[v.key],
        ),
      ),
    ].join(' / ');
  }
  function compose(r) {
    const { refs, input: d } = r;
    const lines = refs.map(
      (v, i) =>
        `图 ${i + 1} · ${purpose(v)}${v.name && v.name !== purpose(v) ? '（' + v.name + '）' : ''}　${v.rule}`,
    );
    const person = !!d.charId || !!d.actors?.length || r.type === '人物';
    const goal = person ? '人物图像' : r.type === '单品' ? '单品图像' : '图像';
    const heading = refs.length ? `根据以下 ${refs.length} 张参考图，生成一张完整的${goal}。` : '';
    const natural = person ? '保持面部与颈部、手部等露肤区域的肤色和光照一致，关节、手指及衣料受力自然。' : '';
    return [heading, ...lines, r.directive || d.prompt, natural].filter(Boolean).join('\n');
  }
  const kind = (k) => (k === 'pose' ? 'pose' : 'wear');
  function options(key) {
    const bank = CS.wirePlan.catalog(CS.wirePlan.create());
    return CS.atlas.records(kind(key), bank).filter((r) => r.archived);
  }
  function selectedFiles(k, rows) {
    const ids = k === 'pose' ? s.poseIds : s.costumeIds;
    return ids.flatMap((id) => {
      const row = rows.find((r) => r.id === id);
      if (!row) return [];
      const chosen = s.refViews?.[k]?.[id];
      if (chosen?.length) {
        const result = chosen.map((v) => row.files.find((f) => f.id === v)).filter(Boolean);
        if (result.length) return result;
      }
      return [
        k === 'pose'
          ? row.files.find((f) => f.channel === s.poseVariant && f.view === s.poseView) || row.files[0]
          : row.files[s.costumeView?.id === id ? s.costumeView.index : 0] || row.files[0],
      ];
    });
  }
  function apply(k, files) {
    const ids = [...new Set(files.map((v) => v.asset))],
      views = { ...s.refViews, [k]: {} };
    for (const f of files) (views[k][f.asset] ??= []).push(f.id);
    const f = files[0],
      patch = { refViews: views, refOrder: {} };
    if (k === 'pose')
      Object.assign(patch, { poseIds: ids, poseView: f?.view || '', poseVariant: f?.channel || f?.variant || '' });
    else
      Object.assign(patch, {
        costumeIds: ids,
        costumeView: f
          ? {
              id: f.asset,
              index: options(k)
                .find((r) => r.id === f.asset)
                .files.findIndex((x) => x.id === f.id),
            }
          : null,
      });
    CS.imageTools.change(patch);
  }
  function choose(k, similar = false) {
    const initial = selectedFiles(k, options(k));
    const matrix = s.task === 'matrix';
    CS.atlas.choose(kind(k), {
      initial,
      archivedOnly: true,
      multi: matrix || k === 'costume',
      wire: matrix,
      title: k === 'pose' ? '选择白模' : '选择穿搭',
      mode: similar ? '同类替换' : '全部',
      hint: s.prompt,
      onApply: (files) => apply(k, files),
    });
  }
  function extra() {
    return `<div class="ref-extra">${(s.supplements || [])
      .map(
        (v, i) =>
          `<div><img src="${esc(v.img)}" alt=""><select data-purpose="${i}" aria-label="附加参考用途">${Object.keys(
            directions,
          )
            .map((x) => `<option ${v.purpose === x ? 'selected' : ''}>${x}</option>`)
            .join('')}</select><button data-drop-ref="${i}" title="移除参考">×</button></div>`,
      )
      .join('')}<button data-add-ref>＋ 附加参考</button></div>`;
  }
  function bind(root) {
    const set = (supplements) => CS.imageTools.change({ supplements, refOrder: {} });
    const current = s.supplements || [];
    function add(img) {
      if (current.some((x) => x.img === img)) return CS.shell.toast('已添加这张图');
      const purpose = Object.keys(directions).find((k) => !current.some((x) => x.purpose === k)) || '构图';
      set([...current, { img, id: CS.imageTools.id(), purpose }]);
    }
    root.querySelector('[data-add-ref]').onclick = () => CS.pick.photo('添加场景参考', add, '添加参考');
    for (const el of root.querySelectorAll('[data-purpose]'))
      el.onchange = () => set(current.map((x, i) => (i === +el.dataset.purpose ? { ...x, purpose: el.value } : x)));
    for (const el of root.querySelectorAll('[data-drop-ref]'))
      el.onclick = () => set(current.filter((x, i) => i !== +el.dataset.dropRef));
    const area = root.querySelector('.ref-extra');
    area.ondragover = (e) => e.preventDefault();
    area.ondrop = async (e) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file)
        try {
          const img = await CS.imageTools.readPhoto(file);
          if (root.isConnected) add(img);
        } catch {
          CS.shell.toast('图片读取失败');
        }
    };
  }
  function preview(plans, idx) {
    const r = plans[idx] || plans[0];
    if (!r) return '';
    return `<div class="ref-body">
 <header><b>参考图组合</b><small>${r.refs.length} 张</small><span class="is-space"></span>${plans.length > 1 ? `<select id="refFrame" class="select" aria-label="预览画面">${plans.map((x, n) => `<option value="${n}" ${n === idx ? 'selected' : ''}>${String(n + 1).padStart(2, '0')}　${esc(x.name)}</option>`).join('')}</select>` : ''}</header>
 <div class="ref-film">${r.refs.map((v, i) => `<figure><img ${v.key === 'char' ? CS.portrait.style(v) : ''} src="${esc(v.img)}" alt="${esc(v.name)}"><figcaption>图 ${i + 1} · ${esc(purpose(v))}</figcaption></figure>`).join('') || '<span>未指定参考图</span>'}</div>
 <header><b>提示词</b><span class="is-space"></span><button class="btn btn-secondary" data-copy-recipe>复制本张</button></header>
 <div class="ref-text">${esc(r.text)}</div></div>`;
  }
  CS.reference = { compose, additions, choose, apply, extra, bind, preview, options, selectedFiles };
})();
