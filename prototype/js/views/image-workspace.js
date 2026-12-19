(function () {
  'use strict';
  const { state, esc, shell, imageTools: tools, imageSession: A, reference: ref, continuity } = CS;
  const im = state.image,
    settings = im.studio;
  const names = { char: '人像', costume: '穿搭', pose: '姿势', main: '场景', style: '风格' };
  let panel = '',
    query = '',
    facet = '';
  const idFor = (k) =>
    ({
      char: settings.charId,
      costume: settings.costumeIds[0],
      pose: settings.poseIds[0],
      main: settings.mainId,
      style: settings.styleId,
    })[k];
  function reset(next = '') {
    panel = next;
    query = facet = '';
  }
  function rows(k) {
    if (k === 'char')
      return im.characters
        .filter((c) => !c.transient)
        .map((c) => {
          const portrait = continuity.identityRefs(c)[0];
          return {
            id: c.id,
            name: c.name,
            img: portrait?.img || c.avatar,
            crop: portrait,
            search: CS.actor.summary(c),
          };
        });
    if (k === 'style')
      return im.styles.filter((s) => s.files?.[0]?.img).map((s) => ({ ...s, img: s.files[0].img, search: s.prompt }));
    if (k === 'main')
      return im.refs.portrait
        .filter((s) => !s.transient && s.thumb)
        .map((s) => ({ ...s, img: s.thumb, search: s.mood }));
    return ref.options(k).map((r) => {
      const current = ref.selectedFiles(k, [r])[0];
      const f = query ? CS.atlas.preferred(r, r.files, query) : current || CS.atlas.preferred(r, r.files);
      return {
        id: r.id,
        name: r.name,
        img: f.img,
        search: r.search,
        file: f,
        facets: r.facets.风格 || r.facets.动作,
      };
    });
  }
  function rail(root) {
    const host = root.querySelector('.ws-options');
    if (!panel || !host) return;
    const k = panel;
    let items = rows(k);
    const categories = [...new Set(items.flatMap((item) => item.facets || []))];
    host.innerHTML = `<div class="ws-option-head"><b>选择${names[k]}</b><button data-full-list>完整选材 ↗</button><button data-end>完成</button></div>
     <input class="input" type="search" value="${esc(query)}" placeholder="搜索${names[k]}" aria-label="搜索${names[k]}">
     <div class="ws-tags" ${categories.length ? '' : 'hidden'}></div><div class="ws-pool"></div>`;
    const pool = host.querySelector('.ws-pool'),
      tags = host.querySelector('.ws-tags');
    function draw() {
      tags.innerHTML = ['', ...categories]
        .map((x) => `<button data-ws-tag="${esc(x)}" aria-pressed="${facet === x}">${esc(x || '全部')}</button>`)
        .join('');
      const words = query.toLowerCase().trim().split(/\s+/);
      pool.innerHTML =
        items
          .map((x, i) => {
            if (facet && !x.facets?.includes(facet)) return '';
            if (!words.every((w) => [x.name, x.search].join(' ').toLowerCase().includes(w))) return '';
            const active =
              k === 'pose' || k === 'costume'
                ? (k === 'pose' ? settings.poseIds : settings.costumeIds).includes(x.id)
                : x.id === idFor(k);
            const label = [x.name, x.file?.angle, x.file?.channel].filter(Boolean).join(' · ');
            return `<button type="button" data-ws-option="${i}" aria-pressed="${active}" title="${esc(label)}"><img src="${esc(x.img)}" ${x.crop ? CS.portrait.style(x.crop) : ''} loading="lazy" alt=""><span>${esc(x.name)}</span>${active ? '<i>✓</i>' : ''}</button>`;
          })
          .join('') || '<small>没有匹配项</small>';
    }
    draw();
    host.querySelector('input').oninput = (e) => {
      query = e.target.value;
      if (k === 'pose' || k === 'costume') items = rows(k);
      draw();
      pool.scrollTop = 0;
    };
    tags.onclick = (e) => {
      const tag = e.target.closest('[data-ws-tag]');
      if (tag) {
        facet = tag.dataset.wsTag;
        draw();
        pool.scrollTop = 0;
      }
    };
    host.querySelector('[data-end]').onclick = () => {
      reset();
      CS.render();
    };
    host.querySelector('[data-full-list]').onclick = () =>
      k === 'style' ? A.actions.style() : tools.pickAdvanced(k);
    pool.onclick = (e) => {
      const button = e.target.closest('[data-ws-option]');
      if (!button || settings.locks[k]) return;
      const x = items[+button.dataset.wsOption];
      if (k === 'char') {
        reset();
        tools.change({ charId: x.id, identity: null, lockedPerson: null, locks: { ...settings.locks, char: true } });
      } else if (k === 'costume' || k === 'pose') {
        if (button.getAttribute('aria-pressed') === 'true' && !query) return;
        const previous = ref.selectedFiles(k, ref.options(k));
        ref.apply(k, settings.task === 'matrix' ? [...previous.filter((f) => f.asset !== x.id), x.file] : [x.file]);
      } else if (k === 'style') tools.change({ styleId: x.id, styleMix: x.grade?.mix ?? 45 });
      else tools.change({ mainId: x.id, mainRole: '场景' });
    };
  }
  function toggle(k) {
    if (settings.locks[k]) return k === 'char' ? A.actions.anchors() : shell.toast('先解锁' + names[k]);
    reset(panel === k ? '' : k);
    CS.render();
  }
  function verdict(item) {
    const current = A.frame(item);
    const status = current.review?.result || '待审';
    const approved = A.batch.items.filter((o) => A.frame(o).review?.result === '通过').length;
    return `<section class="ws-verdict"><header><b>本张审片</b><small>${approved} / ${A.batch.items.length} 通过</small></header>
    ${
      current.pending
        ? '<small>等待回传</small>'
        : `<div>${['通过', '局修', '重做', '待审'].map((v) => `<button data-verdict="${v}" aria-pressed="${status === v}">${v}</button>`).join('')}</div>
    <textarea class="textarea" id="wsNote" rows="2" aria-label="审片备注" placeholder="记录要保留或修正的细节">${esc(current.review?.note || '')}</textarea>`
    }
    <div class="ws-return"><label>回传本张<input type="file" hidden data-ws-return accept="image/jpeg,image/png,image/webp"></label>
    <button data-act="backfill">详细审片 ↗</button></div></section>`;
  }
  function mount(root, plans, index, empty) {
    if (settings.locks[panel]) reset();
    const target = root.querySelector('.ws-side');
    const current = empty ? null : A.current();
    target.dataset.panel = panel;
    target.dataset.empty = empty;
    target.innerHTML = `<div class="ws-options" ${panel ? '' : 'hidden'}></div><div class="ref-compiled">${ref.preview(plans, index)}</div>${current ? verdict(current) : ''}`;
    for (const el of root.querySelectorAll('[data-slot],[data-style-slot]')) {
      const active = (el.dataset.slot || 'style') === panel;
      el.setAttribute('aria-expanded', String(active));
      el.closest('.ref-slot')?.classList.toggle('ws-active', active);
    }
    if (panel) rail(root);
    if (!current) return;
    const version = A.frame(current);
    const note = target.querySelector('#wsNote');
    function update(result) {
      version.review = {
        issue: '局部瑕疵',
        ...version.review,
        note: note.value,
        result: result || version.review?.result || '待审',
      };
      A.persist();
    }
    if (note) note.oninput = () => update();
    for (const el of target.querySelectorAll('[data-verdict]'))
      el.onclick = () => {
        update(el.dataset.verdict);
        CS.render();
      };
    target.querySelector('[data-ws-return]').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        await CS.delivery.loadVersion(current, file);
      } catch {
        shell.toast('图片读取失败');
      }
    };
  }
  function emptyStage(recipe) {
    return `<section class="is-review ws-empty"><div class="is-bar"><b>参考预览</b><span class="is-space"></span><button class="is-tool" data-act="history">生成记录</button></div><div class="ws-empty-stage">${recipe.refs.length ? `<div class="ws-montage">${recipe.refs.map((v, i) => `<figure><img src="${esc(v.img)}" ${v.key === 'char' ? CS.portrait.style(v) : ''} alt=""><figcaption>图 ${i + 1}　${esc(v.name)}</figcaption></figure>`).join('')}</div>` : `<div class="ws-start">${CS.ICONS.image}<b>新画面</b><button class="btn btn-secondary" data-add-photo>＋ 添加参考图</button></div>`}</div></section>`;
  }
  CS.quickDesk = {
    mount,
    reset,
    toggle,
    emptyStage,
    get panel() {
      return panel;
    },
  };
})();
