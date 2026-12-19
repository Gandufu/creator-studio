(function () {
  'use strict';
  const { state, esc, imageTools: T, desks: D } = CS;
  const im = state.image;
  const photos = (post) => post.media.filter((m) => m.img);
  const album = (post) => post?.media?.filter((m) => m.img).length > 1;
  const style = (post) => CS.shelf.styleOf(post);
  const number = (n) => String(n).padStart(3, '0');
  function portrait(c) {
    const ref = CS.continuity.identityRefs(c)[0] || { img: c.avatar };
    return `<img ${CS.portrait.style(ref)} src="${esc(ref.img)}" alt="">`;
  }
  const card = (id) => im.characters.find((c) => c.id === id);
  const immutable = (post) => post.workId || post.source === 'AI 角色合成台';
  function bindings(post, photo) {
    if (!post.albumCharacter || photo.bindings?.some((r) => r.characterId)) return photo.bindings || [];
    const previous = photo.bindings?.[0] || CS.imageLinks.resolve({ slot: 'A' });
    const { id, name } = post.albumCharacter;
    return [{ ...previous, characterId: id, characterName: card(id)?.name || name, characterRef: id }];
  }
  function parts(post, kind) {
    const out = new Map();
    for (const m of photos(post))
      for (const row of m.bindings || []) {
        const id = row[kind + 'Id'];
        if (!id || out.has(id)) continue;
        const item = kind === 'character' ? card(id) : im.refs.costume.find((c) => c.id === id);
        out.set(id, item?.name || row[kind + 'Name'] || '已移除');
      }
    return out;
  }
  function people(post) {
    const cast = parts(post, 'character');
    if (!cast.size && post.albumCharacter) {
      const { id, name } = post.albumCharacter;
      cast.set(id, card(id)?.name || name);
    }
    return cast;
  }
  const key = (post) => JSON.stringify([[...people(post).keys()].sort(), style(post).trim()]);
  // Allocate once per cast and style. Display order and photo metadata never set the number.
  function assign(posts) {
    const groups = posts.filter(album);
    const high = new Map(),
      pending = [];
    for (const post of groups) {
      const scope = key(post);
      if (post.albumScope !== scope || !post.albumNumber) pending.push([post, scope]);
      else high.set(scope, Math.max(high.get(scope) || 0, post.albumNumber));
    }
    for (const [post, scope] of pending.reverse()) {
      post.albumScope = scope;
      post.albumNumber = (high.get(scope) || 0) + 1;
      high.set(scope, post.albumNumber);
    }
  }
  const label = (post) =>
    [[...people(post).values()].join(' × ') || post.title, style(post).trim() || '未分风格'].join(' · ');
  const title = (post) => (post.albumNumber ? label(post) + ' #' + number(post.albumNumber) : label(post));

  function seed() {
    const board = CS.wirePlan.create();
    if (!board.albumsSeeded) {
      const sample = (id, actor, title, galleryStyle, frames) => {
        const media = frames.map(([name, label, wear, pose]) => ({
          img: 'assets/atelier/' + name + (name.startsWith('wire-') ? '.png' : '.jpg'),
          label,
          bindings: [CS.imageLinks.resolve({ slot: 'A', identity: actor, wear, pose })],
        }));
        return {
          id,
          title,
          galleryStyle,
          source: '示例',
          category: '人像摄影',
          status: '草稿',
          rights: '待核对',
          tags: [],
          author: '',
          model: '未注明',
          cover: media[0].img,
          media,
        };
      };
      const snow = im.cases.find((x) => x.id === 'snow-post');
      const winter = sample('album-winter', 'snow', '雪落窗前', '雪景逆光', [
        ['snow-source2', '侧身望雪', 'snow-dress', 'snow-side'],
        ['snow-source1', '低头捧雪', 'snow-dress', 'snow-down'],
        ['snow-shot2', '临窗背影', 'snow-dress', 'snow-stand'],
        ['snow-ref0', '正面近景', 'snow-dress'],
        ['wire-red3', '绛红 · 垂眸', 'snow-red-robe', 'snow-down'],
        ['wire-red4', '绛红 · 侧坐', 'snow-red-robe', 'snow-side'],
        ['wire-red5', '绛红 · 回身', 'snow-red-robe', 'snow-stand'],
      ]);
      winter.sourceUrl = snow?.sourceUrl;
      const ridge = sample(
        'album-ridge',
        'char-linwan',
        '日出山脊',
        '山野纪实',
        [
          ['shot1', '攀登'],
          ['take0', '回眸'],
          ['take1', '山脊全身'],
          ['take2', '仰望'],
          ['hero', '逆光半身'],
          ['shot4', '侧脸特写'],
          ['shot0', '云海远景'],
        ].map((row) => [...row, 'ref-c1']),
      );
      const mist = sample(
        'album-mist',
        'char-linwan',
        '云海薄雾',
        '山野纪实',
        ['回眸', '山脊全身', '仰望'].flatMap((v, i) => [
          ['alt' + i, v, 'ref-c1'],
          ['alt' + (i + 3), v, 'ref-ivory'],
        ]),
      );
      (board.gallery ??= []).push(winter, ridge, mist);
      assign([winter, mist, ridge]);
      const book = im.cases.find((x) => x.id === 'x-book');
      if (card('cast-book')?.sourceUrl && card('cast-book').sourceUrl === book?.sourceUrl)
        for (const m of book.media)
          if (/^assets\/series\/book[01]\.jpg$/.test(m.img))
            m.bindings ??= [CS.imageLinks.resolve({ slot: 'A', identity: 'cast-book' })];
      board.albumsSeeded = true;
    }
    // Retire the old demo's automatic full-photo costume link without touching manual tags.
    const book = im.cases.find((p) => p.id === 'x-book');
    for (const m of book?.media || [])
      for (const row of m.bindings || []) {
        if (row.characterId === 'cast-book' && row.costumeId === 'look-book' && row.costumeRef === 'look-book') {
          row.costumeRef = row.costumeId = row.costumeName = null;
        }
      }
    assign(CS.shelf.posts());
  }

  // An explicit group assignment updates only the person, never a costume or a pose.
  function castField(post) {
    const cast = post ? people(post) : new Map();
    if (
      post &&
      ((immutable(post) && (parts(post, 'character').size || Object.keys(post.seriesPlan?.cast || {}).length > 1)) ||
        cast.size > 1 ||
        post.media.some((m) => m.bindings?.length > 1))
    )
      return cast.size ? `<div class="ab-read">角色　${esc([...cast.values()].join(' × '))}</div>` : '';
    const selected =
      post?.albumCharacter?.id ||
      (post?.media.every((m) => m.bindings?.[0]?.characterId) ? cast.keys().next().value : undefined);
    return `<div class="ab-field"><span>整组角色</span><div class="ab-choices">
 ${im.characters
   .filter((c) => !c.transient)
   .map(
     (c) =>
       `<button type="button" data-ab-person="${esc(c.id)}" aria-pressed="${selected === c.id}">${portrait(c)}${esc(c.name)}</button>`,
   )
   .join('')}
 <button type="button" data-ab-person="" aria-pressed="${!cast.size}">未关联</button></div></div>`;
  }
  function bindField(body) {
    const options = body.querySelectorAll('[data-ab-person]');
    let picked;
    for (const b of options)
      b.onclick = () => {
        picked = b.dataset.abPerson;
        for (const v of options) v.setAttribute('aria-pressed', v === b);
      };
    return (post) => {
      if (picked === undefined) return;
      if (immutable(post)) {
        post.albumCharacter = picked ? { id: picked, name: card(picked).name } : null;
        return;
      }
      for (const m of photos(post)) {
        const row = m.bindings?.[0] || CS.imageLinks.resolve({ slot: 'A' });
        Object.assign(row, {
          characterId: picked || null,
          characterName: card(picked)?.name || null,
          characterRef: picked || null,
        });
        m.bindings = picked || row.costumeId || row.poseId ? [row] : [];
      }
    };
  }
  function montage(imgs) {
    const images = imgs.slice(0, 8);
    const split = images.length > 3 ? Math.ceil(images.length / 2) : images.length;
    const rows = [images.slice(0, split), images.slice(split)].filter((r) => r.length);
    return `<div class="ab-mosaic ab-count-${images.length}">${rows.map((set) => `<div>${set.map((src) => `<img loading="lazy" src="${esc(src)}" alt="" draggable="false">`).join('')}</div>`).join('')}<span>${imgs.length} 张</span></div>`;
  }
  function cover(row, i) {
    const post = row.post,
      wardrobe = parts(post, 'costume');
    const note = people(post).size ? post.title : '未关联角色';
    const looks =
      wardrobe.size && photos(post).every((m) => m.bindings?.length && m.bindings.every((r) => r.costumeId))
        ? wardrobe.size > 1
          ? wardrobe.size + ' 套服装'
          : '同款服装'
        : '';
    return `<button class="ab-cover" data-album="${i}" aria-label="${esc(title(post))} · ${row.imgs.length} 张">
 ${montage(row.imgs)}
 <span class="ab-name"><b>${esc(label(post))}</b><strong>#${number(post.albumNumber)}</strong></span>
 <span class="ab-sub"><span>${esc([note, looks].filter(Boolean).join(' · '))}</span><small>${esc([post.source, post.version].filter(Boolean).join(' · '))}</small></span>
 </button>`;
  }

  function roleFilters(host, rows, selected, select) {
    const counts = new Map();
    for (const { post } of rows) {
      const cast = people(post);
      for (const [id, name] of cast.size ? cast : [['none', '未关联']]) {
        const entry = counts.get(id) || { name, count: 0 };
        entry.count++;
        counts.set(id, entry);
      }
    }
    const choices = [
      ['', { name: '全部角色', count: rows.length }],
      ...[...counts].sort(([a], [b]) => Number(a === 'none') - Number(b === 'none')),
    ];
    if (selected && !counts.has(selected))
      choices.push([
        selected,
        { name: card(selected)?.name || (selected === 'none' ? '未关联' : '已移除'), count: 0 },
      ]);
    host.innerHTML = choices
      .map(
        ([id, { name, count }]) =>
          `<button data-ab-role="${esc(id)}" aria-pressed="${id === selected}">${card(id) ? portrait(card(id)) : ''}${esc(name)}<span>${count}</span></button>`,
      )
      .join('');
    for (const el of host.querySelectorAll('[data-ab-role]')) el.onclick = () => select(el.dataset.abRole);
  }
  const roleMatches = (p, id) => !id || (id === 'none' ? !people(p).size : people(p).has(id));

  function resetView(albums) {
    Object.assign(CS.hub.viewState('gallery'), {
      albums,
      albumId: '',
      role: '',
      kind: 'all',
      origin: '',
      query: '',
      subject: '',
      lookName: '',
      grouped: false,
      page: 0,
      offset: 0,
    });
  }
  function inside(host, post, { back, edit, inspect }) {
    const media = photos(post),
      q = (s) => host.querySelector(s);
    const paging = CS.hub.viewState('album:' + post.id, { size: 24, wear: '' });
    const outfits = parts(post, 'costume');
    const untagged = (m) => !m.bindings?.some((r) => r.costumeId);
    if (outfits.size && media.some(untagged)) outfits.set('none', '未标注');
    if (outfits.size < 2 || !outfits.has(paging.wear)) paging.wear = '';
    const link = /^https:\/\/(?:www\.)?(x\.com|twitter\.com)\//i.test(post.sourceUrl || '')
      ? `<a target="_blank" rel="noreferrer" href="${esc(post.sourceUrl)}">原帖 ↗</a>`
      : '';
    const cast = people(post);
    host.className = 'shelf sf-page page-wide ab-detail';
    host.innerHTML = `<header class="sf-top"><div class="ab-title"><button data-ab-back aria-label="返回成品组图库">‹ 成品组图库</button><h2>${esc(label(post))} <strong>#${number(post.albumNumber)}</strong></h2>
 </div><div class="sf-actions">
 <button class="btn btn-secondary" data-ab-edit>整理组图</button>
 <button class="btn btn-secondary" data-ab-save>下载原图</button>
 <button class="btn btn-secondary" data-ab-pick>选图</button>
 <button class="btn btn-primary" data-ab-use>整组复用</button>
 </div></header>
 <div class="ab-line"><div class="ab-about">${[...cast].map(([id, name]) => (card(id) ? `<button data-ab-card="${esc(id)}" title="打开角色卡">${portrait(card(id))}${esc(name)}</button>` : '')).join('')}
 <span>${esc([cast.size ? post.title : '', post.source, post.version].filter(Boolean).join(' · '))}</span>${link}</div>
 <div class="ab-select"><div class="ab-looks sf-filters"></div><button data-ab-scale></button></div></div>
 <div class="ab-photos"></div><div class="sf-foot"><div class="sf-pages"></div></div>`;
    q('[data-ab-back]').onclick = back;
    q('[data-ab-edit]').onclick = edit;
    q('[data-ab-use]').onclick = () => CS.series.fromCase(post);
    q('[data-ab-pick]').onclick = () => CS.pick.open({ post });
    q('[data-ab-save]').onclick = () =>
      T.downloadOptions(
        media.map((m, i) => ({
          src: m.img,
          title: title(post) + '-' + D.pad(i),
          album: { id: post.id, number: post.albumNumber, style: style(post), title: post.title },
          workId: post.workId,
          revision: post.version,
          bindings: bindings(post, m),
        })),
      );
    for (const b of host.querySelectorAll('[data-ab-card]'))
      b.onclick = () => CS.characters.show(card(b.dataset.abCard));
    function draw() {
      const matches = (m, id) => !id || (id === 'none' ? untagged(m) : m.bindings?.some((r) => r.costumeId === id));
      q('.ab-looks').innerHTML =
        outfits.size > 1
          ? [['', '全部'], ...outfits]
              .map(
                ([id, name]) =>
                  `<button aria-pressed="${id === paging.wear}" data-ab-wear="${esc(id)}">${esc(name)}　${media.filter((m) => matches(m, id)).length} 张</button>`,
              )
              .join('')
          : `<small>${esc(outfits.values().next().value || '')}　${media.length} 张</small>`;
      for (const b of host.querySelectorAll('[data-ab-wear]'))
        b.onclick = () => {
          paging.wear = b.dataset.abWear;
          paging.page = 0;
          draw();
        };
      const filtered = media.map((m, i) => ({ m, i })).filter(({ m }) => matches(m, paging.wear));
      const subset = CS.hub.paginate(q('.sf-pages'), filtered, paging, draw);
      q('.sf-foot').hidden = filtered.length <= 12 && paging.size >= filtered.length;
      const grid = q('.ab-photos');
      const scale = q('[data-ab-scale]');
      const compact = subset.length > 4 && subset.length <= 8 && q('.sf-foot').hidden;
      grid.classList.toggle('ab-short', subset.length <= 3);
      grid.style.setProperty('--ab-columns', Math.min(4, subset.length));
      scale.hidden = !compact;
      scale.textContent = paging.large ? '适屏' : '大图';
      scale.onclick = () => {
        paging.large = !paging.large;
        draw();
      };
      grid.classList.toggle('ab-fit', compact && !paging.large);
      grid.innerHTML = subset
        .map(({ m, i }) => {
          const wear = [...new Set((m.bindings || []).map((r) => outfits.get(r.costumeId)).filter(Boolean))].join(
            ' / ',
          );
          return `<button class="ab-photo" data-ab-photo="${i}">
 <span class="ab-image"><img src="${esc(m.img)}" loading="lazy" alt="${esc(m.label || post.title)}"><span>${D.pad(i)}</span></span>
 <span class="ab-photo-note"><b>${esc(m.label || post.title)}</b>${outfits.size > 1 ? `<small>${esc(wear || '未标注')}</small>` : ''}</span></button>`;
        })
        .join('');
      grid.scrollTop = 0;
      for (const b of grid.querySelectorAll('[data-ab-photo]')) b.onclick = () => inspect(+b.dataset.abPhoto);
    }
    draw();
  }
  CS.albums = {
    bindings,
    resetView,
    seed,
    assign,
    album,
    roleFilters,
    roleMatches,
    title,
    cover,
    inside,
    castField,
    bindField,
    montage,
  };
})();
