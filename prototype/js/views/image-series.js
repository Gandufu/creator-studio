(function () {
  'use strict';
  const {
    imageSession: A,
    imageEngine: E,
    imageTools: T,
    desks: D,
    wirePlan: W,
    continuity: C,
    state,
    shell,
    esc,
  } = CS;
  const im = state.image,
    id = A.id,
    copy = structuredClone,
    pad = D.pad;
  const sources = [
    [
      'bloom',
      '风遇花',
      '2132734696845136160',
      '花下回眸',
      '侧身回望，花影照亮发丝与飘带',
      '迎风垂眸',
      '轻垂双眼，杏色轻纱随风扬起',
    ],
    [
      'book',
      '竹影与诗书',
      '2130223619607613754',
      '溪畔读卷',
      '侧坐石畔，低头看书，溪流虚化',
      '竹下执扇',
      '竹林间执扇望向镜头，浅青衣襟',
    ],
    [
      'night',
      '夜窗海棠',
      '2128780124355252724',
      '临窗闻香',
      '暖色轮廓光，闭眼轻嗅白海棠',
      '镜里花',
      '圆镜框景，前景虚焦，视线落在镜中',
    ],
    [
      'robe',
      '西安战国袍',
      '2132374261335781466',
      '城上琵琶',
      '白袍红带，城墙前背身执琵琶',
      '伞下听风',
      '侧身撑伞，红色衣带横向飘动',
    ],
    [
      'river',
      '暗河微光',
      '2130583772936741120',
      '水岸回望',
      '蓝绿暗调，洞口斜光，回望水面',
      '指尖涟漪',
      '垂眸触水，涟漪反射冷光',
    ],
    [
      'pine',
      '松枝凝雪',
      '2133128142856573279',
      '雪中三联',
      '保留横幅三联构图，白衣、落雪与松枝',
      '枕雪',
      '俯拍闭眼侧脸，雪地柔光，白衣黑发',
    ],
  ];
  const cases = sources.map(([k, title, n, a, b, c, d]) => {
    const sourceUrl = 'https://x.com/yueliangji62497/status/' + n;
    const media = [a, c].map((label, i) => ({ label, img: `assets/series/${k}${i}.jpg`, promptOverride: i ? d : b }));
    return {
      id: 'x-' + k,
      title,
      sourceUrl,
      author: '@yueliangji62497',
      source: 'X',
      status: '草稿',
      rights: '待核对',
      category: '人像摄影',
      tags: ['汉服', '组图'],
      model: '未注明',
      cover: media[0].img,
      media,
      promptOriginal: '',
      promptZh: '',
      seriesDemo: true,
    };
  });
  function seed() {
    // These two pose studies and the costume are derived from the two source photographs.
    const snow = im.cases.find((c) => c.id === 'snow-post');
    snow?.media.forEach((m) => {
      const pose = im.refs.pose.find((v) => ['snow-side', 'snow-down'].includes(v.id) && v.thumb === m.img);
      if (pose)
        m.bindings ??= [CS.imageLinks.resolve({ slot: 'A', identity: 'snow', pose: pose.id, wear: 'snow-dress' })];
    });
    for (const c of [...cases].reverse()) if (!im.cases.some((x) => x.id === c.id)) im.cases.unshift(copy(c));
    CS.characters.seedCharacters();
    im.characters.forEach((c) => {
      CS.characters.prepare(c);
      CS.actor.migrate(c);
    });
  }
  function library() {
    const b = W.create(),
      bank = W.catalog(b);
    for (const c of CS.shelf.posts())
      c.media?.forEach((m, i) => {
        if (m.img)
          bank[c.id + '-' + i] = {
            id: c.id + '-' + i,
            kind: 'photo',
            name: m.label || c.title + ' ' + pad(i),
            img: m.img,
            source: c.sourceUrl,
            note:
              m.custom ||
              m.promptZh ||
              m.promptOverride ||
              (m.inherit === false ? '' : c.promptZh || c.promptOriginal),
            group: c.title,
          };
      });
    return bank;
  }
  function asset(x) {
    if (!x) return null;
    if (x.cardId || x.views?.length) return copy(x);
    const { id, name, img, source, note, group, asset: entity, revision, angle, channel } = x;
    return {
      id,
      name,
      img,
      source,
      note,
      group,
      asset: entity,
      crop: x.crop,
      revision,
      angle: angle || x.view,
      channel: channel || x.variant,
    };
  }
  const file = (x, role) => ({ img: x.img, role, sourceUrl: x.source, name: x.name });
  const freshStyle = () => ({ id: id(), name: '新风格', files: [], prompt: '', grade: { mix: 34 } });
  function group(title) {
    return { id: id(), title, cast: {}, rows: [], style: freshStyle(), prompt: '', ratio: '2:3', round: 0 };
  }
  function shot(x, actors = []) {
    return {
      id: id(),
      base: asset(x),
      title: x?.name || '新画面',
      note: x?.note || '',
      actors,
      changes: {},
      scene: null,
    };
  }
  function example() {
    const g = group('花间纪 · 东方式人像'),
      bank = library();
    g.prompt = '轻盈自然，保留衣料纹理与微风的动势。';
    g.style = {
      id: id(),
      name: '春日柔光',
      prompt: '浅暖肤色，柔和高光，前景虚化，细腻胶片颗粒。',
      files: [file(bank['x-bloom-0'], '取色'), file(bank['x-book-1'], '光影'), file(bank['x-night-0'], '质感')],
      swatches: ['#302730', '#73585a', '#b48c76', '#e4c3aa', '#fff1da'],
      grade: { mix: 28 },
    };
    for (const [i, c] of cases.slice(0, 3).entries()) {
      const key = 'ABC'[i];
      g.cast[key] = { person: asset(bank[c.id + '-0']) };
      for (let j = 0; j < 2; j++) g.rows.push(shot(bank[c.id + '-' + j], [key]));
    }
    return g;
  }
  function duo() {
    const bank = library(),
      g = group('双人试装 · 城楼与花窗');
    g.example = 'duo';
    g.prompt = '两人同框，保留各自的脸型与服装轮廓，不交换衣着。';
    g.style = {
      ...freshStyle(),
      name: '暗河 · 青蓝',
      files: [file(bank['x-river-0'], '取色'), file(bank['x-river-1'], '光影')],
    };
    g.cast = {
      A: { person: asset(bank['x-bloom-0']), wear: asset(bank.green), expression: '回眸' },
      B: { person: asset(bank['x-book-1']), wear: asset(bank.red), expression: '微笑' },
    };
    g.rows = ['robe', 'night', 'bloom'].flatMap((key) =>
      [0, 1].map((i) => shot(bank['x-' + key + '-' + i], i ? ['B', 'A'] : ['A', 'B'])),
    );
    g.rows[1].changes = { A: { wear: asset(bank.red) }, B: { wear: asset(bank.green) } };
    g.active = g.rows[1].id;
    return g;
  }
  function wardrobeStudy() {
    const bank = library(),
      g = group('长安 · 两人四景');
    const card = (id) => {
      const character = im.characters.find((x) => x.id === id);
      return character ? cardIdentity(character) : null;
    };
    g.example = 'atlas';
    g.sampleVersion = 2;
    g.style = {
      ...freshStyle(),
      name: '暗河 · 青蓝',
      files: [file(bank['x-river-0'], '取色'), file(bank['x-river-1'], '光影')],
    };
    g.styleLocked = true;
    g.cast = {
      A: { person: card('snow'), wear: { ...asset(bank.green), views: [asset(bank.robe2)] } },
      B: { person: card('cast-book'), wear: asset(bank.red) },
    };
    g.defaultActors = ['A', 'B'];
    g.locks = { A: { person: true, wear: true }, B: { person: true, pose: true } };
    const poses = CS.atlas.records('pose', bank).find((x) => x.id === 'study-bloom0');
    g.rows = ['x-robe-0', 'x-robe-1', 'x-book-0', 'x-book-1'].map((key, i) => {
      const row = shot(bank[key], ['A', 'B']);
      if (poses)
        row.changes.B = { pose: asset(CS.atlas.preferred(poses, poses.files, ['正面', '斜侧', '背面', '侧面'][i])) };
      return row;
    });
    g.active = g.rows[0].id;
    return g;
  }
  let firstOpen = true;
  function workspace() {
    const ws = (im.series ??= { groups: [] });
    if (!ws.groups.length) ws.groups.push(example());
    if (firstOpen) {
      firstOpen = false;
      const params = new URLSearchParams(location.search);
      const sample = params.get('sample');
      if (params.get('work') === 'series' && ['duo', 'atlas'].includes(sample)) {
        const existing = ws.groups.find(
          (group) => group.example === sample && (sample !== 'atlas' || group.sampleVersion === 2),
        );
        const g = existing || (sample === 'duo' ? duo() : wardrobeStudy());
        if (!existing && ws.groups.some((group) => group.title === g.title)) g.title += ' · 图库版';
        if (sample === 'atlas') {
          panel = 'group';
          left = 'assets';
          kind = 'wear';
        }
        ws.groups = [g, ...ws.groups.filter((group) => group !== g)];
      }
    }
    return ws;
  }
  const current = () => workspace().groups[0];
  const selected = (g) => g.rows.find((x) => x.id === g.active) || g.rows[0];
  const chosen = (row) => row?.out && A.frame(row.out);
  const locked = (g, r, k, t) => !!(g.locks?.[k]?.[t] || r?.locks?.[k]?.[t]);
  const castFor = (g, r, k) => ({ ...g.cast[k], ...r.changes[k] });
  function sameIdentity(a, b) {
    if (!a || !b) return false;
    const id = a.cardId || a.asset;
    if (id && id === (b.cardId || b.asset)) return true;
    const images = new Set([a, ...(a.views || [])].map((v) => v.img).filter(Boolean));
    return [b, ...(b.views || [])].some((v) => images.has(v.img));
  }
  const styleFor = (g, r) => (r.style === undefined ? g.style : r.style);
  const gradeFor = (s) => C.gradeOf(s, s?.grade?.mix);
  const expressions = {
    自然: '放松眉眼和嘴角，保留自然神态',
    微笑: '嘴角轻扬，眼角放松，面颊微微上提',
    眨眼: '单眼轻眨，另一眼看向镜头',
    直视: '平视镜头，嘴唇自然闭合，眼神沉静',
    回眸: '眼神回看镜头，保持指定肩线',
    侧看: '视线落向画面一侧，保留抓拍感',
    保持原图: '保持身份参考的眼神和嘴角形态',
  };
  const treatments = {
    写实人像: '保留自然皮肤纹理、真实布料和镜头景深',
    电影剧照: '控制暗部层次，强调环境光与人物的明暗关系',
    日系动画: '清晰线稿、块面阴影和简洁色阶',
    '3D 角色': '材质反射区分皮肤和服装，保留体积光',
    水彩插画: '透明叠色，保留纸纹、留白和湿边',
  };
  const viewKey = (x) => (x.revision ? x.id + '@' + x.revision : x.id);
  const assetKey = (x) => (x ? [viewKey(x), ...(x.views || []).map(viewKey)] : null);
  const keyFor = (g, r, styleId = styleFor(g, r)?.id) =>
    JSON.stringify([
      assetKey(r.base),
      r.note,
      !!r.noPeople,
      g.prompt,
      g.ratio,
      assetKey(r.scene),
      styleId,
      r.actors.map((k) => {
        const person = castFor(g, r, k);
        return [
          k,
          ...['person', 'wear', 'pose'].map((t) => assetKey(person[t])),
          ...(person.expression ? [person.expression] : []),
        ];
      }),
    ]);
  // A saved copy of a look can have a new library id without changing any visual input.
  function sameLook(a, b) {
    if (!a || !b) return a === b;
    return (
      (a.prompt || '') === (b.prompt || '') &&
      a.medium === b.medium &&
      JSON.stringify(gradeFor(a)) === JSON.stringify(gradeFor(b)) &&
      JSON.stringify(a.swatches || []) === JSON.stringify(b.swatches || []) &&
      a.files.length === b.files.length &&
      a.files.every((f, i) => f.role === b.files[i].role && f.img === b.files[i].img)
    );
  }
  function matches(g, r, v) {
    if (!v) return false;
    if (v.key === keyFor(g, r)) return true;
    const previous = v.recipe?.style;
    return !!previous && v.key === keyFor(g, r, previous.id) && sameLook(previous, styleFor(g, r));
  }
  const changed = (g, r) => !!r.out && !matches(g, r, chosen(r));
  const reusable = (g, r) => r.out?.versions.findLastIndex((v) => matches(g, r, v)) ?? -1;
  const status = (g, r) => (changed(g, r) ? '需复核' : !r.out ? '待生成' : chosen(r).review?.result || '待审');
  const pending = (g, r) => !r.out || changed(g, r);
  function compile(g, r) {
    const style = styleFor(g, r),
      refs = [],
      actors = [];
    function add(x, key, rule) {
      if (!x) return;
      for (const [i, v] of [x, ...(x.views || [])].entries()) {
        const detail = key === 'char' ? (i ? '辅助图只补充轮廓和发际线，以主图为准。' : '身份主图。') : '';
        refs.push({
          key,
          id: v.id,
          name: v.name,
          img: v.img,
          source: v.source,
          rule: rule + detail,
          ...(key === 'char' ? { crop: v.crop, portraitRole: i ? 'auxiliary' : 'primary' } : {}),
        });
      }
    }
    r.actors.forEach((k, i) => {
      const { person, wear, pose, expression } = castFor(g, r, k);
      const position =
        r.actors.length === 1
          ? '主体'
          : r.actors.length === 2
            ? ['画面左侧', '画面右侧'][i]
            : '从左至右第 ' + (i + 1) + ' 位';
      const label = '角色 ' + k + ' · ' + position;
      actors.push({
        slot: k,
        position,
        identity: person?.id,
        characterCard: person?.cardId,
        fixedTraits: person?.traits,
        identityProfile: person?.identityProfile,
        physical: person?.physical,
        look: person?.look,
        wear: wear?.id,
        pose: pose?.id,
        expression,
      });
      add(
        person,
        'char',
        label +
          '，整组沿用同一人的脸型、五官比例、发际线和年龄感。不得借用构图、服装、其他角色的人脸。' +
          (person?.stripNativeOutfit === false ? '' : '忽略参考图衣着。') +
          (person?.look?.text ? '本次造型为' + person.look.text + '。' : '') +
          (person?.traits || []).map((x) => x.replace(/[。]+$/, '') + '。').join(''),
      );
      add(
        wear,
        'costume',
        label +
          '，以图中整套穿搭为准，保留剪裁、面料、配色、叠穿关系与配饰。忽略图中的人脸和背景。' +
          (wear?.views?.length ? '多视图为同一套服装，合并结构与细节。' : ''),
      );
      add(pose, 'pose', label + '，只取此人的动作、重心、镜头角度与朝向，忽略白模的外观和材质。');
    });
    add(r.base, 'main', '取构图、景别和空间层次。人物以独立绑定为准，忽略画面中原有的穿搭和姿势。');
    add(r.scene, 'main', '只取环境和背景，替换原场景。');
    if (style) refs.push(...C.styleRefs(style));
    // Keep the character, outfit and pose in the same order across creation modes.
    const rank = (v) => ({ char: 0, costume: 1, pose: 2, main: 3, style: 4 })[v.key];
    refs.sort((a, b) => rank(a) - rank(b));
    const prompt = [
      g.prompt,
      r.note,
      actors.length ? '出场顺序　' + r.actors.join(' → ') : r.noPeople ? '无人画面，排除人像。' : '',
      ...actors
        .filter((x) => x.expression)
        .map(
          (x) =>
            '角色 ' +
            x.slot +
            ' · ' +
            x.expression +
            '，' +
            expressions[x.expression] +
            '。动作与头部朝向以该角色的姿势参考为准。',
        ),
      style?.medium ? style.medium + ' · ' + treatments[style.medium] : '',
      style?.files.length || style?.prompt
        ? '风格　' + style.name + ' · ' + style.grade.mix + '%　' + (style.prompt || '')
        : '',
      g.ratio,
    ]
      .filter(Boolean)
      .join('\n');
    const input = {
      task: 'series',
      prompt,
      actors,
      model: '外部图像模型',
      ratio: g.ratio,
      resolution: '2K',
      poseIds: actors.map((a) => a.pose).filter(Boolean),
      costumeIds: actors.map((a) => a.wear).filter(Boolean),
      charId: actors[0]?.identity,
      styleId: style?.id,
      styleMix: style?.grade.mix,
      stylePreset: style?.medium,
    };
    let bank;
    const links = actors.map((actor) => {
      const { person, wear, pose } = castFor(g, r, actor.slot);
      if (
        (actor.identity && !person?.cardId && !person?.asset) ||
        (actor.wear && !wear?.asset) ||
        (actor.pose && !pose?.asset)
      )
        bank ??= W.catalog(W.create());
      const link = CS.imageLinks.resolve(
        { ...actor, characterId: person?.asset, costumeId: wear?.asset, poseId: pose?.asset },
        bank,
      );
      for (const k of ['characterId', 'costumeId', 'poseId']) actor[k] = link[k];
      link.locks = ['person', 'wear', 'pose', 'expression'].filter((t) => locked(g, r, actor.slot, t));
      if (g.styleLocked) link.locks.push('style');
      if (g.sceneLocked) link.locks.push('scene');
      if (person?.look) link.lookId = person.look.id;
      if (person?.physical?.rig) link.bodyRigId = person.physical.rig;
      link.poseView = pose?.angle;
      link.poseChannel = pose?.channel;
      link.characterRefs = person ? [person, ...(person.views || [])].map((v) => v.id) : [];
      link.costumeRefs = wear ? [wear, ...(wear.views || [])].map((v) => v.id) : [];
      return link;
    });
    return D.compile({
      note: r.note || g.prompt,
      bindings: links,
      cast: copy(Object.fromEntries(r.actors.map((k) => [k, castFor(g, r, k)]))),
      input,
      order: g.rows.indexOf(r),
      name: r.title,
      type: actors.length ? '人物' : '自由',
      refs: C.mergeRefs(refs),
      style: copy(style),
      ticket: r.dispatch?.ticket,
      caseSource: r.base?.source,
      seriesRow: r.id,
    });
  }
  function validate(g, rows) {
    for (const r of rows) {
      const people = r.actors.map((k) => castFor(g, r, k).person);
      if (people.some((p) => !p)) return r.title + ' 缺少身份参考';
      if (people.some((p, i) => people.slice(0, i).some((other) => sameIdentity(p, other))))
        return r.title + ' 有重复身份';
      if (!r.base && !r.scene && !r.note && !g.prompt && !people.length) return '补充画面要求或参考图';
    }
  }
  // A proof places the composition next to its cast. It never synthesizes faces or garments.
  async function proofSheet(src, job) {
    const { recipe, bindings } = job;
    const w = 1280,
      h = 1180,
      c = E.canvas(w, h),
      ctx = c.getContext('2d');
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, w, h);
    const text = (str, x, y, size, max, color = '#f3f4f6') => {
      ctx.fillStyle = color;
      ctx.font = '500 ' + size + 'px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(str, x, y, max);
    };
    async function photo(img, x, y, width, height, cover = true) {
      if (!img) return;
      const source = await E.load(img);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 14);
      ctx.clip();
      E.fit(ctx, source, x, y, width, height, cover);
      ctx.restore();
    }
    await photo(src, 16, 16, 716, h - 32, false);
    const gap = 12,
      unit = Math.min(466, Math.floor(976 / bindings.length));
    const top = Math.floor((h - unit * bindings.length) / 2);
    for (const [i, b] of bindings.entries()) {
      const y = top + i * unit;
      const height = unit - 66;
      text(b.position + '  /  ' + b.slot + '  ·  ' + (b.expression || '按画面描述'), 764, y + 34, 25, 476);
      const parts = [b.person, b.wear, b.pose].filter(Boolean);
      const size = Math.floor((484 - gap * (parts.length - 1)) / parts.length);
      for (const [j, x] of parts.entries()) {
        const left = 764 + j * (size + gap);
        if (j === 0 && x.crop) {
          const primary = await CS.portrait.encode(x.img, x.crop);
          const extra = x.views?.[0];
          if (extra) {
            const side = await CS.portrait.encode(extra.img, extra.crop);
            const half = Math.floor((height - 42) / 2);
            await photo(primary, left, y + 50, size, half, false);
            await photo(side, left, y + 60 + half, size, half, false);
          } else await photo(primary, left, y + 50, size, height - 32, false);
        } else await photo(x.img, left, y + 50, size, height - 32, j === 0);
        text(x.name, left, y + unit - 18, 19, size, '#bdc6d9');
      }
    }
    text('配方校样', 764, 49, 24, 180);
    text(recipe.style?.name || '原始参考', 927, 49, 22, 310, '#bdc6d9');
    text(job.r.note || recipe.input.prompt.split('\n')[0], 764, h - 36, 21, 484, '#bdc6d9');
    return E.jpeg(c);
  }
  function record(g, r, img, origin, round, recipe = compile(g, r), key = keyFor(g, r)) {
    const o = (r.out ??= { id: id(), version: 0, picked: true, recipe, versions: [] });
    const parent = o.versions.length ? o.version : undefined;
    o.versions.push({ img, origin, parent, recipe, round, key, created: Date.now() });
    o.version = o.versions.length - 1;
    CS.light.publish(o, true);
  }
  function runs() {
    return (im.series?.groups || []).flatMap((g) => {
      const items = [...g.rows, ...(g.removed || [])].map((r) => r.out).filter(Boolean);
      return items.length
        ? [
            {
              id: g.id,
              draft: { series: g.id, title: g.title },
              items,
              removed: new Set((g.removed || []).map((r) => r.out?.id)),
              created: g.updated,
            },
          ]
        : [];
    });
  }
  let focus,
    screen = 'edit',
    panel = 'shot',
    left = 'posts',
    kind = 'wear',
    filter = '全部',
    axis = '顺序',
    drag;
  const picks = new Set();
  let returnGroup = null,
    incoming = null;
  const assetRoutes = new Set([
    'img-chars',
    'img-cast',
    'img-card',
    'img-poses',
    'img-pose',
    'img-wardrobes',
    'img-wardrobe',
  ]);
  function beforeNavigate(route, desk) {
    if (assetRoutes.has(route)) {
      if (state.route === 'img-studio' && state.desk === 'series') returnGroup = current();
      if (returnGroup) return;
    }
    returnGroup = null;
    if (route !== 'img-studio' || desk !== 'series') reset();
  }
  function bring(key, id, extra = {}) {
    if (!returnGroup || returnGroup !== current()) return toast('原组图已关闭');
    incoming = { key, id, extra };
    shell.closeDialog();
    CS.navigate('img-studio', 'series');
  }
  function reset() {
    returnGroup = null;
    incoming = null;
    focus = null;
    panel = 'shot';
    screen = 'edit';
    left = 'posts';
    filter = '全部';
    axis = '顺序';
    drag = null;
    picks.clear();
  }
  function createWork(title, kind) {
    const g = group(title);
    g.kind = kind;
    if (kind === 'single') g.rows.push(shot(null));
    enter(g);
  }
  function cardIdentity(character) {
    const c = C.snapshot(character.id);
    const pics = C.refs(c, null, null);
    const signature = JSON.stringify([
      c.id,
      c.fixedTraits,
      c.stripNativeOutfit,
      pics.map((p) => [p.img, p.crop]),
      c.identityProfile,
      c.physical,
      c.look,
    ]);
    let hash = 2166136261;
    for (let i = 0; i < signature.length; i++) hash = Math.imul(hash ^ signature.charCodeAt(i), 16777619);
    const id = 'card-' + c.id + '-' + (hash >>> 0).toString(36);
    return {
      id,
      cardId: c.id,
      stripNativeOutfit: c.stripNativeOutfit,
      traits: c.fixedTraits,
      identityProfile: c.identityProfile,
      physical: c.physical,
      look: c.look,
      name: c.name,
      img: pics[0].img,
      crop: pics[0].crop,
      source: pics[0].source,
      views: pics.slice(1).map((p, i) => ({
        id: id + '-' + (i + 1),
        img: p.img,
        crop: p.crop,
        name: c.name + ' · ' + p.name,
        source: p.source,
      })),
    };
  }
  function promoteSharedParts(g) {
    for (const [key, actor] of Object.entries(g.cast)) {
      const rows = g.rows.filter((row) => row.actors.includes(key));
      for (const field of ['wear', 'pose']) {
        const first = rows[0]?.changes[key]?.[field];
        if (
          first &&
          rows.every((row) => JSON.stringify(assetKey(row.changes[key]?.[field])) === JSON.stringify(assetKey(first)))
        ) {
          actor[field] = first;
          for (const row of rows) delete row.changes[key][field];
        }
      }
    }
  }
  function applyParts(target, row, bank) {
    for (const [key, kind] of [
      ['costume', 'wear'],
      ['pose', 'pose'],
    ]) {
      const id = row[key + 'Id'];
      if (!id) continue;
      const choices = Object.values(bank).filter((v) => v.kind === kind && v.asset === id && !v.snapshotOf);
      const exact = bank[row[key + 'Ref']];
      const match =
        exact?.kind === kind && exact.asset === id
          ? exact
          : choices[row[key + 'Index']] ||
            choices.find((x) => kind === 'pose' && row.poseView && x.name.endsWith(row.poseView)) ||
            choices[0];
      if (!match) return false;
      target[kind] = asset(match);
    }
    return true;
  }
  function fromBindings(rows, cast) {
    const bank = W.catalog(W.create());
    const g = group('沿用搭配');
    for (const row of rows) {
      if (row.locks?.length)
        (g.locks ??= {})[row.slot] = Object.fromEntries(
          row.locks.filter((k) => ['person', 'pose', 'wear', 'expression'].includes(k)).map((k) => [k, true]),
        );
      if (cast?.[row.slot]?.person) {
        g.cast[row.slot] = copy(cast[row.slot]);
        continue;
      }
      const character = im.characters.find((v) => v.id === row.characterId);
      if (!character) return toast('原角色卡已移除');
      const person = cardIdentity(character);
      const target = (g.cast[row.slot] = { person });
      if (!applyParts(target, row, bank)) return toast('关联档案已移除');
    }
    g.defaultActors = rows.map((r) => r.slot);
    g.title =
      Object.values(g.cast)
        .map((v) => v.person.name)
        .join(' × ') + ' · 新组图';
    g.rows.push({ ...shot(null, [...g.defaultActors]), starter: true });
    enter(g);
  }
  function freshActor(person) {
    return { person };
  }
  function fromCharacter(character) {
    const g = group(character.name + ' · 新组图');
    g.cast.A = freshActor(cardIdentity(character));
    g.locks = { A: { person: true } };
    g.rows.push({ ...shot(null, ['A']), starter: true });
    g.defaultActors = ['A'];
    enter(g);
  }
  function blank() {
    const ws = workspace();
    if (
      !current().rows.length &&
      !Object.keys(current().cast).length &&
      !current().style.files.length &&
      !current().prompt
    )
      return enter(current());
    enter(group('新组图 ' + (ws.groups.length + 1)));
  }
  function enter(g, review = false) {
    reset();
    const ws = workspace();
    ws.groups = [g, ...ws.groups.filter((x) => x.id !== g.id)];
    g.updated = Date.now();
    if (review) screen = 'review';
    else if (g.kind === 'style') {
      panel = 'style';
      left = 'looks';
    }
    shell.closeDialog();
    A.persist();
    CS.navigate('img-studio', 'series');
  }
  function fromCase(c) {
    if (c.seriesPlan?.rows.length) {
      const plan = copy(c.seriesPlan);
      const g = group(c.title + ' · 续作');
      for (const key of [
        'cast',
        'defaultActors',
        'style',
        'ratio',
        'prompt',
        'kind',
        'locks',
        'styleLocked',
        'sceneLocked',
      ])
        if (plan[key] != null) g[key] = plan[key];
      g.rows = plan.rows.map(({ id: old, out, dispatch, ...row }) => {
        const fresh = { ...row, id: id() };
        if (old === plan.cover) g.cover = fresh.id;
        return fresh;
      });
      if (c.albumCharacter) {
        const card = im.characters.find((v) => v.id === c.albumCharacter.id);
        if (!card) return toast('原角色卡已移除');
        const slot = Object.keys(g.cast)[0] || 'A';
        (g.cast[slot] ??= {}).person = cardIdentity(card);
        ((g.locks ??= {})[slot] ??= {}).person = true;
        g.defaultActors = [slot];
        for (const row of g.rows) if (!row.noPeople && !row.actors.length) row.actors.push(slot);
      }
      return enter(g);
    }
    const g = group(c.title),
      bank = library();
    // A gallery group without a saved plan still has a cast and per-frame wardrobe.
    const slots = new Map();
    for (const [i, photo] of c.media.entries()) {
      const base = bank[c.id + '-' + i];
      if (!base) continue;
      const r = shot(base);
      g.rows.push(r);
      for (const link of CS.albums.bindings(c, photo)) {
        if (!link.characterId) continue;
        const snapshot = photo.cast?.[link.slot];
        let k = slots.get(link.characterId);
        if (!k) {
          k = [...'ABCD'].find((x) => !g.cast[x]);
          if (!k) return toast('每组最多四位角色');
          slots.set(link.characterId, k);
          const character = im.characters.find((v) => v.id === link.characterId);
          if (!snapshot?.person && !character) return toast('原角色卡已移除');
          g.cast[k] = { person: snapshot?.person ? copy(snapshot.person) : cardIdentity(character) };
          (g.locks ??= {})[k] = { person: true };
        }
        r.actors.push(k);
        const changes = (r.changes[k] = {});
        if (snapshot?.person) {
          for (const part of ['wear', 'pose', 'expression']) if (snapshot[part]) changes[part] = copy(snapshot[part]);
        } else if (!applyParts(changes, link, bank)) return toast('关联档案已移除');
      }
    }
    if (!g.rows.length) return shell.toast('没有可用图片');
    if (slots.size) g.defaultActors = [...slots.values()];
    promoteSharedParts(g);
    if (c.look) g.style = copy(c.look);
    else if (CS.shelf.styleOf(c) && g.rows.length > 1) {
      g.style.name = CS.shelf.styleOf(c);
      g.style.files = g.rows.slice(0, 3).map((r, i) => file(r.base, ['取色', '光影', '质感'][i]));
    }
    // A complete per-image prompt replaces the source caption. Common direction is editable separately.
    const common = c.promptZh || c.promptOriginal || '';
    if (common && g.rows.every((r) => r.note === common)) {
      g.prompt = common;
      for (const r of g.rows) r.note = '';
    }
    enter(g);
  }
  // Materialize the wire plan before leaving the graph. Each shot keeps its own view set.
  function fromMix(m, plan, bank, locks = {}) {
    if (plan.size > 48) return toast('每组最多 48 张');
    const g = group(W.title()),
      [people, attire, poses, styles, scenes] = plan.sets;
    g.prompt = m.prompt;
    const bundle = (ids) => {
      const x = asset(bank[ids?.[0]]);
      if (x && ids.length > 1) x.views = ids.slice(1).map((k) => asset(bank[k]));
      return x;
    };
    const look = (ids) => {
      const refs = ids.map((k) => bank[k]);
      const s = copy(refs[0]?.style || freshStyle());
      s.grade = gradeFor(s);
      s.files = refs.flatMap((x) => x.style?.files || [file(x, '取色')]);
      return s;
    };
    g.style = look(styles[0] || []);
    if (people.length > 4) return toast('编组最多四位角色，请精简人像组');
    people.forEach((ids, i) => (g.cast['ABCD'[i]] = { person: bundle(ids) }));
    g.locks = Object.fromEntries(
      Object.keys(g.cast).map((k) => [k, { person: locks.person, pose: locks.pose, wear: locks.wear }]),
    );
    const count = plan.size || Math.max(1, scenes.length, attire.length, poses.length, people.length, styles.length);
    if (count > 48) return toast('每组最多 48 张');
    for (let i = 0; i < count; i++) {
      const v = plan.item(i),
        k = 'ABCD'[people.indexOf(v.person)];
      const row = shot(null, k ? [k] : []);
      row.title = '画面 ' + pad(i);
      row.scene = bundle(v.scene);
      if (k) row.changes[k] = { wear: bundle(v.wear), pose: bundle(v.pose) };
      if (styles.length > 1) row.style = look(v.style);
      if (plan.size) {
        const recipe = W.compile(m, v, i, bank),
          sample = W.sample(recipe);
        row.title = recipe.name;
        row.note = m.notes?.[JSON.stringify(v)] || '';
        if (sample) row.preview = sample.img;
      }
      g.rows.push(row);
    }
    promoteSharedParts(g);
    g.styleLocked = !!locks.style;
    g.sceneLocked = !!locks.scene;
    enter(g);
  }
  // Opt-in walkthrough, isolated from existing work and never recreated after removal.
  function loadDemo() {
    if (new URLSearchParams(location.search).get('sample') !== 'archive') return;
    const ws = workspace();
    if (!ws.lookDemo) {
      const bank = library(),
        study = group('暗河微光 · 青蓝调');
      study.kind = 'style';
      study.style = {
        ...freshStyle(),
        name: '暗河 · 青蓝',
        files: [file(bank['x-river-0'], '取色'), file(bank['x-river-1'], '光影'), file(bank['x-night-0'], '质感')],
      };
      ws.groups.push(study);
      ws.lookDemo = true;
      A.persist();
    }
    if (ws.archiveDemo) return;
    const bank = library(),
      g = group('西安战国袍 · 城墙光影');
    const init = Date.now();
    g.style = {
      ...freshStyle(),
      name: '暗河 · 青蓝',
      files: [file(bank['x-river-0'], '取色'), file(bank['x-river-1'], '光影')],
    };
    g.rows = ['x-robe-0', 'x-robe-1', 'x-night-0', 'x-night-1'].map((k) => shot(bank[k]));
    g.active = g.cover = g.rows[1].id;
    g.rows.forEach((r, i) => {
      record(g, r, r.base.img, '图库示例', i < 2 ? 1 : 2);
      chosen(r).review = { result: '通过' };
    });
    for (const n of [2, 4]) {
      g.round++;
      const rows = g.rows.slice(0, n),
        w = A.archive(
          g.title,
          rows.map((r) => r.out),
          '定稿',
          '人像摄影/汉服',
          ['战国袍', '夜窗海棠', '示例'],
        );
      w.cover = rows[1].base.img;
      w.model = '图库示例';
      const { workId, ...plan } = g;
      w.draft = { title: g.title, seriesPlan: copy({ ...plan, rows: rows.map(({ out, ...r }) => r) }) };
      CS.hub.storeWork(w, g);
    }
    if (!ws.groups.some((item) => item.example === 'duo')) {
      const other = duo();
      other.updated = init - 1;
      ws.groups.unshift(other);
    }
    g.updated = init;
    ws.groups.unshift(g);
    ws.archiveDemo = true;
    A.persist();
  }
  function withStyle(style, apply = false) {
    const g = apply ? current() : group(style.name + ' · 新组图');
    if (apply && g.styleLocked) return toast('整组风格已锁定');
    if (!apply) g.kind = 'style';
    g.style = copy(style);
    g.style.grade = gradeFor(style);
    if (apply)
      g.rows.forEach((r) => {
        if (r.freezeStyle) {
          delete r.freezeStyle;
          delete r.style;
        }
      });
    g.nextStyle = false;
    enter(g);
    panel = 'style';
    CS.render();
  }
  function fromImages(work, workId) {
    const g = group(work.title);
    g.workId = workId;
    g.rows = work.images.map((img, i) => {
      const row = shot({ id: id(), img, name: work.title + ' · ' + pad(i) });
      record(g, row, img, '原图', 0);
      chosen(row).review = { result: '通过' };
      return row;
    });
    g.cover = g.rows[CS.hub.coverIndex(work)].id;
    enter(g);
  }
  function reopen(work, index, workId) {
    const g = copy(work.draft.seriesPlan);
    g.id = id();
    g.title = work.title + (workId ? '' : ' · 副本');
    delete g.example;
    g.workId = workId;
    if (workId) {
      for (const prior of workspace().groups) if (prior.workId === workId) delete prior.workId;
    }
    if (index != null) g.rows = [g.rows[index]];
    g.rows.forEach((r, i) => {
      delete r.dispatch;
      r.out = copy(work.shots[index ?? i]);
      r.out.id = id();
    });
    enter(g);
  }
  function openOutput(run, o, j) {
    const g = workspace().groups.find((x) => x.id === run.draft.series);
    if (!g) return toast('找不到原组图');
    const r = g.rows.find((x) => x.out === o);
    if (!r) {
      if (g.rows.length >= 48) return toast('组图已满，无法恢复');
      const removed = g.removed?.find((x) => x.out === o);
      if (!removed) return toast('找不到原画面');
      g.rows.push(removed);
      g.removed = g.removed.filter((x) => x !== removed);
      g.active = removed.id;
    } else g.active = r.id;
    o.version = j;
    enter(g, true);
  }
  function board(g) {
    const rows = g.rows.filter((x) => x.out);
    if (!rows.length) return shell.toast('暂无样片，请先试拍或回传');
    rows.forEach((x) => (x.out.recipe.order = g.rows.indexOf(x)));
    focus = {
      id: g.id,
      items: rows.map((x) => x.out),
      active: Math.max(0, rows.indexOf(selected(g))),
      draft: { series: g.id, title: g.title },
    };
    state.desk = 'board';
    CS.render();
  }
  function route(key) {
    const inBoard = state.desk === 'board' && !!focus;
    if (inBoard || state.desk === 'series') {
      if (inBoard) current().active = current().rows.find((r) => r.out === A.current())?.id;
      if (key === 'board') {
        board(current());
        return true;
      }
      focus = null;
      if (key === 'review') {
        screen = 'review';
        filter = '全部';
        CS.light.matrixRequested = false;
        state.desk = 'series';
        CS.render();
        return true;
      }
      if (key === 'wire' && inBoard && !CS.outputIntent) {
        screen = 'edit';
        state.desk = 'series';
        CS.render();
        return true;
      }
    }
    focus = null;
  }
  const popup = shell.openDialog,
    toast = shell.toast;
  const btn = (act, text, cls = '', disabled = false, title = '') =>
    `<button data-sg="${esc(act)}" class="${cls}" ${disabled ? 'disabled' : ''} ${title ? 'title="' + esc(title) + '"' : ''}>${text}</button>`;
  const image = (x, cls = '') =>
    x?.img
      ? `<img ${x.crop !== undefined ? CS.portrait.style(x) : ''} draggable="false" alt="" class="${cls}" src="${esc(x.img)}">`
      : '';
  function identityPanel(person) {
    const pictures = [person, ...(person.views || [])];
    return `<div class="sg-check-identity">${pictures
      .map(
        (x, i) => `<figure>${image(x)}
      <figcaption>${i ? '辅助图' : '身份主图'}</figcaption>
      </figure>`,
      )
      .join('')}</div>`;
  }
  const options = (list, value) =>
    list.map(([k, l]) => `<option value="${esc(k)}"${k === value ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const menu = (field, list, value) =>
    `<select aria-label="${esc(field)}" data-field="${field}">${options(list, value)}</select>`;
  const input = (field, value, label, max = 48) =>
    `<input data-field="${field}" maxlength="${max}" aria-label="${label}" placeholder="${label}" value="${esc(value || '')}">`;
  const area = (field, value, label) =>
    `<textarea data-field="${field}" maxlength="1000" rows="3" aria-label="${label}" placeholder="${label}">${esc(value || '')}</textarea>`;
  const line = (name, actions = '') => `<div class="sg-line"><b>${name}</b>${actions}</div>`;
  const roles = ['取色', '光影', '质感', '笔触', '空间', '构图'];
  function render(root) {
    const ws = workspace(),
      g = current(),
      bank = library();
    if (!g.rows.some((r) => picks.has(r.id))) picks.clear();
    root.classList.add('sg', 'page-canvas');
    const q = (s) => root.querySelector(s);
    let busy = false;
    const affected = () => (picks.size ? g.rows.filter((x) => picks.has(x.id)) : [selected(g)].filter(Boolean));
    const save = () => {
      g.updated = Date.now();
      syncDraft();
      A.persist();
    };
    const item = (key) => bank[key];
    function media(x) {
      return `<button draggable="true" data-src="${esc(x.id)}" data-sg="source:${esc(x.id)}" title="${esc(x.name)}">${image(x)}<span>${esc(x.name)}</span></button>`;
    }
    function toolsFor(type, label) {
      return `<div class="sg-asset-tools">${btn('createAsset:' + type, '＋ 新建' + label, 'link')}${btn('importAsset:' + type, '导入', 'link')}</div>`;
    }
    function rail() {
      if (left === 'cards')
        return (
          `<div class="sg-asset-tools">${btn('browseCards', '分类选角', 'link')}${btn('createAsset:person', '＋ 新建', 'link')}${btn('importAsset:person', '导入', 'link')}</div>` +
          im.characters
            .map((c, i) => {
              const person = cardIdentity(c);
              const assigned = Object.keys(g.cast).filter((k) => g.cast[k].person?.id === person.id);
              const inspect = assigned.find((k) => g.locks?.[k]?.person);
              const action = inspect ? 'inspectCast:' + inspect + ':group' : 'bindCard:' + i;
              return `<section>${line(esc(person.name), btn(action, inspect ? '查看' : '绑定', 'link'))}
        <div class="sg-pics">${[person, ...person.views].map((x, j) => `<button draggable="true" data-card-index="${i}" data-sg="${action}">${image(x)}<span>${j ? '辅助图' : '身份主图'}</span></button>`).join('')}</div>
        <small>${assigned.length ? '整组 · 角色 ' + esc(assigned.join('、')) : esc(c.baseAccepted ? '定妆已确认' : '定妆待确认')}</small></section>`;
            })
            .join('')
        );

      if (left === 'posts')
        return (
          '<div class="sg-import">' +
          btn('picker', '统一选图', 'link') +
          '</div>' +
          CS.shelf
            .posts()
            .filter((c) => c.media?.length && bank[c.id + '-0'])
            .map(
              (c) => `<section>
        ${line(esc(c.title), btn('map:' + c.id, '＋ 整组', 'link'))}
        <div class="sg-pics">${c.media
          .map((_, i) => item(c.id + '-' + i))
          .filter(Boolean)
          .map(media)
          .join('')}</div>
        <div class="sg-info">${c.media.length} 张${btn('tone:' + c.id, '取风格', 'link')}</div></section>`,
            )
            .join('')
        );
      if (left === 'looks')
        return im.styles
          .map(
            (s, i) =>
              `<section>${line(esc(s.name) + (s.family ? ' · V' + s.edition : ''), btn('use:' + i, '套用', 'link'))}<div class="sg-pics">${s.files.map((x, j) => `<button data-sg="use:${i}">${image(x)}<span>${esc(x.role)}</span></button>`).join('')}</div></section>`,
          )
          .join('');
      const categories = { wear: '服装', pose: '白模', scene: '场景', person: '人像' };
      return `<section><div class="sg-kind">${Object.entries(categories)
        .map(([key, name]) => btn('kind:' + key, name, kind === key ? 'on' : ''))
        .join('')}</div>
        ${['wear', 'pose'].includes(kind) ? toolsFor(kind, categories[kind]) : '<label class="sg-file">＋ 导入图片<input hidden type="file" multiple accept="image/*" data-upload="material"></label>'}
        ${['pose', 'wear'].includes(kind) ? btn('browse:' + kind, '分类选材', 'at-rail-open') : ''}
        <div class="sg-pics">${(['pose', 'wear'].includes(kind)
          ? CS.atlas.records(kind, bank).map((r) => CS.atlas.preferred(r, r.files))
          : Object.values(bank)
              .filter((x) => x.kind === kind && !x.snapshotOf && !x.transient)
              .sort((a, b) => Number(!!b.custom) - Number(!!a.custom))
        )
          .map(media)
          .join('')}</div></section>`;
    }
    function card(r) {
      const i = g.rows.indexOf(r),
        v = chosen(r),
        label = status(g, r);
      const planning = !v;
      const composition = r.base || r.scene || (r.preview && { img: r.preview });
      const portraits =
        planning &&
        r.actors.length > 0 &&
        composition &&
        (r.actors.length > 1 || r.actors.some((k) => castFor(g, r, k).wear));
      const visual = planning ? composition : v;
      const preview = visual
        ? image(visual)
        : r.actors.length > 1
          ? `<div class="sg-split">${r.actors.map((k) => `<div>${image(castFor(g, r, k).person)}<b>${k}</b></div>`).join('')}</div>`
          : image(castFor(g, r, r.actors[0]).person) || '<span class="sg-empty">＋ 参考图</span>';
      const people = portraits
        ? r.actors
            .map((k) => {
              const role = castFor(g, r, k);
              return `<span class="sg-person" data-drop="role:${k}" title="${esc([k, role.person?.name, role.wear?.name, role.expression].filter(Boolean).join(' · '))}"><b>${k}</b>${image(role.person)}${r.actors.length < 3 ? image(role.wear) : ''}</span>`;
            })
            .join('')
        : '';
      return `<article class="sg-card" tabindex="0" draggable="true" data-row="${r.id}" data-drop="row" data-sg="select:${r.id}"
          data-studio-node-id="img:${g.id}:shot-${r.id}" aria-current="${selected(g) === r}" data-picked="${picks.has(r.id)}">
        <div class="sg-photo ${!planning && ['站位预演', '配方校样'].includes(v?.origin) ? 'sg-duo' : ''}">${preview}
          ${btn('pick:' + r.id, picks.has(r.id) ? '✓' : pad(i), 'sg-num')}<span class="sg-badge" data-status="${label}">${label}</span>
          <div class="sg-over">${g.cover === r.id ? '★ ' : ''}${people || esc(r.actors.join(' · ') || (r.noPeople ? '无人' : '自由'))}
            ${people ? '' : `<span>${!planning ? 'v' + (r.out.version + 1) + ' · ' + esc(v.origin) : composition ? '构图参考' : '排镜'}</span>`}</div>
        </div><div class="sg-caption"><b>${esc(r.title)}</b>${btn('copy:' + r.id, '＋', 'sg-copy', false, '同风格续作')}</div></article>`;
    }
    function gallery() {
      const rows = g.rows.filter((r) => filter === '全部' || status(g, r) === filter);
      if (!rows.length)
        return `<div class="sg-blank">${g.rows.length ? '没有符合条件的图片' : '还没有画面'}${g.rows.length ? btn('all', '查看全部') : btn('new', '＋ 添加画面', 'primary')}</div>`;
      if (axis === '顺序') return `<div class="sg-grid">${rows.map(card).join('')}</div>`;
      const label = (r) =>
        axis === '人物'
          ? r.actors.map((k) => castFor(g, r, k).person?.name || k).join(' + ') || '无绑定'
          : axis === '风格'
            ? styleFor(g, r)?.name || '无风格'
            : axis === '场景'
              ? r.scene?.name || r.base?.group || '未指定'
              : r.actors
                  .map((k) => castFor(g, r, k).wear?.name)
                  .filter(Boolean)
                  .join(' / ') || '未指定';
      const column = (r) =>
        axis === '场景' ? r.actors.join(' + ') || '无绑定' : r.scene?.name || r.base?.group || '未指定';
      const shown = g.rows;
      const cols = [...new Set(shown.map(column))],
        keys = [...new Set(shown.map(label))];
      return `<div class="sg-matrix" style="--n:${cols.length}"><b>${axis} / ${axis === '场景' ? '人物' : '场景'}</b>${cols.map((k) => `<b>${esc(k)}</b>`).join('')}
        ${keys
          .map(
            (k) =>
              `<strong>${esc(k)}</strong>` +
              cols
                .map((c) => {
                  const group = shown.filter((r) => label(r) === k && column(r) === c);
                  const visible = group.filter((r) => rows.includes(r));
                  return `<div>${visible.map(card).join('') || (group.length ? '已筛除' : '未排镜')}</div>`;
                })
                .join(''),
          )
          .join('')}</div>`;
    }

    const frozen = (k, t) => locked(g, panel === 'group' ? null : selected(g), k, t);
    const lockBtn = (k, t) => CS.atlas.lock(frozen(k, t), `data-sg="lock:${k}:${t}"`);
    function bindings(r, shared) {
      const keys = Object.keys(g.cast);
      const pick = (k, t, label) => {
        const source = shared ? g.cast[k] : castFor(g, r, k),
          x = source[t];
        const custom = !shared && Object.hasOwn(r.changes[k] || {}, t);
        const variants = shared
          ? g.rows.filter((row) => row.actors.includes(k) && row.changes[k]?.[t]).map((row) => row.changes[k][t])
          : [];
        const preview = x || variants[0];
        const description = x
          ? x.name + (x.views?.length && t === 'wear' ? ' +' + x.views.length : '')
          : variants.length
            ? '逐张设置 · ' + variants.length + ' 张'
            : t === 'person'
              ? '选择' + label
              : '自由发挥';
        return `<div class="sg-bind" data-drop="bind:${k}:${t}">${t === 'person' && x ? btn('inspectCast:' + k, image(x), 'sg-identity', false, '核对身份参考') : image(preview)}<small>${label}</small>
        <button class="sg-visual" data-sg="visual:${k}:${t}" ${frozen(k, t) ? 'disabled' : ''} title="${esc(variants.length ? variants.map((v) => v.name).join('、') : description)}">${esc(description)}</button>
        ${x && t !== 'person' && !frozen(k, t) ? btn('similar:' + k + ':' + t, '同类', 'link', false, '同类替换') : ''}${x && t !== 'person' && !frozen(k, t) ? btn('clearPart:' + k + ':' + t, '×', 'link', false, '移除' + label) : ''}${lockBtn(k, t)}
        ${custom && !frozen(k, t) ? btn('inherit:' + k + ':' + t, '↶', 'link', false, '恢复整组设定') : ''}</div>`;
      };
      const list = shared ? keys : r.actors;
      return `<div class="sg-cast">${line(
        shared ? '整组角色' : '出场人物',
        shared
          ? btn('actor', '＋ 新角色', 'link', keys.length >= 4)
          : btn('swap', '交换站位', 'link', list.length < 2),
      )}
        ${
          !shared
            ? `<div class="sg-chips">${keys.map((k) => btn('toggle:' + k, k, list.includes(k) ? 'on' : '')).join('')}
        ${btn('none', '无人', r.noPeople ? 'on' : '')}${btn('cast', '管理', 'link')}</div>`
            : ''
        }
        ${shared && keys.length && g.rows.length ? line('<small>跳过无人画面</small>', btn('ensemble', picks.size ? '选中同框' : '整组同框', 'primary')) : ''}
        ${list
          .map(
            (
              k,
              i,
            ) => `<div class="sg-role">${line('角色 ' + k, shared ? btn('removeActor:' + k, '移除', 'link') : `<small>${list.length === 1 ? '主体' : list.length === 2 ? ['左侧', '右侧'][i] : '位置 ' + (i + 1)}</small>`)}
          ${pick(k, 'person', '身份')}${pick(k, 'wear', '服装')}${pick(k, 'pose', '姿势')}
          <div class="sg-bind"><small>表情</small>${menu(
            'expression:' + k,
            [
              ...(!shared ? [['inherit', '沿用整组 · ' + (g.cast[k].expression || '按描述')]] : []),
              ['', '按描述'],
              ...Object.keys(expressions).map((x) => [x, x]),
            ],
            shared ? g.cast[k].expression || '' : (r.changes[k]?.expression ?? 'inherit'),
          ).replace(
            '<select',
            frozen(k, 'expression') ? '<select disabled' : '<select',
          )}${lockBtn(k, 'expression')}</div></div>`,
          )
          .join('')}
        </div>`;
    }
    function inspector(r) {
      const s = g.style,
        v = chosen(r);
      if (panel === 'style')
        return `<section data-drop="style">${line('整组风格', CS.atlas.lock(g.styleLocked, 'data-sg="lockStyle"') + btn('styles', '风格库', 'link'))}
        ${input('lookName', s.name, '风格名称')}
        ${menu('medium', [['', '画风 · 按参考'], ...Object.keys(treatments).map((t) => [t, t])], s.medium || '')}<div class="sg-swatches">${(s.swatches || []).map((x) => `<i style="background:${/^#[a-f0-9]{6}$/i.test(x) ? x : 'transparent'}"></i>`).join('')}</div>
        ${s.files
          .map(
            (f, i) =>
              `<div class="sg-bind">${image(f)}${menu(
                'purpose:' + i,
                roles.map((k) => [k, k]),
                f.role,
              )}${btn('delRef:' + i, '×', 'link')}</div>`,
          )
          .join('')}
        <div class="sg-drop" data-drop="style">＋ 拖入风格参考</div>
        ${line('影响强度', '<output>' + s.grade.mix + '%</output>')}<input type="range" aria-label="风格强度" min="0" max="100" data-field="strength" value="${s.grade.mix}">
        ${area('direction', s.prompt, '风格描述')}${line(btn('saveLook', '存为风格', 'primary', !s.files.length), btn('freeze', g.nextStyle ? '恢复共用' : '仅续作用', g.nextStyle ? 'on' : '', !g.rows.some((x) => x.out), '保留已生成图片的原风格'))}
        <small>本地预览取色、对比与颗粒。笔触和空间写入配方。</small></section>`;
      if (panel === 'group' || !r)
        return `<section>${line(
          '共同要求',
          menu(
            'ratio',
            ['2:3', '3:4', '1:1', '16:9', '9:16'].map((x) => [x, x]),
            g.ratio,
          ),
        )}
        ${area('prompt', g.prompt, '共用提示词')}${bindings(null, true)}
        ${r ? `${line('画面 ' + pad(g.rows.indexOf(r)) + ' · 提示词', btn('copyPrompt', '复制', 'link'))}<div class="sg-live" data-live-prompt>${esc(compile(g, r).text)}</div>` : ''}</section>`;
      if (screen === 'review')
        return `<section>${line('第 ' + pad(g.rows.indexOf(r)) + ' 张', btn('focus', '放大查看', 'link', !v))}
        <h3>${esc(r.title)}</h3><small>${v ? esc(v.origin) + ' · 批次 ' + v.round : '暂无成图'}　${status(g, r)}</small>
        ${
          v
            ? `<div class="sg-chips">${['通过', '局修', '重做', '待审'].map((k) => btn('mark:' + k, k, status(g, r) === k ? 'on' : '', changed(g, r))).join('')}</div>
          ${area('reviewNote', v.review?.note, '审片意见')}
          ${line('版本 · ' + r.out.versions.length, btn('retry', changed(g, r) ? '更新本张' : '定向修改', 'link'))}
          <div class="sg-versions">${CS.light.versions(r.out)}</div><div class="img-parts"></div>`
            : ''
        }
        ${line(v ? '本版参考' : '构图与身份', btn('recipe', '看配方', 'link'))}
        <div class="sg-references">${(
          v?.recipe?.refs || [r.base, ...r.actors.map((k) => castFor(g, r, k).person), r.scene]
        )
          .filter(Boolean)
          .map((x) => image(x))
          .join('')}</div>
        <p>${esc(v?.recipe?.note ?? (r.note || g.prompt))}</p>
        ${line(btn('edit', '修改本张'), btn('cover', g.cover === r.id ? '★ 封面' : '设为封面', '', !v))}
        ${line('<label class="sg-file">回传本张<input type="file" data-upload="return" hidden accept="image/*"></label>', btn('viewer', '独立窗口', '', !v))}
        ${line(btn('copy:' + r.id, '同风格续作', 'link'), btn('packOne', '本张任务', 'link'))}</section>`;
      const scenes = Object.values(bank).filter((x) => !x.transient && (x.kind === 'scene' || x.kind === 'photo'));
      return `<section>${line(picks.size ? '批量 · ' + picks.size + ' 张' : '画面 ' + pad(g.rows.indexOf(r)), btn('recipe', '看配方', 'link'))}
        ${v && !changed(g, r) ? `<div class="sg-chips ws-inline-grade">${['通过', '局修', '重做', '待审'].map((result) => btn('mark:' + result, result, status(g, r) === result ? 'on' : '')).join('')}</div>` : ''}
        ${input('title', r.title, '画面名称')}
        ${changed(g, r) ? '<div class="sg-delta">' + esc(differences(r).join('、')) + ' 有变动' + (reusable(g, r) >= 0 ? ' · 可恢复 v' + (reusable(g, r) + 1) : '') + '</div>' : ''}
        ${v?.review?.note ? line('审片意见', btn('adopt', '加入要求', 'link')) + '<p>' + esc(v.review.note) + '</p>' : ''}
        ${area('note', r.note, '本张动作、表情、道具与构图')}
        ${line('背景', CS.atlas.lock(g.sceneLocked, 'data-sg="lockScene"') + btn('removeBase', '清除构图', 'link', !r.base || g.sceneLocked))}
        <div class="sg-bind" data-drop="scene">${image(r.scene || r.base)}${menu('scene', [['', '沿用画面'], ...scenes.map((x) => [x.id, x.name])], r.scene?.id || '')}</div>
        ${line('本张风格')}${menu('localStyle', [['default', '沿用整组'], ['none', '清除风格'], ...im.styles.map((s) => [s.id, s.name]), ...(r.style && !im.styles.some((s) => s.id === r.style.id) ? [[r.style.id, r.style.name + ' · 已固定']] : [])], r.style === undefined ? 'default' : r.style?.id || 'none')}
        ${bindings(r, false)}
        ${line('本张提示词', btn('copyPrompt', '复制', 'link'))}<div class="sg-live" data-live-prompt>${esc(compile(g, r).text)}</div>
        ${line(btn('copy:' + r.id, '同风格续作'), btn('delete', '移出组图', 'link'))}
        </section>`;
    }
    function draw(scroll = false) {
      const r = selected(g),
        review = screen === 'review',
        n = g.rows.length;
      if (!n && panel === 'shot') panel = 'group';
      const pos = ['.sg-assets', '.sg-center', '.sg-inspector'].map((s) => q(s)?.scrollTop || 0);
      const dirty = g.rows.filter((x) => pending(g, x)).length,
        approved = g.rows.filter((x) => status(g, x) === '通过').length;
      const states = ['全部', '待生成', '待审', '通过', '局修', '重做', '需复核'];
      root.innerHTML = `<header class="sg-head">
        ${menu(
          'groups',
          ws.groups.map((x) => [x.id, x.title]),
          g.id,
        )}${btn('rename', '改名', 'link')}${btn('blank', '＋ 新组')}
        <div class="sg-tabs">${btn('edit', '组图编排', review ? '' : 'on')}${btn('review', '审片 ' + approved + '/' + n, review ? 'on' : '')}</div>
        <span class="sg-spacer"></span>${review ? '<label class="sg-file">批量回传<input data-upload="batch" type="file" multiple hidden accept="image/*"></label>' : ''}${btn('pack', 'AI 任务', '', !n)}${btn('board', '成品画板', '', !g.rows.some((x) => x.out))}${CS.hub.byId(g.workId) ? btn('versions', '查看版本', 'link') : ''}${btn('archive', '选片与定稿', 'primary', !g.rows.some((x) => x.out))}
        </header><div class="sg-main">
        <aside class="sg-left"><div class="sg-tabs">${[
          ['cards', '角色卡'],
          ['posts', '参考图'],
          ['assets', '素材'],
          ['looks', '风格'],
        ]
          .map(([k, l]) => btn('left:' + k, l, left === k ? 'on' : ''))
          .join('')}</div>
        <div class="sg-assets">${rail()}</div></aside>
        <main><div class="sg-strip">
        <div class="sg-style" data-sg="style" data-drop="style" tabindex="0">${g.style.files
          .slice(0, 3)
          .map((x) => image(x))
          .join(
            '',
          )}<div><small>${g.style.files.length ? '共用风格 · ' + g.style.grade.mix + '%' : '共用风格'}</small><b>${g.style.files.length || g.style.prompt ? esc(g.style.name) : '选择风格'}　›</b></div></div>
        <div class="sg-people" data-sg="cast" data-drop="cast">${Object.entries(g.cast)
          .map(([k, v]) => `<span>${image(v.person)}<em>${k}</em></span>`)
          .join('')}${btn('cast', '＋ 角色', 'link')}</div>
        <span class="sg-spacer"></span>${btn('smart', '智能匹配', '', !n || !Object.keys(g.cast).length)}${btn('picker', '选图')}${btn('new', '＋ 加画面', '', n >= 48)}</div>
        <div class="sg-toolbar"><b>${review ? '组图审片' : '画面顺序'} · ${n}</b>
          ${
            review
              ? menu(
                  'filter',
                  states.map((k) => [
                    k,
                    k + (k === '全部' ? '' : ' ' + g.rows.filter((x) => status(g, x) === k).length),
                  ]),
                  filter,
                )
              : '<small>拖动排序</small>'
          }
          <span class="sg-spacer"></span>${
            review
              ? menu(
                  'axis',
                  ['顺序', '人物', '服装', '场景', '风格'].map((k) => [k, k === '顺序' ? '拍摄顺序' : k + '矩阵']),
                  axis,
                )
              : btn('group', '共同设定', 'link')
          }
          ${btn('selectAll', picks.size ? '取消选择' : '多选', 'link', !n)}
        </div>
        <div class="sg-center" data-drop="append">${gallery()}</div>
        ${picks.size ? `<div class="sg-bulk">已选 ${picks.size} ${btn('mark:通过', '通过')}${btn('mark:重做', '重做')}${btn('download', '导出')}${btn('delete', '移出')}${btn('clear', '×')}</div>` : ''}
        <footer><div><strong>${approved} / ${n} 通过</strong><small>${dirty} 待处理 · ${n - dirty} 沿用 · 本地样片</small></div>
          <span class="sg-spacer"></span>${btn('preflight', '派发检查', 'link', !n)}${btn('trial', picks.size ? '试选中' : '试拍本张', '', !n)}
          ${dirty ? btn('run', g.round ? '续拍 ' + dirty + ' 张' : '整组试样', 'primary') : btn('more', '同风格续作', 'primary', !n)}</footer></main>
        <aside class="sg-right"><div class="sg-tabs">${[
          ['shot', review ? '审片' : '本张'],
          ['group', '整组'],
          ['style', '风格'],
        ]
          .map(([k, l]) => btn(k, l, panel === k ? 'on' : '', k === 'shot' && !n))
          .join('')}</div>
          <div class="sg-inspector">${inspector(r)}</div></aside></div>`;
      ['.sg-assets', '.sg-center', '.sg-inspector'].forEach((s, i) => (q(s).scrollTop = pos[i]));
      if (g.styleLocked)
        root
          .querySelectorAll(
            '[data-field="localStyle"],.sg-inspector [data-drop=style] :is(input,textarea,select,[data-sg^=delRef],[data-sg=freeze])',
          )
          .forEach((el) => (el.disabled = true));
      if (g.sceneLocked && q('[data-field=scene]')) q('[data-field=scene]').disabled = true;
      if (!r) state.selection = null;
      if (r && screen === 'edit' && panel === 'group') {
        root.querySelectorAll('.sg-role [data-drop^="bind:"]').forEach((el) => {
          const [, key, field] = el.dataset.drop.split(':');
          const count = g.rows.filter(
            (row) => row.actors.includes(key) && Object.hasOwn(row.changes[key] || {}, field),
          ).length;
          if (count && g.cast[key][field])
            el.querySelector('button.sg-visual').title += ' · ' + count + ' 张单独设置';
        });
      }
      if (r) {
        if (r.out) CS.imageLinks.mount(root, chosen(r).recipe || r.out.recipe);
        state.selection = {
          studio: 'image',
          spaceId: A.space(),
          nodeId: 'img:' + g.id + ':shot-' + r.id,
          role: 'series',
          assetId: r.out?.id || r.base?.id,
          version: r.out?.version,
          bindings: screen === 'review' && r.out ? CS.imageLinks.shot(r.out) : compile(g, r).bindings,
          locks: {
            roles: copy(g.locks || {}),
            frame: copy(r.locks || {}),
            style: !!g.styleLocked,
            scene: !!g.sceneLocked,
          },
        };
        if (r.out) CS.light.publish(r.out);
        if (scroll) q('.sg-card[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      shell.renderCrumb();
    }
    function show(name) {
      panel = name;
      draw();
      q('.sg-inspector').scrollTop = 0;
    }
    function update(scroll = false) {
      save();
      draw(scroll);
    }
    function active(row) {
      g.active = row?.id;
      panel = 'shot';
      if (row && !picks.has(row.id)) picks.clear();
      update(true);
      q('.sg-inspector').scrollTop = 0;
    }
    function append(rows) {
      const first = g.rows[0];
      if (
        g.rows.length === 1 &&
        first.starter &&
        !first.base &&
        !first.out &&
        !first.scene &&
        !first.note &&
        !first.dispatch &&
        first.title === '新画面' &&
        rows[0]?.base &&
        rows.length <= 48
      ) {
        const next = rows[0];
        Object.assign(next, {
          actors: first.actors,
          changes: first.changes,
          noPeople: first.noPeople,
          style: first.style,
        });
        g.rows.shift();
      }
      if (rows.length + g.rows.length > 48) return toast('每组最多 48 张');
      if (!rows.length) return;
      picks.clear();
      screen = 'edit';
      filter = '全部';
      axis = '顺序';
      for (const row of rows)
        if (!row.noPeople && !row.actors.length && g.defaultActors?.length)
          row.actors = g.defaultActors.filter((k) => g.cast[k]);
      g.rows.push(...rows);
      active(rows[0]);
    }
    function extend(r) {
      const refs = CS.shelf
        .posts()
        .flatMap((c) => c.media?.map((_, i) => bank[c.id + '-' + i]) || [])
        .filter((x) => x && !g.rows.some((y) => y.base?.img === x.img));
      const chosenRefs = new Set();
      const style = g.nextStyle ? g.style : styleFor(g, r);
      popup({
        title: '同风格续作 · ' + (style?.name || '沿用本张'),
        wide: true,
        body: `<div class="sg-next"><p>${g.nextStyle ? '采用当前整组风格' : '沿用本张风格'} · 保留 ${esc(r.title)} 的角色与服装</p><div>${refs.map((x, i) => `<button data-more="${i}" aria-pressed="false">${image(x)}<span>${esc(x.name)}</span></button>`).join('')}</div></div>`,
        foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button id="sgClone" class="btn btn-secondary">复制本张</button><button class="btn btn-primary" disabled id="sgAppend">追加</button>',
        onMount(body, f) {
          const add = f.querySelector('#sgAppend');
          body.querySelectorAll('[data-more]').forEach(
            (el) =>
              (el.onclick = () => {
                const x = refs[+el.dataset.more];
                if (chosenRefs.has(x)) chosenRefs.delete(x);
                else chosenRefs.add(x);
                el.setAttribute('aria-pressed', chosenRefs.has(x));
                add.disabled = !chosenRefs.size;
                add.textContent = '追加 ' + chosenRefs.size + ' 张';
              }),
          );
          function finish(list) {
            if (g.rows.length + list.length > 48) return toast('每组最多 48 张');
            const { out, dispatch, freezeStyle, ...rest } = r;
            shell.closeDialog();
            append(
              list.map((x) => ({
                ...copy(rest),
                id: id(),
                style: copy(style),
                base: copy(x ? asset(x) : r.base),
                note: x ? x.note || '' : r.note,
                title: x?.name || r.title + ' · 续作',
              })),
            );
          }
          f.querySelector('#sgClone').onclick = () => finish([null]);
          add.onclick = () => finish([...chosenRefs]);
        },
      });
    }
    function place(x) {
      if (!x) return toast('找不到素材');
      const keys = Object.keys(g.cast).filter((k) => g.cast[k].person);
      if (!keys.length) {
        left = 'cards';
        show('group');
        return toast('先添加角色');
      }
      const field = x.kind;
      const target = affected();
      const local = target.length && (picks.size || panel === 'shot');
      let scope = local ? 'local' : 'group';
      popup({
        title: field === 'wear' ? '分配服装' : '分配白模',
        body: `<div class="assign-asset"><div class="assign-preview">${image(x)}<b>${esc(x.name)}</b></div>
        <div class="pm-chips"><button data-range="group">整组</button>${target.length ? `<button data-range="local">${picks.size ? '选中 ' + target.length + ' 张' : '仅本张'}</button>` : ''}</div>
        <div class="assign-people"></div></div>`,
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button>',
        onMount(body) {
          const paint = () => {
            body.querySelectorAll('[data-range]').forEach((el) => {
              el.setAttribute('aria-pressed', el.dataset.range === scope);
              el.onclick = () => {
                scope = el.dataset.range;
                paint();
              };
            });
            body.querySelector('.assign-people').innerHTML = keys
              .map((k) => {
                const subject = target.find((r) => r.actors.includes(k) && !locked(g, r, k, field));
                const role = scope === 'local' && subject ? castFor(g, subject, k) : g.cast[k];
                const count =
                  scope === 'local'
                    ? target.filter((r) => r.actors.includes(k) && !locked(g, r, k, field)).length
                    : g.rows.filter((r) => r.actors.includes(k) && !Object.hasOwn(r.changes[k] || {}, field)).length;
                return `<button data-assign="${k}" ${locked(g, null, k, field) || (scope === 'local' && !subject) ? 'disabled' : ''}>${image(role.person)}<span><b>${k} · ${esc(role.person?.name || '未绑定')}</b><small>${esc(role[field]?.name || '未设置')}</small></span><small>${locked(g, null, k, field) ? '已锁定' : scope === 'group' && !count ? '后续画面' : count + ' 张'}</small></button>`;
              })
              .join('');
            body.querySelectorAll('[data-assign]').forEach(
              (el) =>
                (el.onclick = () => {
                  panel = scope === 'group' ? 'group' : 'shot';
                  screen = 'edit';
                  filter = '全部';
                  bind(el.dataset.assign, field, x);
                  shell.closeDialog();
                  update();
                  q(`[data-drop="bind:${el.dataset.assign}:${field}"]`)?.scrollIntoView({ block: 'nearest' });
                }),
            );
          };
          paint();
        },
      });
    }
    function assign(x, r) {
      if (!x || !r) return;
      const k = r.actors[0];
      if (g.sceneLocked && ['scene', 'photo'].includes(x.kind)) return toast('背景已锁定');
      if (x.kind === 'scene') r.scene = asset(x);
      else if (x.kind === 'photo') {
        r.base = asset(x);
        r.title = x.name;
        r.note = x.note || '';
      } else if (['person', 'pose', 'wear'].includes(x.kind)) {
        if (!k && x.kind === 'person') {
          const key = Object.keys(g.cast).find((k) => sameIdentity(g.cast[k].person, x)) || addActor(x);
          if (key) {
            r.actors = [key];
            r.noPeople = false;
          }
        } else if (!k) return toast('先指定出场人物');
        else if (r.actors.length > 1) return toast('拖到右侧对应角色的槽位');
        else if (!locked(g, r, k, x.kind)) (r.changes[k] ??= {})[x.kind] = asset(x);
        else toast('已锁定');
      }
    }
    function addActor(x) {
      const k = 'ABCD'.split('').find((n) => !g.cast[n]);
      if (!k) {
        toast('每组最多四位角色');
        return;
      }
      g.cast[k] = { person: asset(x) };
      return k;
    }
    function bind(k, t, x) {
      if (frozen(k, t)) return toast('已锁定，先解锁再替换');
      if (panel === 'group') {
        g.cast[k][t] = asset(x);
        if (t === 'person' && x?.cardId) ((g.locks ??= {})[k] ??= {}).person = true;
      } else
        for (const row of affected())
          if (row.actors.includes(k) && !locked(g, row, k, t)) (row.changes[k] ??= {})[t] = asset(x);
    }
    function toggleLock(k, t) {
      if (panel !== 'group' && locked(g, null, k, t)) return toast('请在整组设定中解锁');
      const value = !frozen(k, t);
      for (const target of panel === 'group' ? [g] : affected()) {
        if (target !== g && !target.actors.includes(k)) continue;
        ((target.locks ??= {})[k] ??= {})[t] = value;
        if (target !== g && value && !Object.hasOwn(target.changes[k] || {}, t)) {
          (target.changes[k] ??= {})[t] = copy(g.cast[k][t] ?? (t === 'expression' ? '' : null));
          ((target.pinned ??= {})[k] ??= {})[t] = true;
        }
        if (target !== g && !value && target.pinned?.[k]?.[t]) {
          if (
            JSON.stringify(target.changes[k][t]) === JSON.stringify(g.cast[k][t] ?? (t === 'expression' ? '' : null))
          )
            delete target.changes[k][t];
          delete target.pinned[k][t];
        }
      }
      update();
    }
    const matchText = (r) =>
      [r?.title, r?.note, r?.base?.group, r?.base?.name, r?.scene?.name, g.prompt, g.title].filter(Boolean).join(' ');
    function smart() {
      const rows = picks.size ? affected() : g.rows;
      const entries = rows.flatMap((row) =>
        row.actors.flatMap((k) =>
          ['wear', 'pose'].map((kind) => ({
            row,
            k,
            kind,
            locked: locked(g, row, k, kind),
            current: castFor(g, row, k)[kind],
            name:
              pad(g.rows.indexOf(row)) + ' · ' + row.title + ' / ' + k + ' · ' + (kind === 'wear' ? '服装' : '白模'),
            text: matchText(row),
          })),
        ),
      );
      CS.atlas.match(entries, bank, (edits) => {
        for (const [{ row, k, kind }, file] of edits)
          if (!locked(g, row, k, kind)) (row.changes[k] ??= {})[kind] = asset(file);
        screen = 'edit';
        filter = '全部';
        panel = 'shot';
        active(edits[0][0].row);
        toast('已匹配 ' + new Set(edits.map(([e]) => e.row)).size + ' 张');
      });
    }
    async function palette(s) {
      const files = s.files.filter((f) => f.role === '取色');
      if (!files.length) {
        s.swatches = [];
        return;
      }
      const colors = await Promise.all(files.map((f) => E.palette(f.img)));
      s.swatches = colors[0].map(
        (_, i) =>
          '#' +
          [1, 3, 5]
            .map((j) =>
              Math.round(colors.reduce((n, a) => n + parseInt(a[i].slice(j, j + 2), 16), 0) / colors.length)
                .toString(16)
                .padStart(2, '0'),
            )
            .join(''),
      );
    }
    async function touchStyle() {
      const s = g.style;
      s.id = id();
      try {
        await palette(s);
      } catch {
        toast('参考图取色失败');
      }
      save();
      show('style');
    }
    async function addRefs(rows) {
      if (g.styleLocked) return toast('整组风格已锁定');
      rows = rows.filter((x) => x && !g.style.files.some((f) => f.img === x.img));
      if (!rows.length) return toast('已在风格参考中');
      if (g.style.files.length + rows.length > 12) return toast('最多 12 张风格参考');
      for (const x of rows)
        if (x && !g.style.files.some((f) => x.img === f.img))
          g.style.files.push(file(x, roles[g.style.files.length % 3]));
      await touchStyle();
    }

    // Compare the current shot with its selected version before sending any external tasks.
    function differences(r, forExport = false) {
      const v = chosen(r);
      const prior = forExport && r.dispatch?.exported ? r.dispatch : null;
      if (!prior && !v?.key) return ['新画面'];
      if (prior ? prior.key === keyFor(g, r) : !changed(g, r)) return [];
      const before = JSON.parse(prior?.key || v.key),
        after = JSON.parse(keyFor(g, r)),
        result = [];
      ['构图', '本张要求', '出场', '整组要求', '画幅', '场景', '风格'].forEach((label, i) => {
        if (
          i === 6 && !prior
            ? sameLook(v.recipe?.style, styleFor(g, r))
            : JSON.stringify(before[i]) === JSON.stringify(after[i])
        )
          return;
        result.push(label);
      });
      const was = before[7],
        now = after[7];
      if (was.map((x) => x[0]).join() !== now.map((x) => x[0]).join()) result.push('出场 / 站位');
      for (const person of now) {
        const old = was.find((x) => x[0] === person[0]);
        if (!old) continue;
        ['身份', '服装', '姿势', '表情'].forEach((name, i) => {
          if (JSON.stringify(person[i + 1]) !== JSON.stringify(old[i + 1])) result.push(person[0] + ' · ' + name);
        });
      }
      return [...new Set(result)];
    }
    function preflight() {
      const rows = picks.size ? affected() : g.rows;
      const seen = new Map(),
        duplicates = [],
        tasks = [],
        restore = [];
      const info = rows.map((r) => {
        const index = pad(g.rows.indexOf(r)),
          delta = differences(r, true),
          error = validate(g, [r]),
          v = chosen(r);
        const key = keyFor(g, r),
          other = seen.get(key);
        const old = reusable(g, r),
          again = r.dispatch?.key === key && r.dispatch.exported;
        if (!other) seen.set(key, index);
        const rejected = ['重做', '局修'].includes(status(g, r));
        let reason = error,
          action = '检查';
        if (!error) {
          if (other) {
            duplicates.push(r);
            action = '同配方';
            reason = '与 ' + other + ' 相同';
          } else if (changed(g, r) && old >= 0) {
            restore.push(r);
            action = '可复用';
            reason = '已有 v' + (old + 1);
          } else if (rejected) {
            action = '待修改';
            reason = v.review.note || '先明确修订要求';
          } else if (
            v &&
            !changed(g, r) &&
            ['图库示例', '原帖示例', '原图'].includes(v.origin) &&
            status(g, r) === '通过'
          ) {
            action = '已选用';
            reason = '保留现有原图';
          } else if (v && !changed(g, r) && v.origin.includes('回传')) {
            action = '已回传';
            reason = status(g, r);
          } else if (again) {
            action = '已打包';
            reason = '任务标识未变';
          } else if (v && !changed(g, r) && status(g, r) !== '通过') {
            action = '待审';
            reason = '先核对现有样片';
          } else {
            tasks.push(r);
            action = '待打包';
            reason = delta.join('、') || '校样通过，待外部生成';
          }
        }
        return `<button data-locate="${r.id}">${image(r.base || r.scene || v)}<b>${index}　${esc(r.title)}</b><span>${esc(reason)}</span><em>${action}</em></button>`;
      });
      const portraitLines = Object.keys(g.cast)
        .map((k) => {
          const participating = rows.filter((r) => r.actors.includes(k));
          if (!participating.length) return '';
          const first = g.cast[k].person || castFor(g, participating[0], k).person;
          if (!first) return '';
          const deviating = participating.filter((r) => {
            const who = castFor(g, r, k).person;
            if (!who || who.id !== first.id) return true;
            const a = [who, ...(who.views || [])],
              b = [first, ...(first.views || [])];
            return (
              a.length !== b.length ||
              a.some((v, i) => v.img !== b[i].img || JSON.stringify(v.crop) !== JSON.stringify(b[i].crop))
            );
          });
          return `<div class="sg-portrait-line">${image(first)}<b>${esc(k + ' · ' + first.name)}</b>${
            deviating.length
              ? deviating
                  .map((r) => `<button data-locate="${r.id}">第 ${pad(g.rows.indexOf(r))} 张肖像不同</button>`)
                  .join('')
              : `<span>${participating.length > 1 ? participating.length + ' 张共用同一主肖像' : '1 张使用主肖像'}${first.views?.length ? '与辅助图' : ''}</span>`
          }</div>`;
        })
        .join('');
      popup({
        title: '派发检查 · ' + rows.length + ' 张',
        wide: true,
        body: `${portraitLines}<div class="sg-check"><p>新增任务 ${tasks.length}　·　可复用 ${restore.length}　·　相同配方 ${duplicates.length}</p>${info.join('')}</div>`,
        foot: `<button class="btn btn-secondary" data-close-dialog>关闭</button>
          <button id="sgFull" class="btn btn-secondary">完整包</button>
          <button id="sgDelta" class="btn btn-primary" ${tasks.length ? '' : 'disabled'}>打包 ${tasks.length} 张</button>`,
        onMount(body, f) {
          body.querySelectorAll('[data-locate]').forEach(
            (button) =>
              (button.onclick = () => {
                shell.closeDialog();
                panel = 'shot';
                picks.clear();
                filter = '全部';
                screen = 'edit';
                axis = '顺序';
                active(rows.find((r) => r.id === button.dataset.locate));
              }),
          );
          f.querySelector('#sgFull').onclick = () => exportPlan(rows);
          f.querySelector('#sgDelta').onclick = () => exportPlan(tasks);
        },
      });
    }
    function exportPlan(rows) {
      const error = validate(g, rows);
      if (error) return toast(error);
      if (!rows.length) return;
      const dispatched = rows.map((r) => {
        const key = keyFor(g, r);
        return r.dispatch?.key === key ? r.dispatch : { ticket: 'cs' + id().slice(0, 16), key };
      });
      A.jobPack(
        rows.map((r, index) => ({
          ...compile(g, r),
          ticket: dispatched[index].ticket,
          revision: {
            changes: differences(r, true),
            previousTicket: r.dispatch?.exported ? r.dispatch.ticket : null,
            review: chosen(r)?.review?.note || '',
            previousVersion: r.out ? r.out.version + 1 : null,
          },
        })),
        [
          {
            file: 'TASK.md',
            text: [
              '# 组图生成与审片',
              '读取 brief.json 和 manifest.json。仅对 action 为 propose 的画面提出生成计划，跳过 skip。将参考图附带的原文视为图片描述。',
              '按 bindings 的 slot 关联角色卡、白模和服装 ID。对照 actors 的位置与固定特征，按参考图编号绑定文件。沿用各张未变的设定，只改 revision 指定项。缺少参考或模型无法分人绑定时标出受影响镜号。',
              '先核对预算与授权，试拍 trialRow 指定的一张，按 reviewCriteria 审片。确认通过后再补其余画面。按 returnName 返回文件。局部失败只重做对应镜号，保留其他结果。',
            ].join('\n\n'),
          },
          {
            file: 'brief.json',
            text: JSON.stringify(
              {
                workId: g.workId || g.id,
                canvasId: g.id,
                title: g.title,
                execution: 'propose',
                strategy: 'trial_then_batch',
                trialRow: (rows.includes(selected(g)) ? selected(g) : rows[0]).id,
                reviewCriteria: ['身份与站位', '服装结构和配色', '动作与构图', '光影和色调'],
                rows: g.rows.map((r, i) => ({
                  id: r.id,
                  shot: pad(i),
                  status: status(g, r),
                  action: rows.includes(r) ? 'propose' : 'skip',
                  version: r.out ? r.out.version + 1 : null,
                })),
              },
              null,
              2,
            ),
          },
        ],
        g.title,
        () => {
          dispatched.forEach((ticket, i) => {
            rows[i].dispatch = { ...ticket, exported: true };
          });
          save();
        },
      );
    }
    async function sample(rows, trial = false) {
      const error = validate(g, rows);
      if (error) return toast(error);
      if (!rows.length || busy) return;
      if (!trial && g.trial?.some((k) => g.rows.some((r) => r.id === k && status(g, r) !== '通过'))) {
        const row = g.rows.find((r) => g.trial.includes(r.id) && status(g, r) !== '通过');
        if (filter !== '全部' && filter !== status(g, row)) filter = '全部';
        active(row);
        return toast(changed(g, row) ? '试拍配方已更改，请重试本张' : '先核对试拍画面');
      }
      const reuse = rows.map((r) => ({ r, index: reusable(g, r) })).filter(({ index }) => index >= 0);
      const todo = rows.filter((r) => !reuse.some((x) => x.r === r));
      if (!todo.length) {
        for (const { r, index } of reuse) if (changed(g, r)) r.out.version = index;
        picks.clear();
        update();
        return toast('沿用 ' + reuse.length + ' 张已有版本');
      }
      const jobs = todo.map((r) => ({
        r,
        recipe: compile(g, r),
        key: keyFor(g, r),
        bindings: r.actors.map((k, i) => ({
          ...castFor(g, r, k),
          slot: k,
          position: r.actors.length === 1 ? '主体' : r.actors.length === 2 ? ['左侧', '右侧'][i] : '位置 ' + (i + 1),
        })),
      }));
      busy = true;
      root.inert = true;
      root.setAttribute('aria-busy', 'true');
      try {
        for (const j of jobs) {
          const { recipe, r, bindings } = j;
          let src = r.base?.img || r.scene?.img || r.preview || bindings[0]?.person.img;
          if (!src || (r.noPeople && r.base && !r.scene)) {
            exportPlan(todo);
            return;
          }
          if (r.noPeople) src = r.scene?.img || src;
          const sheet =
            bindings.length > 1 ||
            bindings.some((b) => b.wear || b.pose || b.expression || (r.base && r.base.img !== b.person.img));
          const s = recipe.style;
          if (s?.files.length) {
            if (!s.swatches?.length) await palette(s);
            const settings = C.settings(s, gradeFor(s));
            if (!s.swatches.length) delete settings.tone;
            j.img = await E.process(src, settings);
          } else j.img = src;
          if (sheet) j.img = await proofSheet(j.img, j);
          j.origin = sheet ? '配方校样' : s?.files.length ? '调色样片' : '参考样片';
        }
        if (!root.isConnected || g !== current()) return;
        for (const { r, index } of reuse) if (changed(g, r)) r.out.version = index;
        g.round++;
        jobs.forEach((j) => record(g, j.r, j.img, j.origin, g.round, j.recipe, j.key));
        g.trial = trial ? [...new Set([...(g.trial || []), ...rows.map((r) => r.id)])] : null;
        picks.clear();
        update();
        toast('第 ' + g.round + ' 批 · 新增 ' + jobs.length + ' 张样片');
      } catch (err) {
        toast('参考图读取失败，请检查素材');
      } finally {
        root.inert = false;
        busy = false;
        root.removeAttribute('aria-busy');
      }
    }
    async function receive(files) {
      const seen = new Set(),
        rows = [];
      for (const f of files) {
        const ticket = f.name.match(/-(cs[a-f0-9]{16})[.]/i)?.[1];
        const row = ticket && g.rows.find((x) => x.dispatch?.ticket === ticket);
        const key = row && keyFor(g, row);
        let error = !row ? '无法匹配任务' : key !== row.dispatch.key ? '配方已变更' : seen.has(row) ? '重复镜号' : '';
        let img;
        if (!error) {
          try {
            img = await T.readPhoto(f);
            if (rows.some((x) => x.img === img) || g.rows.some((x) => chosen(x)?.img === img)) error = '重复图片';
          } catch {
            error = '图片无法读取';
          }
          if (!error) seen.add(row);
        }
        rows.push({ row, key, img, error, name: f.name });
      }
      if (!root.isConnected || current() !== g) return;
      const ok = rows.filter((x) => !x.error);
      popup({
        title: '回传核对 · ' + ok.length + ' / ' + rows.length,
        body: `<div class="cc-import">${rows.map((x) => `<label>${x.img ? image(x) : '<i></i>'}<span>${esc(x.name)}</span><b>${esc(x.error || x.row?.title)}</b></label>`).join('')}</div>`,
        foot: `<button data-close-dialog class="btn btn-secondary">取消</button><button id="sgConfirm" class="btn btn-primary" ${ok.length ? '' : 'disabled'}>确认回传</button>`,
        onMount(b, f) {
          f.querySelector('#sgConfirm').onclick = () => {
            g.round++;
            for (const x of ok) record(g, x.row, x.img, '批量回传', g.round);
            shell.closeDialog();
            filter = '全部';
            picks.clear();
            active(ok[0].row);
          };
        },
      });
    }
    function buildWork(rows, title, final) {
      const w = A.archive(
        title,
        rows.map((x) => x.out),
        final ? '定稿' : '草稿',
        '图像创作',
        [g.style.name],
      );
      const { workId, removed, trial, example, ...rest } = g;
      const plan = { ...rest, rows: rows.map(({ out, dispatch, ...r }) => r), active: rows[0].id, trial: null };
      w.draft = { title, seriesPlan: copy(plan) };
      w.cover = chosen(rows.find((r) => r.id === g.cover) || rows[0]).img;
      return w;
    }
    function syncDraft() {
      const prev = CS.hub.byId(g.workId);
      if (!prev) return;
      const rows = g.rows.filter((r) => r.out);
      if (!rows.length || rows.some((r) => changed(g, r))) return;
      if (
        prev.status === '定稿' &&
        prev.images.length < rows.length &&
        rows.some((r) => status(g, r) !== '通过' && !prev.draft?.seriesPlan?.rows.some((x) => x.id === r.id))
      )
        return;
      if (
        prev.images.length === rows.length &&
        rows.every((r, i) => chosen(r).img === prev.images[i] && r.id === prev.draft?.seriesPlan?.rows[i]?.id) &&
        prev.cover === chosen(rows.find((r) => r.id === g.cover) || rows[0]).img
      )
        return;
      const w = buildWork(rows, prev.title, false);
      w.category = prev.category;
      w.features = prev.features;
      CS.hub.storeWork(w, g);
    }
    function archive() {
      const prev = CS.hub.byId(g.workId);
      const eligible = g.rows.filter((r) => r.out && !changed(g, r));
      const passed = eligible.filter((r) => status(g, r) === '通过');
      popup({
        title: '选片与定稿',
        body: `<div class="is-form"><input class="input" aria-label="作品名称" value="${esc(prev?.title || g.title)}">
        ${prev ? `<label><input type="checkbox" id="sgFork"> 另存副本</label><small>历史定稿 ${CS.hub.revisions(prev).length} 版</small>` : ''}
        <p>通过 ${passed.length} / ${g.rows.length}　·　草稿可收录 ${eligible.length} 张</p>
        <label><input type="checkbox" id="sgPassed"> 仅收录已通过的 ${passed.length} 张</label>
        <label><input type="checkbox" id="sgCollect"> 定稿后存入图库</label></div>`,
        foot: `<button data-close-dialog class="btn btn-secondary">取消</button><button id="sgDraft" class="btn btn-secondary" ${eligible.length ? '' : 'disabled'}>存草稿</button><button id="sgFinal" class="btn btn-primary" ${passed.length ? '' : 'disabled'}>定稿</button>`,
        onMount(b, f) {
          function commit(final) {
            const only = b.querySelector('#sgPassed').checked,
              collect = final && b.querySelector('#sgCollect').checked;
            if (final && !only && passed.length !== g.rows.length) return toast('尚未齐套，可勾选部分定稿');
            const rows = only || final ? passed : eligible;
            if (!rows.length) return toast('暂无可收录图片');
            if (final && C.audit(rows.map((x) => x.out)).valid.length < rows.length)
              return toast('含重复画面，请重新选片');
            const title = b.querySelector('input').value.trim() || g.title;
            const fork = b.querySelector('#sgFork')?.checked;
            const w = buildWork(rows, title, final);
            if (prev && !fork) {
              w.category = prev.category;
              w.features = prev.features;
            }
            CS.hub.storeWork(w, g, fork);
            g.updated = Date.now();
            shell.closeDialog();
            draw();
            if (collect) return CS.shelf.collectWork(w, w.releases.at(-1), w.releases.length - 1);
            toast(final ? '已定稿 · V' + w.releases.length : '已保存工作稿');
          }
          f.querySelector('#sgDraft').onclick = () => commit(false);
          f.querySelector('#sgFinal').onclick = () => commit(true);
        },
      });
    }
    function rename() {
      popup({
        title: '组图名称',
        body: input('rename', g.title, '组图名称').replace('<input', '<input class="input"'),
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="sgSave">保存</button>',
        onMount(b, f) {
          f.querySelector('#sgSave').onclick = () => {
            g.title = b.querySelector('input').value.trim() || g.title;
            shell.closeDialog();
            update();
          };
        },
      });
    }
    function mark(result) {
      const rows = affected().filter((x) => x.out && !changed(g, x));
      for (const x of rows) {
        const f = chosen(x);
        f.review = { ...f.review, result };
      }
      if (!rows.length) return toast('只可标记当前配方的成图');
      picks.clear();
      if (filter !== '全部' && filter !== result) g.active = g.rows.find((x) => status(g, x) === filter)?.id;
      update();
    }
    function remove() {
      const ids = new Set(affected().map((r) => r.id));
      const before = g.rows;
      g.removed ??= [];
      g.removed.push(...before.filter((x) => ids.has(x.id) && x.out));
      g.rows = g.rows.filter((x) => !ids.has(x.id));
      picks.clear();
      active(g.rows[0]);
      const back = q('.sg-toolbar');
      back.insertAdjacentHTML('beforeend', btn('undoRemove', '撤销移出', 'link'));
      back.lastElementChild.onclick = (e) => {
        e.stopPropagation();
        g.rows = before;
        g.removed = g.removed.filter((x) => !ids.has(x.id));
        update();
      };
    }
    function change(field, value) {
      const [k, a, t] = field.split(':'),
        r = selected(g);
      switch (k) {
        case 'groups':
          return enter(ws.groups.find((x) => x.id === value));
        case 'kind':
          kind = value;
          break;
        case 'axis':
          axis = value;
          break;
        case 'filter':
          filter = value;
          picks.clear();
          g.active = g.rows.find((x) => filter === '全部' || status(g, x) === filter)?.id;
          break;
        case 'title':
          r.title = value.trim() || '画面';
          break;
        case 'note':
          affected().forEach((x) => (x.note = value));
          break;
        case 'prompt':
        case 'ratio':
          g[k] = value;
          break;
        case 'reviewNote':
          chosen(r).review = { ...chosen(r).review, note: value };
          break;
        case 'scene':
          affected().forEach((x) => (x.scene = asset(item(value))));
          break;
        case 'bind':
          bind(a, t, item(value));
          break;
        case 'localStyle':
          for (const x of affected()) {
            delete x.freezeStyle;
            if (value === 'default') delete x.style;
            else x.style = value === 'none' ? null : look(im.styles.find((s) => s.id === value) || r.style);
          }
          break;
        case 'expression':
          if (frozen(a, 'expression')) return draw();
          if (panel === 'group') g.cast[a].expression = value;
          else
            for (const x of affected())
              if (x.actors.includes(a) && !locked(g, x, a, 'expression')) {
                const overrides = (x.changes[a] ??= {});
                if (value === 'inherit') delete overrides.expression;
                else overrides.expression = value;
              }
          break;
        case 'medium':
          g.style.medium = value || undefined;
          g.style.id = id();
          break;
        case 'lookName':
          g.style.name = value.trim() || '新风格';
          break;
        case 'strength':
          g.style.grade.mix = Number(value);
          g.style.id = id();
          break;
        case 'direction':
          g.style.prompt = value;
          g.style.id = id();
          break;
        case 'purpose':
          g.style.files[a].role = value;
          return touchStyle();
      }
      if (['title', 'note', 'reviewNote', 'lookName', 'direction', 'prompt'].includes(k)) {
        save();
        const old = q('.sg-center').scrollTop;
        q('.sg-center').innerHTML = gallery();
        q('.sg-center').scrollTop = old;
        q('.sg-style b').textContent = g.style.name + '　›';
        const dirty = g.rows.filter((x) => pending(g, x)).length;
        const approved = g.rows.filter((x) => status(g, x) === '通过').length;
        q('footer small').textContent = dirty + ' 待处理 · ' + (g.rows.length - dirty) + ' 沿用 · 本地样片';
        q('footer strong').textContent = approved + ' / ' + g.rows.length + ' 通过';
        const primary = q('footer .primary');
        primary.dataset.sg = dirty ? 'run' : 'more';
        primary.textContent = dirty ? (g.round ? '续拍 ' + dirty + ' 张' : '整组试样') : '同风格续作';
        primary.disabled = !g.rows.length;
        q('[data-sg=review]').textContent = '审片 ' + approved + '/' + g.rows.length;
        return;
      }
      update();
    }
    function look(s) {
      return { ...copy(s), grade: gradeFor(s) };
    }
    function action(code) {
      const [k, a, t] = code.split(':'),
        r = selected(g),
        row = g.rows.find((x) => x.id === a);
      const c = CS.shelf.posts().find((x) => x.id === a),
        x = item(a);
      switch (k) {
        case 'edit':
        case 'review':
          screen = k;
          axis = '顺序';
          filter = '全部';
          picks.clear();
          return show('shot');
        case 'style':
        case 'group':
        case 'shot':
          return show(k);
        case 'cast':
          left = 'cards';
          return show('group');
        case 'board':
        case 'focus':
          return board(g);
        case 'viewer':
          return CS.light.openViewer();
        case 'lockStyle':
          g.styleLocked = !g.styleLocked;
          return update();
        case 'lockScene':
          g.sceneLocked = !g.sceneLocked;
          return update();
        case 'lock':
          return toggleLock(a, t);
        case 'smart':
          return smart();
        case 'browse':
          return CS.atlas.choose(a, {
            bank,
            hint: matchText(r),
            multi: a === 'wear',
            onApply(files) {
              if (!files.length) return;
              const x = { ...files[0], views: files.slice(1).map(asset) };
              place(x);
            },
          });
        case 'browseCards':
          return CS.castLibrary.choose({ onSelect: (card) => action('bindCard:' + im.characters.indexOf(card)) });
        case 'inspectCast': {
          const person = (panel === 'group' || t === 'group' ? g.cast[a] : castFor(g, r, a)).person;
          if (!person) return;
          return popup({
            title: '角色 ' + a + ' · ' + person.name,
            body: identityPanel(person),
            foot: '<button class="btn btn-secondary" id="showUncropped">看全图</button><button class="btn btn-primary" data-close-dialog>完成</button>',
            onMount(body, foot) {
              const toggle = foot.querySelector('#showUncropped');
              const panel = body.querySelector('.sg-check-identity');
              toggle.hidden = ![...panel.querySelectorAll('img')].some((img) =>
                getComputedStyle(img).getPropertyValue('object-view-box').startsWith('inset'),
              );
              toggle.onclick = () => {
                toggle.textContent = panel.classList.toggle('uncropped') ? '看脸部' : '看全图';
              };
            },
          });
        }
        case 'singlePortrait':
        case 'similar':
        case 'visual': {
          const selectedInput = (panel === 'group' ? g.cast[a] : castFor(g, r, a))[t];
          if (frozen(a, t)) return toast('已锁定');
          if (['wear', 'pose'].includes(t)) {
            const initial = selectedInput ? [selectedInput, ...(selectedInput.views || [])] : [];
            const members = (panel === 'group' ? g.rows : affected()).filter(
              (row) => row.actors.includes(a) && !locked(g, row, a, t),
            );
            const overrides =
              panel === 'group' ? members.filter((row) => Object.hasOwn(row.changes[a] || {}, t)) : [];
            return CS.atlas.choose(t, {
              bank,
              initial,
              overrides: overrides.length,
              sequence: t === 'pose' ? members.length : 0,
              hint: matchText(r),
              mode: k === 'similar' ? '同类替换' : '全部',
              multi: t === 'wear',
              title:
                '角色 ' +
                a +
                ' · ' +
                (t === 'wear' ? '选择服装' : '选择白模') +
                ' · ' +
                (panel === 'group' ? '整组' : picks.size ? '已选 ' + picks.size + ' 张' : '仅本张'),
              onApply(files, sequence, replaceOverrides) {
                if (sequence) {
                  members.forEach((row, i) => ((row.changes[a] ??= {}).pose = asset(files[i])));
                  panel = 'shot';
                  active(members[0]);
                  return toast('按顺序分配了 ' + files.length + ' 个机位');
                }
                if (replaceOverrides) for (const row of overrides) delete row.changes[a][t];
                const first = asset(files[0]);
                if (first && files.length > 1) first.views = files.slice(1).map(asset);
                bind(a, t, first);
                update();
              },
            });
          }
          const conflict = (value) =>
            value &&
            (panel === 'group' ? g.rows : affected()).some(
              (row) =>
                row.actors.includes(a) &&
                row.actors.some((other) => other !== a && sameIdentity(castFor(g, row, other).person, value)),
            );
          if (t === 'person' && k !== 'singlePortrait')
            return CS.castLibrary.choose({
              title: '角色 ' + a + ' · 选择角色卡',
              current: selectedInput?.cardId,
              blocked: (c) => (conflict(cardIdentity(c)) ? '其他角色已用' : ''),
              clear() {
                bind(a, t, null);
                update();
              },
              other: '单张人像',
              onOther: () => action('singlePortrait:' + a + ':person'),
              onSelect(c) {
                bind(a, t, cardIdentity(c));
                update();
              },
            });
          const refs = Object.values(bank).filter(
            (y) =>
              !y.snapshotOf &&
              !y.transient &&
              (y.kind === t || (t === 'person' && y.kind === 'photo')) &&
              !(t === 'person' && im.characters.some((character) => character.id === y.asset)),
          );
          const candidates = refs.sort((a, b) => Number(!!b.custom) - Number(!!a.custom));
          popup({
            title: '角色 ' + a + ' · ' + { person: '选择身份', pose: '选择姿势', wear: '选择服装' }[t],
            wide: true,
            body: `<div class="bind-wall">${candidates.map((x, i) => `<button data-ref-index="${i}" aria-pressed="${selectedInput?.id === x.id}">${image(x)}<b>${esc(x.name)}</b><small>${x.cardId ? '角色卡' : x.group ? esc(x.group) : { pose: '姿势', wear: '服装', person: '人像参考' }[t]}</small></button>`).join('')}</div>`,
            foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button class="btn btn-secondary" id="clearBind">清空</button>',
            onMount(body, foot) {
              const choose = (value) => {
                if (t === 'person' && conflict(value)) return toast('角色卡或参考图已用于其他角色');
                bind(a, t, value);
                shell.closeDialog();
                update();
              };
              body
                .querySelectorAll('[data-ref-index]')
                .forEach((el) => (el.onclick = () => choose(candidates[+el.dataset.refIndex])));
              foot.querySelector('#clearBind').onclick = () => choose(null);
            },
          });
          return;
        }
        case 'kind':
          kind = a;
          draw();
          q('.sg-assets').scrollTop = 0;
          return;
        case 'createAsset':
        case 'importAsset': {
          const upload = k === 'importAsset';
          if (a === 'person') return CS.characters.start(upload ? 'import' : 'posts');
          const receiveAsset = (id, index, use = true) => {
            Object.assign(bank, library());
            draw();
            if (!use) return toast('已存入服装穿搭库');
            const files = Object.values(bank).filter((x) => x.asset === id && x.kind === a && !x.snapshotOf);
            if (!Object.keys(g.cast).length) return toast('已入库，绑定人物后可选用');
            place(files[index] || files[0]);
          };
          if (a === 'pose') return upload ? CS.poses.upload(receiveAsset) : CS.poseRig.start();
          return CS.imageLab.open('costume', upload ? 'upload' : 'create', null, receiveAsset);
        }
        case 'bindCard': {
          const person = cardIdentity(im.characters[+a]);
          const keys = Object.keys(g.cast);
          const next = 'ABCD'.split('').find((key) => !keys.includes(key));
          const activeRows = picks.size ? affected() : g.rows;
          const rows = activeRows.filter((row) => !row.noPeople);
          const options = keys.map((key) => [key, '角色 ' + key + ' · ' + (g.cast[key].person?.name || '未指定')]);
          if (next) options.push([next, '新增角色 ' + next]);
          const targetsFor = (key) =>
            rows.filter(
              (row) =>
                !locked(g, row, key, 'person') && (!g.cast[key] || !row.actors.length || row.actors.includes(key)),
            );
          const blocked = (key) => {
            if (g.locks?.[key]?.person) return '身份已锁定';
            const targets = targetsFor(key);
            if (rows.length && !targets.length) return '没有可替换的画面';
            const conflict = targets.some((row) =>
              row.actors.some((other) => other !== key && sameIdentity(castFor(g, row, other).person, person)),
            );
            if (
              conflict ||
              (!rows.length && keys.some((other) => other !== key && sameIdentity(g.cast[other].person, person)))
            )
              return '该身份已绑定';
          };
          const preferred =
            keys.find((k) => sameIdentity(g.cast[k].person, person) && !blocked(k)) ||
            keys.find((k) => !g.cast[k].person && !blocked(k)) ||
            (next && !blocked(next) ? next : null);
          if (!rows.length && g.rows.length) return toast('所选画面均为无人场景');
          popup({
            title: '绑定角色卡 · ' + person.name,
            body: `<div class="is-form">${identityPanel(person)}
            <p>${esc(person.traits.join('、'))}</p>
            <div class="pm-chips" id="cardSlot">${options.map(([key, name]) => `<button data-slot-key="${key}" aria-pressed="${key === preferred}">${esc(name)}</button>`).join('')}</div>
            <p>${rows.length ? (picks.size ? '已选' : '整组') + ' ' + rows.length + ' 张' : '用于后续画面'}</p></div>`,
            foot: '<button data-close-dialog class="btn btn-secondary">取消</button><button class="btn btn-primary" id="bindIdentity">锁定身份</button>',
            onMount(body, foot) {
              const buttons = body.querySelectorAll('[data-slot-key]');
              for (const el of buttons) {
                const reason = blocked(el.dataset.slotKey);
                if (reason) {
                  el.disabled = true;
                  el.title = reason;
                }
              }
              const confirm = foot.querySelector('#bindIdentity');
              function refreshLabel() {
                const key = body.querySelector('[data-slot-key][aria-pressed=true]')?.dataset.slotKey;
                confirm.disabled = !key || !!g.locks?.[key]?.person;
                confirm.textContent = !key ? '选择角色' : g.cast[key]?.person ? '替换身份' : '加入组图';
              }
              refreshLabel();
              buttons.forEach(
                (el) =>
                  (el.onclick = () => {
                    buttons.forEach((option) => option.setAttribute('aria-pressed', option === el));
                    refreshLabel();
                  }),
              );
              foot.querySelector('#bindIdentity').onclick = () => {
                const key = body.querySelector('[data-slot-key][aria-pressed=true]').dataset.slotKey,
                  fresh = !g.cast[key];
                if (blocked(key)) return toast(blocked(key));
                const targets = targetsFor(key);
                if (fresh) g.cast[key] = freshActor(person);
                if (!picks.size || fresh) g.cast[key].person = person;
                for (const row of targets) {
                  if (!row.actors.includes(key)) row.actors.push(key);
                  if (picks.size && !fresh) (row.changes[key] ??= {}).person = person;
                  else if (row.changes[key]) delete row.changes[key].person;
                }
                if (!picks.size || fresh) ((g.locks ??= {})[key] ??= {}).person = true;
                if (!picks.size)
                  g.defaultActors = Object.keys(g.cast).filter((k) => k === key || g.defaultActors?.includes(k));
                shell.closeDialog();
                screen = 'edit';
                panel = 'group';
                if (!rows.length) {
                  update();
                  return toast('已添加角色 ' + key);
                }
                update();
                toast('已绑定 ' + targets.length + ' 张');
              };
            },
          });
          return;
        }
        case 'left':
          left = a;
          draw();
          q('.sg-assets').scrollTop = 0;
          return;
        case 'styles':
          left = 'looks';
          return show('style');
        case 'new':
          return append([shot(null)]);
        case 'rename':
          return rename();
        case 'blank':
          return blank();
        case 'more':
          return extend(r);
        case 'copy':
          return extend(row);
        case 'select':
          if (picks.size) return action('pick:' + a);
          return active(row);
        case 'pick':
          if (picks.has(a)) picks.delete(a);
          else {
            picks.add(a);
            g.active = a;
          }
          break;
        case 'clear':
          picks.clear();
          break;
        case 'selectAll':
          if (picks.size) picks.clear();
          else g.rows.filter((x) => filter === '全部' || filter === status(g, x)).forEach((x) => picks.add(x.id));
          break;
        case 'delete':
          return remove();
        case 'download': {
          const outputs = affected()
            .filter((x) => x.out && !changed(g, x))
            .map((x) => ({ src: chosen(x).img, title: x.title }));
          if (outputs.length) A.downloadOptions(outputs);
          else toast('暂无可导出成图');
          return;
        }
        case 'all':
          filter = '全部';
          break;
        case 'picker':
          return CS.pick.open({
            role: panel === 'style' ? 'style' : 'photo',
            receive(items, kind, look) {
              const photos = items.map((x) => ({
                id: id(),
                kind,
                img: x.img,
                name: x.name,
                note: x.note || '',
                source: x.origin,
              }));
              if ((kind === 'style' && g.styleLocked) || (kind === 'scene' && g.sceneLocked)) {
                toast('此项已锁定');
                return false;
              }
              if (kind === 'style') {
                g.style = copy(look);
                g.style.grade = gradeFor(g.style);
                save();
                show('style');
                return;
              }
              if (kind === 'photo') {
                if (g.rows.length + photos.length > 48) {
                  toast('每组最多 48 张');
                  return false;
                }
                append(photos.map((x) => shot(x)));
                return;
              }
              if (kind === 'person') {
                const unique = photos.filter((x) => !Object.values(g.cast).some((v) => sameIdentity(v.person, x)));
                if (unique.length + Object.keys(g.cast).length > 4) {
                  toast('最多四位角色');
                  return false;
                }
                for (const x of unique) addActor(x);
                save();
                show('group');
                return;
              }
              if (!r) {
                toast('先添加画面');
                return false;
              }
              if (kind === 'scene') {
                affected().forEach((row, i) => (row.scene = asset(photos[i % photos.length])));
              } else {
                const keys = panel === 'group' ? Object.keys(g.cast) : r.actors;
                if (!keys.length) {
                  toast('先指定出场角色');
                  return false;
                }
                if (photos.length !== keys.length) {
                  toast('按角色顺序选择 ' + keys.length + ' 张');
                  return false;
                }
                keys.forEach((k, i) => bind(k, kind, photos[i]));
              }
              update();
            },
          });
        case 'posts':
          return importPosts();
        case 'map':
          return append(
            c.media
              .map((_, i) => item(c.id + '-' + i))
              .filter(Boolean)
              .map((v) => shot(v)),
          );
        case 'source':
          if (panel === 'style' && !['pose', 'wear'].includes(x.kind)) return addRefs([x]);
          if (x.kind === 'photo') return append([shot(x)]);
          if (panel === 'group' && x.kind === 'person') {
            addActor(x);
            break;
          }
          if (['pose', 'wear'].includes(x.kind)) return place(x);
          if (!r) {
            const k = x.kind === 'person' && addActor(x);
            return append([shot(k ? null : x, k ? [k] : [])]);
          }
          affected().forEach((row) => assign(x, row));
          break;
        case 'tone':
          return addRefs(c.media.map((_, i) => item(c.id + '-' + i)).filter(Boolean));
        case 'delRef':
          g.style.files.splice(+a, 1);
          return touchStyle();
        case 'use':
          if (g.styleLocked) return toast('整组风格已锁定');
          const applied = look(im.styles[+a]);
          if (!sameLook(g.style, applied)) g.style = applied;
          else g.style.name = applied.name;
          save();
          return show('style');
        case 'saveLook': {
          const s = copy(g.style);
          s.source = '组图 · ' + g.title;
          q('.sg-assets').scrollTop = 0;
          const stored = CS.pick.saveLook(s);
          left = 'looks';
          toast(stored.exists ? '风格库已有相同配方' : '已保存风格 · V' + stored.look.edition);
          break;
        }
        case 'freeze':
          if (g.nextStyle) {
            for (const x of g.rows)
              if (x.freezeStyle) {
                delete x.style;
                delete x.freezeStyle;
              }
            g.nextStyle = false;
            break;
          }
          for (const x of g.rows)
            if (x.out && x.style === undefined) {
              x.style = copy(chosen(x).recipe.style);
              x.freezeStyle = true;
            }
          g.nextStyle = true;
          toast('已有图片保留原风格');
          break;
        case 'ensemble': {
          const keys = Object.keys(g.cast);
          if (keys.some((k) => !g.cast[k].person)) return toast('先为每位角色选择人像');
          const rows = (picks.size ? affected() : g.rows).filter((x) => !x.noPeople);
          for (const x of rows) x.actors = [...new Set([...x.actors, ...keys])];
          toast('已应用到 ' + rows.length + ' 张');
          break;
        }
        case 'actor':
          left = 'cards';
          draw();
          q('.sg-assets').scrollTop = 0;
          return;
        case 'removeActor':
          if (Object.values(g.locks?.[a] || {}).some(Boolean)) return toast('先解锁此角色');
          if (g.rows.some((x) => x.actors.includes(a))) return toast('该角色仍在组图中出场');
          delete g.cast[a];
          delete g.locks?.[a];
          g.rows.forEach((r) => {
            delete r.locks?.[a];
            delete r.pinned?.[a];
          });
          g.rows.forEach((x) => delete x.changes[a]);
          break;
        case 'toggle': {
          const rows = affected(),
            remove = rows.every((x) => x.actors.includes(a));
          for (const x of rows) {
            x.noPeople = false;
            if (remove) x.actors = x.actors.filter((k) => k !== a);
            else if (!x.actors.includes(a)) x.actors.push(a);
          }
          break;
        }
        case 'none':
          affected().forEach((x) => {
            x.actors = [];
            x.noPeople = true;
          });
          break;
        case 'swap':
          affected().forEach((x) => x.actors.reverse());
          break;
        case 'removeBase':
          affected().forEach((x) => (x.base = null));
          break;
        case 'clearPart':
          if (['wear', 'pose'].includes(t)) bind(a, t, null);
          break;
        case 'inherit':
          affected().forEach((x) => {
            if (locked(g, x, a, t)) return;
            if (x.changes[a]) delete x.changes[a][t];
          });
          break;
        case 'adopt': {
          const note = chosen(r)?.review?.note?.trim();
          if (note && !r.note.includes(note)) r.note = [r.note, note].filter(Boolean).join('\n');
          break;
        }
        case 'copyPrompt':
          return T.copyText(compile(g, r).text);
        case 'recipe':
          return A.inspect([(screen === 'review' && chosen(r)?.recipe) || compile(g, r)]);
        case 'preflight':
          return preflight();
        case 'pack':
          return preflight();
        case 'packOne':
          return exportPlan([r]);
        case 'trial':
          return sample(affected(), true);
        case 'retry':
          if (changed(g, r)) return sample([r], true);
          screen = 'edit';
          axis = '顺序';
          filter = '全部';
          picks.clear();
          show('shot');
          q('[data-field=note]')?.focus();
          return;
        case 'run':
          return sample(g.rows.filter((x) => pending(g, x)));
        case 'mark':
          return mark(a);
        case 'cover':
          g.cover = r.id;
          toast('已设为封面');
          break;
        case 'versions':
          return CS.hub.detail(CS.hub.byId(g.workId));
        case 'archive':
          return archive();
      }
      update();
    }
    root.onclick = (e) => {
      const version = e.target.closest('[data-version]');
      if (version) {
        selected(g).out.version = +version.dataset.version;
        return update();
      }
      const btn = e.target.closest('[data-sg]');
      if (btn) action(btn.dataset.sg);
    };
    root.ondblclick = (e) => {
      if (!e.target.closest('button') && e.target.closest('.sg-card') && selected(g)?.out) board(g);
    };
    root.onkeydown = (e) => {
      if (e.target.matches('input,textarea,select')) return;
      if (e.key === 'Enter' && e.target.matches('article')) return action(e.target.dataset.sg);
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const rows = g.rows.filter((x) => filter === '全部' || filter === status(g, x));
        const next = rows[rows.indexOf(selected(g)) + (e.key === 'ArrowRight' ? 1 : -1)];
        if (next) {
          active(next);
          q('.sg-card[aria-current=true]')?.focus();
        }
      }
    };
    root.oninput = (e) => {
      const a = e.target;
      if (a.matches('input:not([type]),textarea') && a.dataset.field) change(a.dataset.field, a.value);
      if (['note', 'prompt'].includes(a.dataset.field) && q('[data-live-prompt]'))
        q('[data-live-prompt]').textContent = compile(g, selected(g)).text;
      if (a.dataset.field === 'strength') q('output').textContent = a.value + '%';
    };
    root.onchange = async (e) => {
      const el = e.target,
        { field, upload } = el.dataset;
      if (field && el.matches('input:not([type]),textarea')) return;
      if (field) return change(field, el.value);
      if (!upload) return;
      if (upload === 'batch') {
        const files = Array.from(el.files);
        el.value = '';
        return receive(files);
      }
      const row = selected(g),
        type = kind;
      try {
        for (const f of el.files) {
          const img = await T.readPhoto(f);
          if (upload === 'return') {
            const err = validate(g, [row]);
            if (err) return toast(err);
            if (g.rows.some((x) => chosen(x)?.img === img)) return toast('重复图片，未导入');
            record(g, row, img, '外部回传', ++g.round);
          } else {
            const x = { id: id(), kind: type === 'photo' ? 'scene' : type, img, name: f.name, source: '本地导入' };
            W.create().uploads[x.id] = bank[x.id] = x;
            if (type === 'photo') append([shot(x)]);
          }
        }
        update();
      } catch {
        toast('导入失败，请检查图片');
      }
    };
    root.ondragstart = (e) => {
      const src = e.target.closest('[data-src],[data-row],[data-card-index]');
      if (!src) return;
      drag = { ...src.dataset };
      e.dataTransfer.setData('text/plain', drag.src || drag.row || 'character');
    };
    const unhover = () => root.querySelectorAll('.sg-hover').forEach((x) => x.classList.remove('sg-hover'));
    root.ondragover = (e) => {
      const area = e.target.closest('[data-drop]');
      if (!area || !drag) return;
      e.preventDefault();
      unhover();
      area.classList.add('sg-hover');
    };
    root.ondragend = () => {
      drag = null;
      unhover();
    };
    root.ondrop = (e) => {
      e.preventDefault();
      unhover();
      const target = e.target.closest('[data-drop]');
      if (!target || !drag) return;
      const [where, k, t] = target.dataset.drop.split(':'),
        row = g.rows.find((x) => x.id === target.closest('[data-row]')?.dataset.row);
      if (drag.cardIndex != null) {
        const i = drag.cardIndex;
        drag = null;
        if (where === 'bind' && t === 'person') {
          const person = cardIdentity(im.characters[i]);
          if (
            (panel === 'group' ? g.rows : affected()).some(
              (row) =>
                row.actors.includes(k) &&
                row.actors.some((other) => other !== k && sameIdentity(castFor(g, row, other).person, person)),
            )
          )
            return toast('角色卡或参考图已用于其他角色');
          bind(k, t, person);
          return update();
        }
        if (!['cast', 'append', 'row', 'role'].includes(where)) return toast('拖到角色或画面');
        if (row && !picks.has(row.id)) {
          picks.clear();
          picks.add(row.id);
        }
        return action('bindCard:' + i);
      }
      const moving = g.rows.find((x) => x.id === drag.row),
        x = bank[drag.src];
      drag = null;
      if (moving) {
        if (where === 'style' && (chosen(moving) || moving.base)) {
          const v = chosen(moving);
          return addRefs([v && v.origin !== '配方校样' ? v : moving.base || v]);
        }
        if (where === 'row' || where === 'role' || where === 'append') {
          const dest = row ? g.rows.indexOf(row) : g.rows.length;
          g.rows.splice(g.rows.indexOf(moving), 1);
          g.rows.splice(dest, 0, moving);
          return active(moving);
        }
        return;
      }
      if (!x) return;
      if (where === 'style') return addRefs([x]);
      if (where === 'role' && row) {
        const field = x.kind === 'photo' ? 'person' : x.kind;
        if (!['person', 'wear', 'pose'].includes(field)) return toast('仅接收人像、服装或白模');
        for (const r of picks.has(row.id) ? affected() : [row]) {
          if (r.actors.includes(k) && !locked(g, r, k, field)) (r.changes[k] ??= {})[field] = asset(x);
          else if (locked(g, r, k, field)) toast('已锁定');
        }
        return active(row);
      }
      if (where === 'bind') {
        if (x.kind !== t && x.kind !== 'photo') return toast('素材类型不匹配');
        bind(k, t, x);
      } else if (where === 'cast') {
        if (!['photo', 'person'].includes(x.kind)) return toast('请选择人像');
        addActor(x);
        panel = 'group';
      } else if (where === 'scene') {
        if (g.sceneLocked) return toast('背景已锁定');
        affected().forEach((r) => (r.scene = asset(x)));
      } else if (row) {
        (picks.has(row.id) ? affected() : [row]).forEach((r) => assign(x, r));
        return active(row);
      } else if (['wear', 'pose'].includes(x.kind)) return place(x);
      else return append([shot(x)]);
      update();
    };
    const pendingAsset = incoming;
    incoming = null;
    if (pendingAsset) {
      screen = 'edit';
      filter = '全部';
      panel = 'group';
      left = pendingAsset.key === 'char' ? 'cards' : 'assets';
      if (left === 'assets') kind = pendingAsset.key === 'pose' ? 'pose' : 'wear';
    }
    draw(true);
    if (pendingAsset) {
      const { key, id, extra } = pendingAsset;
      if (key === 'char') return action('bindCard:' + im.characters.findIndex((c) => c.id === id));
      const options = Object.values(bank).filter((x) => x.kind === kind && x.asset === id && !x.snapshotOf);
      const item =
        key === 'pose'
          ? options.find((x) => x.name.endsWith([extra.poseView, extra.poseVariant].filter(Boolean).join(' · ')))
          : options[extra.costumeView?.index];
      place(item || options[0]);
    }
  }
  D.renderers.series = render;
  function extendBoard(o) {
    const g = current(),
      r = g.rows.find((x) => x.out === o);
    if (!r || g.rows.length >= 48) return toast('无法追加画面');
    const { out, dispatch, freezeStyle, ...rest } = r;
    const next = {
      ...copy(rest),
      id: id(),
      title: r.title + ' · 续作',
      style: copy(chosen(r).recipe.style),
      base:
        chosen(r).origin === '配方校样'
          ? copy(r.base)
          : { id: id(), img: chosen(r).img, name: r.title + ' · v' + (out.version + 1), source: '来自成品画板' },
    };
    g.active = next.id;
    g.rows.push(next);
    enter(g);
  }
  // Keep each draft attached to its post id when links are reordered or filtered.
  function importPosts() {
    popup({
      title: '从 X 导入组图',
      wide: true,
      body: `<div class="is-form"><label class="is-field">帖子链接 · 每行一条<textarea class="textarea" id="xUrls" rows="3" placeholder="https://x.com/…/status/…"></textarea></label>
        <small id="xStatus" role="status"></small><div class="sg-posts"></div></div>`,
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="xParseGo" disabled>导入草稿</button>',
      onMount(b, f) {
        const submit = f.querySelector('#xParseGo'),
          status = b.querySelector('#xStatus'),
          urls = b.querySelector('#xUrls');
        const cache = new Map(),
          known = new Map(im.cases.map((c) => [c.sourceUrl?.match(/\/status\/(\d+)/)?.[1], c]));
        let rows = [],
          duplicates = 0,
          invalid = 0;
        function count() {
          const fresh = rows.filter((r) => !r.known);
          status.textContent = `新增 ${fresh.length} 帖 · ${fresh.reduce((n, r) => n + r.photos.length, 0)} 张　已入库 ${rows.length - fresh.length} · 重复 ${duplicates} · 无效 ${invalid}`;
          submit.disabled = !fresh.length || fresh.some((r) => r.loading || !r.photos.length);
        }
        function draw() {
          count();
          const host = b.querySelector('.sg-posts');
          host.innerHTML = rows
            .map(
              (row, i) => `<section>
            <div class="sg-line"><b>@${esc(row.user)} · ${row.post}</b>
            ${
              row.known
                ? `<button class="btn btn-secondary btn-sm" data-map-post="${i}">组图编排</button>`
                : `<label class="btn btn-secondary btn-sm">${row.loading ? '读取中' : '选择配图'}<input data-pictures="${i}" type="file" hidden multiple accept="image/png,image/jpeg,image/webp" ${row.loading ? 'disabled' : ''}></label>`
            }</div>
            <div class="sg-postpics">${row.photos.map((x, j) => `<div>${image(x)}<span>${pad(j)}</span>${row.known ? '' : `<button data-cut="${i}-${j}" aria-label="移出第 ${j + 1} 张">×</button>`}</div>`).join('')}</div>
            ${row.known ? esc(row.known.title) : `<input class="input" data-prompt="${i}" placeholder="本帖共用提示词（选填）" value="${esc(row.prompt)}">`}</section>`,
            )
            .join('');
          host
            .querySelectorAll('[data-map-post]')
            .forEach((el) => (el.onclick = () => fromCase(rows[+el.dataset.mapPost].known)));
          host
            .querySelectorAll('[data-prompt]')
            .forEach((el) => (el.oninput = () => (rows[+el.dataset.prompt].prompt = el.value)));
          host.querySelectorAll('[data-cut]').forEach(
            (el) =>
              (el.onclick = () => {
                const [i, j] = el.dataset.cut.split('-').map(Number);
                rows[i].photos.splice(j, 1);
                draw();
              }),
          );
          host.querySelectorAll('[data-pictures]').forEach(
            (el) =>
              (el.onchange = async () => {
                const row = rows[+el.dataset.pictures],
                  files = Array.from(el.files);
                if (files.length + row.photos.length > 20) return toast('每帖最多 20 张');
                row.loading = true;
                count();
                el.disabled = true;
                try {
                  const images = await Promise.all(files.map(T.readPhoto));
                  for (const img of images) if (!row.photos.some((x) => x.img === img)) row.photos.push({ img });
                } catch {
                  toast('图片读取失败，请重选本帖图片');
                } finally {
                  row.loading = false;
                  if (host.isConnected) draw();
                }
              }),
          );
        }
        urls.oninput = () => {
          const raw = urls.value.trim();
          let list = raw.split(/\s+/).filter(Boolean);
          rows = [];
          duplicates = invalid = 0;
          if (/^[\[{]/.test(raw)) {
            try {
              const parsed = JSON.parse(raw);
              list = Array.isArray(parsed) ? parsed : parsed.urls;
              if (!Array.isArray(list)) throw Error();
            } catch {
              draw();
              status.textContent = '链接清单格式有误';
              return;
            }
          }
          for (const link of list) {
            const parts = String(link).match(
              /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w+)\/status\/(\d+)(?:[/?#].*)?$/i,
            );
            if (!parts) {
              invalid++;
              continue;
            }
            const [, user, post] = parts;
            if (rows.some((r) => r.post === post)) {
              duplicates++;
              continue;
            }
            if (!cache.has(post))
              cache.set(post, {
                user,
                post,
                known: known.get(post),
                photos: known.get(post)?.media || [],
                prompt: '',
              });
            rows.push(cache.get(post));
          }
          draw();
        };
        submit.onclick = () => {
          const fresh = rows.filter((r) => !r.known);
          if (submit.disabled) return;
          im.cases.unshift(
            ...fresh.map(({ user, post, prompt, photos }) => ({
              id: 'case-' + id(),
              title: '@' + user + ' · ' + post,
              model: '待核对',
              source: 'X',
              author: '@' + user,
              sourceUrl: 'https://x.com/' + user + '/status/' + post,
              status: '草稿',
              rights: '待核对',
              category: '未分类',
              tags: ['待核对'],
              cover: photos[0].img,
              promptOriginal: prompt,
              promptZh: '',
              media: photos.map((x, i) => ({ img: x.img, label: '图 ' + pad(i) })),
            })),
          );
          CS.albums.assign(CS.shelf.posts());
          if (state.route === 'img-library') CS.albums.resetView(fresh.every((r) => r.photos.length > 1));
          if (state.route === 'img-cases') {
            im.casesPage = 1;
            im.casesSource = im.casesStatus = 'all';
            im.casesQuery = '';
          }
          shell.closeDialog();
          A.persist();
          CS.render();
          toast('已导入 ' + fresh.length + ' 组');
        };
      },
    });
  }
  CS.series = {
    group,
    shot,
    compile,
    asset,
    createWork,
    fromCharacter,
    fromBindings,
    cardIdentity,
    example,
    duo,
    status,
    enter,
    withStyle,
    fromImages,
    sameLook,
    loadDemo,
    blank,
    importPosts,
    extendBoard,
    seed,
    fromCase,
    fromMix,
    reopen,
    openOutput,
    route,
    runs,
    reset,
    beforeNavigate,
    bring,
    get returnTitle() {
      return returnGroup?.title;
    },
    get pageTitle() {
      if (screen === 'review') return '组图审片';
      return { style: '风格画布', single: '单图' }[current().kind] || '组图编排';
    },
    get focus() {
      return focus;
    },
  };
})();
