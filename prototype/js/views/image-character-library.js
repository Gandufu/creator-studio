(function () {
  'use strict';
  const { state, shell, esc, continuity } = CS,
    im = state.image;
  const { profile, summary, angle, fields, swatch } = CS.actor;
  const unique = (a) => [...new Set(a)];
  const words = (s) =>
    s
      .trim()
      .split(/[，,、\s]+/)
      .filter(Boolean);
  const defaults = () => ({ query: '', filter: '全部', facets: {}, min: '', max: '', page: 0, size: 12 });
  const badge = (key, v, active, extra = '') =>
    `<button type="button" data-rc-key="${key}" data-value="${esc(v)}" aria-pressed="${active}">${key === 'skin' ? swatch(v) : ''}${esc(v)}${extra}</button>`;
  function describe(c) {
    const p = profile(c),
      refs = continuity.identityRefs(c);
    const angles = unique(refs.map((r) => angle(c, r)).filter(Boolean));
    const facets = {
      groups: p.groups.length ? p.groups : ['未分组'],
      angles: angles.length ? angles : ['未标角度'],
      tags: p.tags,
    };
    for (const k of Object.keys(fields)) facets[k] = [p[k]].filter(Boolean);
    const search = [
      c.name,
      CS.creator?.code('person', c.id),
      ...c.fixedTraits,
      ...Object.values(facets).flat(),
      ...angles.map((a) => a.replace('脸', '面')),
      ...(c.looks || []).flatMap((x) => [x.name, x.hair, x.color, x.makeup, x.accessory, x.wearName]),
    ]
      .join(' ')
      .toLowerCase();
    const count = Object.keys(c.slices || {}).length;
    return { c, p, refs, facets, search, count, status: count === 32 ? '已补齐' : '待补齐' };
  }
  function addGroup(saved) {
    const selected = new Set();
    shell.openDialog({
      title: '新建分组',
      wide: true,
      body: `<div class="ac-editor"><input class="input" id="acGroupTitle" maxlength="40" placeholder="分组名称"><div class="ac-members">${im.characters.map((c, i) => `<button data-member="${i}" aria-pressed="false"><img src="${esc(continuity.identityRefs(c)[0].img)}" alt=""><span>${esc(c.name)}</span></button>`).join('')}</div></div>`,
      foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button id="acGroupSave" class="btn btn-primary" disabled>创建分组</button>',
      onMount(b, f) {
        const name = b.querySelector('#acGroupTitle'),
          submit = f.querySelector('#acGroupSave');
        const paint = () => {
          submit.disabled = !name.value.trim() || !selected.size;
        };
        name.oninput = paint;
        b.querySelectorAll('[data-member]').forEach(
          (el) =>
            (el.onclick = () => {
              const c = im.characters[+el.dataset.member];
              if (selected.has(c)) selected.delete(c);
              else selected.add(c);
              el.setAttribute('aria-pressed', selected.has(c));
              paint();
            }),
        );
        submit.onclick = () => {
          const label = name.value.trim();
          if (['未分组', '全部'].includes(label) || im.characters.some((c) => profile(c).groups.includes(label)))
            return shell.toast('分组已存在');
          for (const c of selected) {
            const p = profile(c);
            p.groups.push(label);
            c.profile = p;
          }
          shell.closeDialog();
          CS.imageTools.persist();
          saved(label);
        };
      },
    });
  }
  function mount(host, opt = {}) {
    const picking = !!opt.onSelect;
    const view = picking ? defaults() : CS.hub.viewState('characters', defaults());
    view.facets ??= {};
    host.classList.add('at-browser', 'rc-browser');
    host.innerHTML = `<div class="at-toolbar"><input class="input" type="search" value="${esc(view.query)}" placeholder="搜索编号、姓名或特征" aria-label="搜索角色">
      <div class="at-seg">${['全部', '待补齐', '已补齐'].map((s) => `<button data-rc-filter="${s}">${s === '全部' ? '全部' : s}</button>`).join('')}</div>
      <span class="at-count"></span></div>
      <div class="at-body"><aside class="at-facets"></aside><div class="at-right">
      <div class="rc-grid"></div><div class="rc-pager"></div></div></div>`;
    const q = (s) => host.querySelector(s),
      grid = q('.rc-grid'),
      side = q('aside'),
      input = q('input');
    const labels = {
      groups: '我的分组',
      nature: '角色性质',
      gender: '性别设定',
      age: '年龄设定',
      face: '脸型',
      build: '体型',
      height: '身高 · cm',
      skin: '肤色',
      eyes: '眼型',
      brows: '眉型',
      nose: '鼻型',
      lips: '唇型',
      pupils: '瞳色',
      marks: '辨识特征',
      tags: '特征标签',
      angles: '身份参考',
    };
    delete view.facets.origin;
    function reset() {
      Object.assign(view, defaults(), { size: view.size });
      input.value = '';
      draw();
    }
    function draw() {
      const data = im.characters.map(describe),
        terms = words(view.query.toLowerCase());
      const base = data.filter(
        ({ p, status, search }) =>
          (view.filter === '全部' || status === view.filter) &&
          (!view.min || (p.height && +p.height >= +view.min)) &&
          (!view.max || (p.height && +p.height <= +view.max)) &&
          terms.every((t) => search.includes(t)),
      );
      const matches = (row, omit) =>
        Object.entries(view.facets).every(
          ([key, vs]) =>
            key === omit ||
            !vs.length ||
            (key === 'angles'
              ? vs.every((s) => row.facets[key].includes(s))
              : vs.some((s) => row.facets[key].includes(s))),
        );
      const rows = base.filter((x) => matches(x));
      q('.at-count').textContent = rows.length + ' / ' + data.length + ' 位角色';
      host
        .querySelectorAll('[data-rc-filter]')
        .forEach((b) => b.setAttribute('aria-pressed', view.filter === b.dataset.rcFilter));
      side.innerHTML =
        `<div class="at-facet-title"><b>筛选</b><button data-reset>清空筛选</button></div>` +
        Object.entries(labels)
          .map(([key, title]) => {
            if (key === 'height')
              return `<section><h4>身高 · cm</h4><div class="ac-range"><input class="input" aria-label="最低身高" type="number" min="0" data-height="min" placeholder="最低" value="${esc(view.min || '')}">–<input class="input" aria-label="最高身高" type="number" data-height="max" min="0" placeholder="最高" value="${esc(view.max || '')}"></div></section>`;
            const active = view.facets[key] || [];
            const presets = key === 'nature' || key === 'gender' || key === 'age' ? CS.actor.vocab[key] : [];
            const values = unique([...presets, ...data.flatMap((x) => x.facets[key]), ...active]);
            const order = key === 'angles' ? CS.actor.angles : null;
            if (order) values.sort((a, b) => order.indexOf(a) - order.indexOf(b));
            if (!values.length && key !== 'groups') return '';
            const pool = base.filter((x) => matches(x, key));
            const chips = values
              .map((v) => {
                const count = pool.filter((x) => x.facets[key].includes(v)).length;
                return badge(key, v, active.includes(v), key === 'groups' ? `<small>${count}</small>` : '').replace(
                  '<button ',
                  !count && !active.includes(v) && presets.length ? '<button disabled ' : '<button ',
                );
              })
              .join('');
            return `<section><h4>${title}${key === 'angles' ? '<small>同时具备</small>' : ''}${key === 'groups' && !picking ? '<button data-new-group>＋ 新建</button>' : ''}</h4><div>${chips}</div></section>`;
          })
          .join('');
      side.querySelectorAll('[data-height]').forEach(
        (el) =>
          (el.oninput = () => {
            const y = side.scrollTop,
              k = el.dataset.height;
            view[k] = el.value;
            view.page = 0;
            draw();
            side.querySelector(`[data-height="${k}"]`).focus({ preventScroll: true });
            side.scrollTop = y;
          }),
      );
      const page = CS.hub.paginate(q('.rc-pager'), rows, view, draw);
      grid.innerHTML =
        page
          .map(({ c, refs, p, origin, facets, count }, i) => {
            const active = opt.current === c.id,
              reason = opt.blocked?.(c);
            const cover = picking ? refs[0].img : c.cover || refs[0].img;
            const tags =
              [p.nature, p.gender, p.age, p.face, p.build, p.height ? p.height + ' cm' : '']
                .filter(Boolean)
                .join(' · ') || '未添加特征';
            const angles = facets.angles.join(' + ');

            return `<article class="rc-item" data-active="${active}">
        <button class="rc-main" data-rc-open="${i}" ${reason ? 'disabled' : ''}>
        <span class="rc-photo"><img loading="lazy" ${cover === refs[0].img ? CS.portrait.style(refs[0]) : ''} src="${esc(cover)}" alt="${esc(c.name)}"><span>${esc(facets.groups[0])}${p.groups.length > 1 ? ' +' + (p.groups.length - 1) : ''}</span>
        ${refs.length > 1 ? `<img class="rc-extra" ${CS.portrait.style(refs[1])} src="${esc(refs[1].img)}" alt="辅助图">` : ''}</span>
        <div class="rc-name"><strong><i class="cr-code">${CS.creator.code('person', c.id)}</i> ${esc(c.name)}</strong><small class="rc-progress">${count} / 32 格</small></div></button>
        <div class="rc-tags" title="${esc(tags)}">${esc(tags)}</div>
        <div class="rc-meta"><span>${angles}</span><span>${refs.length} 张肖像</span></div>
        <div class="rc-bottom">${picking ? `<span>${refs.length} 张身份参考</span><button data-rc-use="${i}" ${reason ? 'disabled' : ''}>${esc(reason || (active ? '当前角色' : '选用'))}</button>` : `<button data-open-board="${i}">打开 32 格</button><button data-rc-series="${i}">${CS.series.returnTitle ? '加入组图' : '用于生成'} ›</button>`}</div></article>`;
          })
          .join('') ||
        '<div class="hub-empty">没有符合条件的角色 <button class="btn btn-secondary" data-reset>清空筛选</button></div>';
      grid.scrollTop = 0;
      grid.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.reset != null) return reset();
        const card = page[+(d.rcOpen ?? d.openBoard ?? d.rcSeries ?? d.rcUse)]?.c;
        if (!card) return;
        if (picking) return opt.onSelect(card);
        if (d.rcSeries != null)
          return CS.series.returnTitle ? CS.series.bring('char', card.id) : CS.useCharacter(card);
        CS.characters.show(card);
      };
    }
    side.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      const { rcKey: key, value, reset: clear } = button.dataset;
      if (clear != null) return reset();
      if (button.dataset.newGroup != null)
        return addGroup((label) => {
          Object.assign(view, defaults(), { size: view.size, facets: { groups: [label] } });
          input.value = '';
          draw();
        });
      const active = view.facets[key] || [];
      view.facets[key] = active.includes(value) ? active.filter((v) => v !== value) : [...active, value];
      view.page = 0;
      draw();
    };
    input.oninput = () => {
      view.query = input.value;
      view.page = 0;
      draw();
    };
    host.querySelectorAll('[data-rc-filter]').forEach(
      (b) =>
        (b.onclick = () => {
          view.filter = b.dataset.rcFilter;
          view.page = 0;
          draw();
        }),
    );
    draw();
  }
  function choose(opt) {
    shell.openDialog({
      title: opt.title || '选择角色卡',
      wide: true,
      body: '<div class="at-dialog"></div>',
      foot:
        '<button data-close-dialog class="btn btn-secondary">取消</button>' +
        (opt.clear ? '<button class="btn btn-secondary" id="clearBind">清空</button>' : '') +
        (opt.other ? `<button id="rcOther" class="btn btn-secondary">${opt.other}</button>` : ''),
      onMount(body, foot) {
        mount(body.firstChild, {
          ...opt,
          onSelect(c) {
            shell.closeDialog();
            opt.onSelect(c);
          },
        });
        if (opt.clear)
          foot.querySelector('#clearBind').onclick = () => {
            shell.closeDialog();
            opt.clear();
          };
        if (opt.other)
          foot.querySelector('#rcOther').onclick = () => {
            shell.closeDialog();
            opt.onOther();
          };
      },
    });
  }
  CS.castLibrary = { profile, mount, summary, choose, defaults };
})();
