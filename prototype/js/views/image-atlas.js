(function () {
  'use strict';
  const { state, esc, shell, imageEngine: E, wirePlan: W } = CS,
    im = state.image;
  const kinds = { wear: '服装', pose: '白模' };
  const channels = ['白模', '骨架', '深度'];
  const cameras = [
    ['正面', 0, 0],
    ['斜侧', -45, 0],
    ['侧面', 90, 0],
    ['背面', 180, 0],
    ['俯视', -22, 34],
    ['仰视', 22, -30],
  ];
  const seated = { lk: [-9, 102, 42], la: [-14, 144, 49], rk: [14, 100, 43], ra: [19, 142, 35] };
  // Hand-posed studies for the original posts. Coordinates use the editor's joint space.
  const studies = [
    [
      'robe',
      1,
      '侧身撑伞',
      '站姿',
      '纸伞 撑伞 持伞 侧身 听风',
      {
        le: [-25, 70, 18],
        lw: [-12, 49, 36],
        re: [24, 70, 17],
        rw: [3, 77, 33],
        lk: [-9, 138, 8],
        ra: [18, 180, -17],
      },
      1,
    ],
    [
      'book',
      0,
      '溪畔读卷',
      '坐姿',
      '书卷 读书 读卷 侧坐 低头',
      { ...seated, head: [0, 22, 13], le: [-22, 72, 14], lw: [-13, 63, 40], re: [22, 72, 15], rw: [13, 62, 40] },
      1,
    ],
    [
      'book',
      1,
      '竹下执扇',
      '站姿',
      '团扇 持扇 执扇 微侧',
      { le: [-32, 72, 10], lw: [-12, 81, 24], re: [33, 68, 16], rw: [31, 43, 27], la: [-22, 180, 12] },
      0,
    ],
    [
      'robe',
      0,
      '背身执琵琶',
      '站姿',
      '琵琶 背身 城墙',
      { head: [6, 20, 3], le: [-30, 71, 18], lw: [-8, 79, 31], re: [39, 58, 19], rw: [33, 31, 27] },
      3,
    ],
    [
      'night',
      0,
      '临窗闻花',
      '站姿',
      '海棠 闻香 闻花 捧花 闭眼',
      { head: [-5, 23, 12], le: [-25, 63, 24], lw: [-12, 37, 27], re: [22, 73, 10], rw: [-1, 64, 28] },
      2,
    ],
    [
      'bloom',
      0,
      '花下回眸',
      '站姿',
      '回眸 回望 转身 花影',
      {
        head: [10, 22, 10],
        ls: [-18, 45, 9],
        rs: [17, 46, -9],
        le: [-30, 70, 16],
        lw: [-24, 91, 33],
        ra: [18, 179, 22],
      },
      1,
    ],
    [
      'river',
      1,
      '俯身触水',
      '坐姿',
      '水面 触水 涟漪 俯身 垂眸',
      {
        ...seated,
        neck: [6, 52, 27],
        head: [10, 36, 43],
        ls: [-13, 53, 31],
        rs: [24, 57, 25],
        le: [-14, 79, 43],
        lw: [-9, 104, 55],
        re: [29, 84, 30],
        rw: [15, 101, 46],
      },
      4,
    ],
    [
      'pine',
      1,
      '抬手拂雪',
      '站姿',
      '雪景 飘雪 抬手 拂雪',
      { le: [-30, 52, 23], lw: [-12, 31, 29], re: [32, 63, 24], rw: [25, 42, 40] },
      5,
    ],
    ['', 0, '自然站立', '站姿', '站立', null, 0, '站立'],
    ['', 0, '双臂平举', '站姿', '平举', null, 0, '平举'],
    ['', 0, '向前疾跑', '运动', '疾跑 跑步', null, 1, '疾跑'],
    ['', 0, '抬膝攀登', '运动', '攀登', null, 1, '攀登'],
  ];
  function seed() {
    const blue = im.refs.costume.find((x) => x.id === 'snow-dress');
    if (blue && blue.files.length === 2)
      blue.files = [
        ...['正面', '侧面', '背面'].map((role, i) => ({ role, img: E.path('robe' + i) })),
        { ...blue.files[1], role: '细节' },
      ];
    const add = (type, v) => {
      if (!im.refs[type].some((x) => x.id === v.id)) im.refs[type].push({ ...v, rights: '待核对', atlasSeed: true });
    };
    for (const [k, i, name, motion, tags, rig, angle, action = '站立'] of studies) {
      const files = [];
      for (const [view, yaw, pitch] of cameras)
        for (const role of channels)
          files.push({ view, role, img: E.figure(action, yaw, 0, role, 340, rig, null, pitch) });
      add('pose', {
        id: 'study-' + (k ? k + i : action),
        poseAsset: true,
        action,
        body: '全身',
        files,
        name,
        rig,
        yaw: cameras[angle][1],
        angle,
        motion,
        tags,
        views: cameras.map((c) => c[0]),
        variants: channels,
        thumb: files[angle * 3].img,
        prompt: name + '，仅用作动作与透视参考。',
      });
    }
    for (const [id, name, garment, color, style, start] of [
      ['coat', '驼色双排扣风衣', '风衣', '驼色', '通勤', 4],
      ['knit', '深蓝圆领针织衫', '针织衫', '蓝色', '休闲', 8],
    ]) {
      const files = ['正面', '背面', '细节', '斜侧'].map((role, i) => ({ role, img: E.path('wear' + (start + i)) }));
      add('costume', {
        id: 'outfit-' + id,
        files,
        name,
        style,
        garment,
        color,
        category: style,
        thumb: files[0].img,
        prompt: name,
      });
    }
    // Older demos saved full photographs in reference slots. Keep the original records for version history.
    for (const v of [...im.refs.costume, ...im.refs.pose]) {
      if (
        /^ref-(c[2456]|p[346])$/.test(v.id) &&
        /atelier\/(?:series|take)\d+\.jpg$/.test(v.thumb) &&
        !v.files?.length
      )
        v.photoOnly = true;
    }
  }
  const split = (s) =>
    String(s || '')
      .split(/[、，,\s/]+/)
      .filter(Boolean);
  const unique = (a) => [...new Set(a.filter(Boolean))];
  const alias = {
    站立: '站姿',
    坐下: '坐姿',
    捧雪: '捧雪',
    侧坐: '坐姿',
    正脸: '正面',
    侧身: '侧面',
    仰拍: '仰视',
    俯拍: '俯视',
    后背: '背面',
    斜前: '斜侧',
    伞下: '纸伞',
    撑伞: '纸伞',
    持伞: '纸伞',
    汉服: '国风',
    古风: '国风',
    红衣: '红色',
    白袍: '白色',
    白衣: '白色',
    青衣: '青色',
    丝绸: '真丝',
    纱衣: '轻纱',
  };
  const camera = (v) => ({ '0°': '正面', '-45°': '斜侧', '45°': '斜侧', '90°': '侧面', '180°': '背面' })[v] || v;
  function describe(kind, v) {
    const custom = im.atlasTags?.[kind]?.[v.id] || [];
    const text = [v.name, v.color, v.tags, v.category, v.garment, ...custom].join(' ');
    const match = (xs) => xs.filter((x) => text.includes(x));
    const facets =
      kind === 'pose'
        ? {
            动作: unique([
              v.motion,
              ...match([
                '站姿',
                '坐姿',
                '运动',
                '跪姿',
                '蹲姿',
                '行走',
                '回眸',
                '抬手',
                '侧坐',
                '侧身',
                '俯身',
                '背身',
              ]),
              v.action === '坐姿' ? '坐姿' : v.action === '站立' && !v.motion ? '站姿' : '',
            ]),
            道具: match(['纸伞', '书卷', '团扇', '琵琶', '海棠', '捧花', '捧雪', '雪景', '水面', '剑']),
            景别: unique([v.body, ...match(['全身', '半身', '近景'])]),
          }
        : {
            风格: [CS.wardrobes.styleOf(v)],
            年代: ['唐', '宋', '明', '清']
              .filter((x) => text.includes('·' + x) || text.includes(x + '制'))
              .map((x) => x + '制'),
            形制: unique([
              v.garment !== v.name ? v.garment : null,
              ...match(['战国袍', '披帛', '交领', '长衫', '长裙', '宽袖', '襦裙', '褙子', '冲锋衣', '外套', '头饰']),
            ]),
            面料: match(['轻纱', '真丝', '棉麻', '毛绒', '织锦', '针织', '羽绒', '皮革', '丝绸']),
            颜色: unique([
              ...match(['青色', '红色', '白色', '杏色', '粉色', '蓝色', '黑色', '金色']),
              ...Object.entries({ 红色: /红|朱砂/, 白色: /白|象牙/, 青色: /青|碧/, 蓝色: /蓝/, 黑色: /黑/ })
                .filter(([, r]) => r.test(text))
                .map(([x]) => x),
            ]),
          };
    if (['snow-dress', 'snow-red-robe'].includes(v.id)) {
      facets.形制 = ['披帛', '交领', '宽袖'];
      facets.面料 = ['轻纱', '毛绒', '丝绸'];
    }

    if (custom.length) facets.标签 = custom;
    return {
      facets,
      tags: unique([
        ...Object.values(facets).flat(),
        ...split(v.tags),
        ...split(v.color),
        v.name,
        ...(v.id.startsWith('snow-') ? ['雪窗', '木窗', '飞雪'] : []),
      ]),
    };
  }
  function records(kind, bank) {
    const pose = kind === 'pose',
      items = pose ? im.refs.pose : im.refs.costume;
    const index = new Map(items.map((v) => [v.id, v])),
      map = new Map();
    for (const x of Object.values(bank)) {
      if (x.kind !== kind || x.transient || x.snapshotOf) continue;
      const id = x.asset || x.id,
        v = index.get(id) || { id, name: x.pack || x.name, source: x.source };
      if (!map.has(id)) {
        const info = describe(kind, v);
        if (v.photoOnly) continue;
        map.set(id, { ...info, id, name: v.name, v, files: [], archived: index.has(id) });
      }
      const r = map.get(id);
      const view = pose
        ? camera(x.view || v.views?.[0] || '原机位')
        : x.variant || (/^ref-(?:c1|c3|blue|ivory)$/.test(id) ? '正面' : '参考图');
      const role = pose ? x.variant || '白模' : '';
      r.files.push({ ...x, angle: view, channel: role });
    }
    return [...map.values()]
      .map((r) => {
        r.facets[pose ? '机位' : '视图'] = unique(r.files.map((f) => f.angle));
        if (pose) r.facets.通道 = unique(r.files.map((f) => f.channel));
        r.tags = unique([...r.tags, ...r.files.flatMap((f) => [f.angle, f.channel])]);
        r.search = [r.name, ...r.tags, r.archived && CS.creator?.code(kind, r.id)].join(' ').toLowerCase();
        return r;
      })
      .sort((a, b) => rank(a) - rank(b));
    function rank(r) {
      if (!r.v.atlasSeed && !/^snow-|^ref-/.test(r.id)) return 0;
      if (r.id.startsWith('study-')) return 1;
      if (r.id.startsWith('snow-')) return 2;
      return r.v.atlasSeed ? 4 : 3;
    }
  }
  function score(r, text, active) {
    const q = text.toLowerCase(),
      hits = r.tags.filter((k) => k.length > 1 && q.includes(k.toLowerCase()));
    for (const [k, v] of Object.entries(alias)) if (q.includes(k) && r.tags.includes(v)) hits.push(v);
    const family = r.facets.动作 || r.facets.形制;
    const related =
      active && active.id !== r.id
        ? (active.facets.动作 || active.facets.形制).filter((k) => family.includes(k))
        : [];
    const same =
      active &&
      active.id !== r.id &&
      (related.length ||
        r.facets.风格?.some((k) => active.facets.风格.includes(k)) ||
        r.facets.道具?.some((k) => active.facets.道具.includes(k)) ||
        r.facets.标签?.some((k) => active.facets.标签?.includes(k)));
    return {
      same,
      hits: unique(hits),
      points:
        unique(hits).reduce(
          (sum, k) =>
            sum +
            (q.includes(k) && k === r.name ? 14 : r.facets.道具?.includes(k) || r.facets.形制?.includes(k) ? 6 : 3),
          0,
        ) + Math.min(2, related.length),
    };
  }
  function preferred(r, files, text = '') {
    const hint = Object.entries(alias).find(([k, v]) => text.includes(k) && files.some((f) => f.angle === v))?.[1];
    const angle = files.find((f) => text.includes(f.angle))?.angle || hint || cameras[r.v.angle]?.[0];
    const channel = channels.find((x) => text.includes(x)) || '白模';
    return (
      files.find((f) => f.angle === angle && f.channel === channel) ||
      files.find((f) => f.angle === angle) ||
      files.find((f) => f.channel === channel) ||
      files[0]
    );
  }
  const icon = (on) =>
    `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0${on ? 'v3' : ''}M12 14v3"/></svg>`;
  const lock = (on, attr) =>
    `<button class="at-lock" ${attr} aria-pressed="${!!on}" title="${on ? '解锁' : '锁定'}" aria-label="${on ? '解锁' : '锁定'}">${icon(on)}</button>`;
  const chip = (attr, name, on) => `<button ${attr} aria-pressed="${!!on}">${esc(name)}</button>`;
  function browse(host, kind, opt = {}) {
    const { bank = W.catalog(W.create()), multi = false, wire = false, onApply } = opt;
    let sequence = false;
    const pose = kind === 'pose',
      picker = !!onApply,
      all = records(kind, bank).filter(
        (r) => (picker && !opt.archivedOnly) || (r.archived && (!pose || CS.poses.isPose({ kind, asset: r.id }))),
      );
    const v = opt.state || { page: 0, size: 12 },
      selected = new Map(),
      focus = new Map(),
      lookup = new Map();
    const base = opt.initial || [];
    const key = (x) => x.snapshotOf || x.id;
    const initial = base.map((x) => bank[key(x)] || x);
    for (const f of base) {
      selected.set(key(f), f);
      focus.set(f.asset || key(f), key(f));
    }
    const anchors = all.filter((r) => initial.some((x) => x.asset === r.id || r.files.some((f) => f.id === x.id)));
    let active = anchors.find((r) => r.id === initial[0]?.asset) || anchors[0];
    let mode = opt.mode || '全部',
      hint = opt.hint || '',
      query = v.query || '',
      filters = (v.filters ??= {}),
      expanded = !!v.expanded,
      scroll = 0;
    delete filters.来源;
    const facets = {};
    const order = pose
      ? ['动作', '道具', '机位', '通道', '景别', '标签']
      : ['风格', '形制', '年代', '面料', '颜色', '视图', '标签'];
    for (const k of order) {
      const values = unique(all.flatMap((r) => r.facets[k] || []));
      if (values.length) facets[k] = values;
    }
    const q = (s) => host.querySelector(s);
    host.classList.add('at-browser');
    host.dataset.atKind = kind;
    host.innerHTML = `<div class="at-toolbar"><input class="input" data-at-search type="search" placeholder="${pose ? '搜索编号、动作或道具' : '搜索编号、款式或颜色'}" value="${esc(query)}">
 ${pose ? '' : '<div class="outfit-styles"></div>'}<div class="at-seg" data-at-modes></div><span class="at-count"></span>
 <div class="at-seg" data-at-layout></div></div>
 <div class="at-anchors pm-chips" hidden></div><div class="at-body"><aside class="at-facets"></aside><div class="at-right"><div class="at-grid"></div><div class="at-pages"></div></div></div>
 ${picker ? '<div class="at-tray"></div>' : ''}`;
    const grid = q('.at-grid'),
      search = q('[data-at-search]');
    function reset() {
      query = search.value = '';
      v.filters = filters = {};
      mode = '全部';
      refresh();
    }
    function refresh() {
      v.page = scroll = 0;
      paint();
    }
    search.oninput = () => {
      query = search.value;
      refresh();
    };
    function select(file) {
      const id = key(file);
      if (selected.has(id)) {
        selected.delete(id);
      } else {
        if (wire && mode === '同类替换' && active) {
          for (const [id, x] of selected) if ((x.asset || key(x)) === active.id) selected.delete(id);
        }
        if (!multi && !sequence) selected.clear();
        if (!wire && !sequence && selected.size && [...selected.values()][0].asset !== file.asset) selected.clear();
        if (!wire && !sequence && selected.size && !file.asset) selected.clear();
        if (sequence && selected.size >= opt.sequence) return shell.toast('已选足机位，移除一张后再选');
        selected.set(id, file);
      }
      scroll = grid.scrollTop;
      paint();
    }
    function use(r, f) {
      if (picker) return select(f);
      if (pose) return CS.materialUse('pose', r.id, { poseView: f.view || f.angle, poseVariant: f.channel });
      CS.materialUse('costume', r.id, { costumeView: { id: r.id, index: r.files.indexOf(f) } });
    }
    function inspect(r, f) {
      if (picker) {
        select(f);
        return;
      }
      const item = {
        ...r.v,
        files: r.files.map((x) => ({ img: x.img, role: x.channel || x.angle, view: x.view || x.angle })),
      };
      if (pose) CS.poses.inspect(item, r.files.indexOf(f));
      else CS.wardrobes.inspect(item, r.files.indexOf(f));
    }
    function edit(r) {
      shell.openDialog({
        title: '编辑标签 · ' + r.name,
        body: `${pose ? '' : CS.wardrobes.styleField(CS.wardrobes.styleOf(r.v))}<label class="is-field">${pose ? '动作、道具与景别' : '形制、面料与颜色'}<input class="input" id="atTags" maxlength="120" placeholder="${pose ? '坐姿、执扇、半身' : '宋制、长裙、轻纱、青色'}" value="${esc((im.atlasTags?.[kind]?.[r.id] || []).join('、'))}"></label>`,
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="atTagSave">保存</button>',
        onMount(body, foot) {
          foot.querySelector('#atTagSave').onclick = () => {
            const tags = unique(split(body.querySelector('input').value));
            ((im.atlasTags ??= {})[kind] ??= {})[r.id] = tags;
            if (!pose) (im.outfitStyles ??= {})[r.id] = body.querySelector('#outfitStyle').value;
            v.filters = {};
            shell.closeDialog();
            CS.imageTools.persist();
            CS.render();
          };
        },
      });
    }
    function paint() {
      lookup.clear();
      v.query = query;
      v.expanded = expanded;
      q('[data-at-modes]').innerHTML = ['全部', ...(active ? ['同类替换'] : []), ...(picker ? ['智能匹配'] : [])]
        .map((x) => chip('data-at-mode="' + x + '"', x, mode === x))
        .join('');
      q('[data-at-modes]').hidden = !picker && !active;
      q('[data-at-layout]').innerHTML =
        chip('data-layout="bundle"', pose ? '按动作' : '按款式', !expanded) +
        chip('data-layout="single"', '逐张', expanded);
      if (!pose)
        q('.outfit-styles').innerHTML =
          chip('data-all-styles', '全部风格', !filters.风格) +
          (facets.风格 || [])
            .map((label, i) => chip(`data-facet="风格" data-val="${i}"`, label, filters.风格 === label))
            .join('');
      q('.at-facets').innerHTML =
        `<div class="at-facet-title"><b>筛选</b><button data-at-reset>重置</button></div>` +
        Object.entries(facets)
          .filter(([k]) => k !== '风格')
          .map(
            ([k, values]) =>
              `<section><h4>${k}</h4><div>${values.map((s, i) => chip(`data-facet="${k}" data-val="${i}"`, s, filters[k] === s)).join('')}</div></section>`,
          )
          .join('');
      const matching = mode === '智能匹配',
        similar = mode === '同类替换';
      const anchorBar = q('.at-anchors');
      anchorBar.hidden = !similar || !wire || anchors.length < 2;
      if (!anchorBar.hidden)
        anchorBar.innerHTML =
          '<small>替换</small>' +
          anchors.map((r, i) => chip(`data-replace-anchor="${i}"`, r.name, r === active)).join('');
      search.placeholder = matching
        ? '输入动作、机位或穿搭特征'
        : pose
          ? '搜索动作、道具、机位'
          : '搜索款式、面料、颜色';
      const terms = split(query.toLowerCase());
      let results = [];
      for (const r of all) {
        if (!matching && terms.some((k) => !r.search.includes(k) && !(alias[k] && r.search.includes(alias[k]))))
          continue;
        if (Object.entries(filters).some(([k, x]) => !r.facets[k]?.includes(x))) continue;
        const s = score(r, matching && query ? query : [hint, query].join(' '), active);
        if ((similar && !s.same) || (matching && !s.hits.length)) continue;
        let files = r.files.filter(
          (f) =>
            !(
              (filters.机位 && filters.机位 !== f.angle) ||
              (filters.通道 && filters.通道 !== f.channel) ||
              (filters.视图 && filters.视图 !== f.angle)
            ),
        );
        for (const term of terms)
          if (r.files.some((f) => [f.angle, f.channel].includes(term)))
            files = files.filter((f) => [f.angle, f.channel].includes(term));
        if (!files.length) continue;
        const f =
          files.find((x) => x.id === focus.get(r.id)) ||
          preferred(
            r,
            files,
            query + ' ' + (similar ? initial.find((v) => v.asset === active?.id)?.name || '' : matching ? hint : ''),
          );
        if (expanded) results.push(...files.map((x) => ({ r, f: x, files, s })));
        else results.push({ r, f, files, s });
      }
      if (matching || similar) results.sort((a, b) => b.s.points - a.s.points);
      q('.at-count').textContent =
        (similar && active ? active.name + ' · ' : '') +
        results.length +
        (expanded ? ' 张' : pose ? ' 个动作' : ' 套服装');
      const page = CS.hub.paginate(q('.at-pages'), results, v, () => {
        scroll = 0;
        paint();
      });
      grid.innerHTML =
        page
          .map(({ r, f, files, s }, i) => {
            lookup.set(i, { r, f, files });
            const views = unique(files.map((x) => x.angle)),
              passes = unique(files.filter((x) => x.angle === f.angle).map((x) => x.channel));
            const chosen = selected.has(f.id);
            const sub = matching
              ? s.hits.slice(0, 3).join(' · ')
              : unique([...(r.facets.动作 || r.facets.风格), ...(r.facets.形制 || r.facets.道具)])
                  .slice(0, 3)
                  .join(' · ') || f.angle;
            return `<article data-at-card="${i}" data-selected="${chosen}" data-ch="${esc(f.channel)}">
    <button class="at-photo" data-at-photo title="${esc(r.name + ' · ' + f.angle)}"><img src="${esc(f.img)}" alt="${esc(r.name)}">
    <span>${esc(f.channel || f.angle)}</span>${chosen ? '<i>✓</i>' : ''}</button>
    <div class="at-caption"><strong title="${esc(r.name)}">${r.archived ? `<i class="cr-code">${CS.creator.code(kind, r.id)}</i> ` : ''}${esc(r.name)}</strong>${!picker ? '<button data-tag-edit title="编辑标签">标签</button>' : ''}<small class="${matching ? 'matched' : ''}">${esc(sub)}</small></div>
    ${expanded ? `<small>${esc(f.angle)}</small>` : `<div class="at-angles">${views.map((s, j) => chip(`data-angle-at="${j}"`, s, s === f.angle)).join('')}</div>`}
    <footer>${!expanded && passes.length > 1 ? `<div class="at-passes">${passes.map((s, j) => chip(`data-pass-at="${j}"`, s, s === f.channel)).join('')}</div>` : !picker ? '' : `<small>${esc(expanded ? '' : f.angle)}</small>`}
    ${!picker ? '<button data-near>同类</button>' : ''}
    <button data-at-use>${picker ? (chosen ? '移除' : '选用') : CS.series.returnTitle ? '加入组图' : '用于生成'}</button></footer>
   </article>`;
          })
          .join('') ||
        `<div class="at-empty">${similar ? '没有同类素材' : matching ? '未匹配到动作或服饰特征' : '没有符合条件的素材'}<button class="btn btn-secondary" data-at-reset>查看全部</button></div>`;
      grid.scrollTop = scroll;
      if (!picker) return;
      q('.at-tray').innerHTML =
        `${opt.overrides ? `<label><input type="checkbox" data-overrides ${opt.replaceOverrides ? 'checked' : ''}> 覆盖 ${opt.overrides} 张单独设置</label>` : ''}${opt.sequence > 1 ? chip('data-sequence', sequence ? '按顺序分配 · ' + opt.sequence + ' 张' : '按顺序分配', sequence) : ''}<b>已选 ${selected.size}</b><div>${[...selected.values()].map((f, i) => `<button data-remove-at="${i}" title="移除 ${esc(f.name)}"><img src="${esc(f.img)}" alt=""><span>${sequence ? i + 1 + ' · ' : ''}${esc(f.name)}</span> ×</button>`).join('')}</div><button data-at-clear>清空</button>`;
      const overrides = q('[data-overrides]');
      if (overrides)
        overrides.onchange = () => {
          opt.replaceOverrides = overrides.checked;
        };
      opt.apply.textContent = '应用' + (selected.size ? ' ' + selected.size + ' 张' : '');
      opt.apply.disabled = sequence ? selected.size !== opt.sequence : !selected.size && !base.length;
    }
    host.onclick = (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const d = btn.dataset;
      if (d.atReset != null) return reset();
      if (d.sequence != null) {
        sequence = !sequence;
        selected.clear();
        scroll = grid.scrollTop;
        return paint();
      }
      if (d.allStyles != null) {
        delete filters.风格;
        return refresh();
      }
      if (d.facet) {
        const x = facets[d.facet][+d.val];
        if (filters[d.facet] === x) delete filters[d.facet];
        else filters[d.facet] = x;
        return refresh();
      }
      if (d.atMode) {
        mode = d.atMode;
        focus.clear();
        return refresh();
      }
      if (d.replaceAnchor != null) {
        active = anchors[+d.replaceAnchor];
        focus.clear();
        return refresh();
      }
      if (d.layout) {
        expanded = d.layout === 'single';
        return refresh();
      }
      if (d.atClear != null) {
        selected.clear();
        scroll = grid.scrollTop;
        return paint();
      }
      if (d.removeAt != null) return select([...selected.values()][+d.removeAt]);
      const card = btn.closest('[data-at-card]');
      if (!card) return;
      const { r, f, files } = lookup.get(+card.dataset.atCard);
      if (d.near != null) {
        active = r;
        mode = '同类替换';
        query = search.value = '';
        v.filters = filters = {};
        refresh();
        return;
      }
      if (d.atPhoto != null) return inspect(r, f);
      if (d.atUse != null) return use(r, f);
      if (d.tagEdit != null) return edit(r);
      let next;
      if (d.angleAt != null) {
        const angle = unique(files.map((x) => x.angle))[+d.angleAt];
        next =
          files.find((x) => x.angle === angle && x.channel === f.channel) || files.find((x) => x.angle === angle);
      }
      if (d.passAt != null) next = files.filter((x) => x.angle === f.angle)[+d.passAt];
      if (next) {
        focus.set(r.id, next.id);
        scroll = grid.scrollTop;
        paint();
      }
    };
    if (picker)
      opt.apply.onclick = () => {
        shell.closeDialog();
        onApply([...selected.values()], sequence, opt.replaceOverrides);
      };
    paint();
  }
  function choose(kind, opt) {
    shell.openDialog({
      title: opt.title || '选择' + kinds[kind],
      wide: true,
      body: '<div class="at-dialog"></div>',
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="atApply">应用</button>',
      onMount(body, foot) {
        browse(body.firstChild, kind, { ...opt, apply: foot.querySelector('#atApply') });
      },
    });
  }
  function page(stage, kind, create, upload) {
    state.selection = null;
    stage.className = 'stage no-scroll';
    const pose = kind === 'pose',
      name = kinds[kind],
      prefix = pose ? 'pose' : 'wd';
    const view = CS.hub.viewState(pose ? 'poses' : 'wardrobes', { size: 12, query: '' });
    stage.innerHTML = `<section class="page-wide at-page"><div class="hub-heading"><h1>${CS.shell.ROUTE_META[pose ? 'img-poses' : 'img-wardrobes'].title}</h1><div class="hub-actions"><button class="btn btn-secondary" id="extractPhoto">照片提取</button><button class="btn btn-secondary" id="${prefix}Import">${CS.ICONS.upload} 导入${pose ? '白模' : '穿搭'}</button><button class="btn btn-primary" id="${prefix}Create">＋ ${pose ? '创建白模' : '生成穿搭'}</button></div></div><div class="at-host"></div></section>`;
    stage.querySelector('#extractPhoto').onclick = () =>
      CS.pick.photo(pose ? '提取姿势' : '提取穿搭', (img) =>
        pose ? CS.poseRig.start(null, img) : CS.startWardrobe(img),
      );
    stage.querySelector('#' + prefix + 'Import').onclick = upload;
    stage.querySelector('#' + prefix + 'Create').onclick = () => create();
    browse(stage.querySelector('.at-host'), kind, { state: view });
  }
  function match(entries, bank, commit) {
    const usable = entries.filter((x) => !x.locked);
    if (!usable.length) return shell.toast(entries.length ? '变量均已锁定' : '先为画面添加角色');
    const source = { pose: records('pose', bank), wear: records('wear', bank) };
    shell.openDialog({
      title: '智能匹配 · ' + unique(entries.map((e) => e.row)).length + ' 张',
      wide: true,
      body: '<div class="at-match"><input class="input" placeholder="补充要求，如 侧身撑伞、宋制青衣"><div class="pm-chips"><button data-fill="missing" aria-pressed="true">仅补空位</button><button data-fill="all">重新匹配</button></div><small class="at-status"></small><div class="at-choices"></div></div>',
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="atCommit">应用匹配</button>',
      onMount(body, foot) {
        const extra = body.querySelector('input'),
          btn = foot.querySelector('#atCommit'),
          area = body.querySelector('.at-choices');
        let overwrite = false,
          choices = [],
          actor = '';
        const actors = unique(entries.map((e) => e.k));
        if (actors.length > 1) {
          const bar = body.querySelector('.pm-chips');
          bar.insertAdjacentHTML(
            'beforeend',
            '<span class="is-space"></span>' +
              ['', ...actors]
                .map((k) => chip('data-actor-match="' + k + '"', k ? '角色 ' + k : '全部人物', !k))
                .join(''),
          );
          bar.querySelectorAll('[data-actor-match]').forEach(
            (b) =>
              (b.onclick = () => {
                actor = b.dataset.actorMatch;
                bar.querySelectorAll('[data-actor-match]').forEach((el) => el.setAttribute('aria-pressed', el === b));
                draw();
              }),
          );
        }
        const sync = () => {
          const n = choices.filter((c) => c.checked && c.candidates[c.at].file.id !== c.e.current?.id).length;
          btn.textContent = '应用 ' + n + ' 项';
          btn.disabled = !n;
        };
        function draw() {
          const targets = usable.filter((e) => !actor || actor === e.k);
          const list = targets.filter((e) => overwrite || !e.current);
          const used = new Map();
          for (const e of entries)
            if (e.current && !list.includes(e)) {
              const set = used.get(e.row) || new Set();
              set.add(e.current.asset || e.current.id);
              used.set(e.row, set);
            }
          choices = [];
          for (const e of list) {
            const text = [extra.value, e.text].join(' ');
            const candidates = source[e.kind]
              .map((r) => {
                const match = score(r, text),
                  weight = score(r, extra.value).points * 4;
                return { file: preferred(r, r.files, text), points: weight + match.points, hits: match.hits };
              })
              .filter((v) => v.hits.length)
              .sort((a, b) => b.points - a.points);
            if (!candidates.length) continue;
            const set = used.get(e.row) || new Set();
            const at = Math.max(
              0,
              candidates.findIndex(
                (c) => !set.has(c.file.asset || c.file.id) && c.points >= candidates[0].points * 0.65,
              ),
            );
            const best = candidates[at].file,
              identity = best.asset || best.id;
            const conflict = set.has(identity);
            choices.push({
              e,
              candidates,
              at,
              conflict,
              checked: !conflict && (!e.current || best.id !== e.current.id),
            });
            set.add(identity);
            used.set(e.row, set);
          }
          body.querySelector('.at-status').textContent =
            '锁定 ' +
            (entries.length - usable.length) +
            ' 项 · 保留已有 ' +
            (targets.length - list.length) +
            ' 项 · 未匹配 ' +
            (list.length - choices.length) +
            ' 项';
          area.innerHTML =
            choices.map(({ e }, i) => `<div class="at-match-row" data-match-row="${i}"></div>`).join('') ||
            '<div class="at-empty">' + (list.length ? '没有匹配项，试试补充关键词' : '没有待补的空位') + '</div>';
          choices.forEach((c, i) => {
            const el = area.children[i],
              { e, candidates } = c;
            function row() {
              const { file, hits } = candidates[c.at];
              el.innerHTML = `<input aria-label="采用此项" type="checkbox" ${c.checked ? 'checked' : ''}><span>${esc(e.name)}<small>${esc(e.current?.name || '未选择')}</small></span>${e.current ? `<img alt="" src="${esc(e.current.img)}">` : ''}→<img alt="" src="${esc(file.img)}"><span>${esc(file.name)}<small>匹配 · ${esc(hits.slice(0, 3).join('、'))}${c.conflict ? ' · 与另一人重复' : ''}</small></span><button ${candidates.length < 2 ? 'disabled' : ''}>换一个</button>`;
              el.querySelector('input').onchange = (ev) => {
                c.checked = ev.target.checked;
                sync();
              };
              el.querySelector('button').onclick = () => {
                c.at = (c.at + 1) % candidates.length;
                c.conflict = false;
                c.checked = candidates[c.at].file.id !== e.current?.id;
                row();
                sync();
              };
            }
            row();
          });
          sync();
        }
        body.querySelectorAll('[data-fill]').forEach(
          (el) =>
            (el.onclick = () => {
              overwrite = el.dataset.fill === 'all';
              body.querySelectorAll('[data-fill]').forEach((b) => b.setAttribute('aria-pressed', b === el));
              draw();
            }),
        );
        extra.oninput = draw;
        btn.onclick = () => {
          const edits = choices.filter((c) => c.checked && c.candidates[c.at].file.id !== c.e.current?.id);
          if (!edits.length) return shell.toast('搭配没有变化');
          shell.closeDialog();
          commit(edits.map(({ e, candidates, at }) => [e, candidates[at].file]));
        };
        draw();
      },
    });
  }
  CS.atlas = { seed, page, choose, records, match, lock, cameras, preferred };
})();
