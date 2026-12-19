(function () {
  'use strict';
  const { state, esc, shell, continuity: C, imageTools: T } = CS,
    im = state.image;
  const vocab = {
    nature: ['真人', '虚拟人物', '动漫角色', '非人角色'],
    gender: ['女性', '男性', '中性', '其他'],
    age: ['儿童', '少年', '青年', '中年', '老年'],
    face: ['鹅蛋脸', '圆脸', '方脸', '长脸', '心形脸', '菱形脸'],
    skin: ['瓷白', '浅肤', '自然', '小麦', '棕色', '深棕'],
    build: ['纤细', '匀称', '健美', '丰满', '壮硕'],
  };
  const tones = ['#fae3d6', '#ecc2a4', '#daac8b', '#c08d66', '#946247', '#5b392c'];
  const fields = {
    nature: '角色性质',
    gender: '性别设定',
    age: '年龄设定',
    face: '脸型',
    skin: '肤色',
    eyes: '眼型',
    brows: '眉型',
    nose: '鼻型',
    lips: '唇型',
    pupils: '瞳色',
    marks: '辨识特征',
    build: '体型',
    height: '身高',
    shoulders: '肩宽',
    ratio: '头身比',
  };
  const seeds = {
    snow: ['雪宁', '常用角色', '', '女性'],
    'cast-book': ['小竹', '常用角色', '', '女性'],
    'char-linwan': ['林晚', '模特', '虚拟人物', '女性', '青年', '鹅蛋脸', '匀称', '浅雀斑'],
    'char-qingyao': ['清瑶', '模特', '虚拟人物', '女性', '青年', '鹅蛋脸', '匀称'],
    'char-valkyrie': ['霓虹女武神', '游戏角色', '虚拟人物', '女性', '', '', '健美'],
    'cast-study-xu': ['许川', '模特', '虚拟人物', '男性', '青年', '方脸'],
    'cast-study-lan': ['小岚', '模特', '虚拟人物', '女性', '青年', '鹅蛋脸'],
    'cast-study-anna': ['安娜', '模特', '虚拟人物', '女性', '青年'],
  };
  const oldNames = ['雪落窗前 · 青衣', '竹影 · 执扇', '林晚 · 都市御用', '清瑶 · 国风模特', '霓虹女武神 · 战斗态'];
  const list = (v) =>
    Array.isArray(v)
      ? [
          ...new Set(
            v
              .filter((x) => typeof x === 'string')
              .map((x) => x.trim().slice(0, 40))
              .filter(Boolean),
          ),
        ]
      : [];
  const str = (v, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const topics = ['古风', '都市', '科幻', '校园', '奇幻', '武侠'];
  function profile(c) {
    const raw = c.profile || {},
      legacy = raw.schema !== 2;
    const [, group, nature, gender, age, face, build, marks] = seeds[c.id] || [];
    const fallback = legacy ? { nature, gender, age, face, build, marks } : {};
    const data = { ...fallback, ...raw };
    const p = {
      schema: 2,
      groups: list(raw.groups).filter(
        (x) => !['全部', '未分类', '未分组'].includes(x) && (!legacy || !topics.includes(x)),
      ),
    };
    if (legacy && group && !p.groups.length) p.groups.push(group);
    if (legacy && raw.kind) data.gender = { 女角: '女性', 男角: '男性', 中性角色: '中性' }[raw.kind] || '';
    if (legacy && raw.kind === '非人角色') data.nature = '非人角色';
    for (const k of Object.keys(fields)) p[k] = vocab[k] ? (vocab[k].includes(data[k]) ? data[k] : '') : str(data[k]);
    p.tags = list(raw.tags);
    p.rig = str(raw.rig, 160);
    return p;
  }
  const refs = (c) => C.identityRefs(c);
  function migrate(c) {
    const old = c.profile || {};
    if (old.schema === 2) return;
    const sample = seeds[c.id];
    if (sample && oldNames.includes(c.name)) c.name = sample[0];
    const legacy = [...list(old.groups).filter((x) => topics.includes(x)), str(old.style)].filter(Boolean);
    const hair = [str(old.length), ...list(old.hair)].filter(Boolean).join(' · ');
    const preset = {
      snow: '半束长发',
      'cast-book': '中分长发',
      'char-qingyao': '高髻',
      'char-valkyrie': '冷银短发',
      'char-linwan': '黑色高马尾',
    }[c.id];
    if (!c.looks?.length && (hair || legacy.length || preset)) {
      c.looks = [
        { id: T.id(), name: legacy.join(' · ') || '初始造型', img: refs(c)[0].img, hair: hair || preset || '' },
      ];
    }
    const priorSampleTraits = ['利落短发，轮廓分明', '齐耳短发，平刘海', '自然短卷发'];
    if (c.id.startsWith('cast-study-') && priorSampleTraits.includes(c.fixedTraits?.[0]))
      c.fixedTraits = c.fixedTraits.slice(1);
    const oldTraits = {
      snow: '仅用原帖两图确认脸型与五官，半束长发，保留鬓边碎发',
      'cast-book': '中分长发，鬓边留碎发',
    };
    if (c.fixedTraits?.length === 1 && c.fixedTraits[0] === oldTraits[c.id]) c.fixedTraits = [];
    if (c.id === 'char-linwan' && c.fixedTraits?.[0] === '黑色高马尾，额前碎发随风散开') c.fixedTraits.shift();
    if (c.id === 'char-qingyao' && c.fixedTraits?.[0]?.startsWith('乌黑长发适配'))
      c.fixedTraits = c.fixedTraits.filter((x) => !/^乌黑长发|自动剥离/.test(x));
    if (c.id === 'char-valkyrie' && c.fixedTraits?.[0]?.startsWith('冷银短发配'))
      c.fixedTraits = c.fixedTraits.filter((x) => !/^冷银短发|支持无缝/.test(x));
    c.profile = profile(c);
  }
  const angles = ['正脸', '左斜侧', '右斜侧', '左侧脸', '右侧脸', '斜侧', '侧脸', '俯视', '仰视'];
  function angle(c, v) {
    const stored = c.photos?.find((x) => x.img === v.img)?.angle;
    if (stored) return stored;
    const n = Object.keys(c.slices || {}).find((k) => c.slices[k] === v.img);
    if (n != null) return { 5: '正脸', 6: '侧脸', 7: '斜侧', 8: '俯视', 9: '仰视' }[n] || '';
    if (c.id === 'char-linwan' && v.img === c.avatar) return '正脸';
    if (['char-valkyrie', 'char-qingyao'].includes(c.id) && v.img === c.avatar) return '斜侧';
    return '';
  }
  const appearance = (c) => c.looks?.find((v) => v.id === c.activeLook);
  const bodyKeys = ['build', 'height', 'shoulders', 'ratio'];
  const units = { height: ' cm', shoulders: ' cm', ratio: ' 头身' };
  const value = (p, k) => (p[k] ? p[k] + (units[k] || '') : '');
  const characteristics = (c) => {
    const p = profile(c);
    return [
      ...Object.keys(fields)
        .filter((k) => !['nature', 'gender', 'age'].includes(k) && p[k])
        .map((k) => fields[k] + ' ' + value(p, k)),
      ...(c.fixedTraits || []),
    ];
  };
  function setting(c) {
    const look = appearance(c),
      p = profile(c);
    const text = look
      ? [look.hair, look.color, look.makeup, look.accessory, look.age].filter(Boolean).join('，')
      : '';
    return {
      identityProfile: Object.fromEntries(
        ['nature', 'gender', 'age', 'face', 'skin', 'eyes', 'brows', 'pupils', 'nose', 'lips', 'marks']
          .filter((k) => p[k])
          .map((k) => [k, p[k]]),
      ),
      physical: Object.fromEntries([...bodyKeys, 'rig'].filter((k) => p[k]).map((k) => [k, p[k]])),
      look: look ? { id: look.id, name: look.name, text } : null,
    };
  }
  function fingerprint(c) {
    const p = profile(c);
    let h = 2166136261;
    const data = JSON.stringify([
      refs(c).map((v) => v.img),
      characteristics(c),
      p.rig,
      [0, 1, 2].map((i) => c.slices?.[i]),
    ]);
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36);
  }
  const tests = ['多角度', '换装', '表情', '光照'];
  const swatch = (s) =>
    vocab.skin.includes(s) ? `<i class="ac-swatch" style="--tone:${tones[vocab.skin.indexOf(s)]}"></i>` : '';
  const summary = (c) => {
    const p = profile(c);
    return [...p.groups, p.nature, p.gender, p.age, p.face, p.build].filter(Boolean).join(' · ') || '未分组';
  };
  const cancel = '<button data-close-dialog class="btn btn-secondary">取消</button>';
  function sources(c) {
    const rows = new Map();
    const add = (v) => {
      if (!v?.img || rows.has(v.img)) return;
      const post = CS.characters.posts().find((x) => x.sourceUrl === v.sourceUrl);
      const orig = post?.media.find((m) => m.img === v.img);
      rows.set(v.img, {
        ...v,
        title: post?.title || v.title || v.origin || CS.characters.source(c),
        name: orig?.label || v.name || v.label || '参考图',
      });
    };
    (c.photos || []).forEach(add);
    C.originalRefs(c).forEach(add);
    for (const [k, img] of Object.entries(c.slices || {})) {
      const entry = c.plateHistory?.[k]?.[c.plateVersion?.[k] ?? c.plateHistory[k].length - 1];
      if (entry && ['原帖', '用户导入', '导入', '作品'].includes(entry.origin)) add({ ...entry, img });
    }
    for (const v of refs(c)) if (!/推演/.test(v.label)) add(v);
    return [...rows.values()];
  }
  const photo = (v, extra = '') => `<img class="${extra}" src="${esc(v.img)}" alt="${esc(v.name || v.label || '')}">`;
  function pack(c, pool) {
    const link = (img) => pool.indexOf(img);
    return {
      photos: (c.photos || []).map(({ img, ...v }) => ({ ...v, image: link(img) })),
      looks: (c.looks || []).map(({ img, ...v }) => ({ ...v, image: link(img) })),
      activeLook: c.activeLook,
      checks: (c.checks || []).map(({ img, reference, ...v }) => ({
        ...v,
        current: v.base === fingerprint(c),
        image: link(img),
        reference: link(reference),
      })),
    };
  }
  function unpack(c, data, resolve, valid) {
    const rows = (key) => (Array.isArray(data[key]) ? data[key] : []);
    c.photos = rows('photos').map((v) => ({
      img: resolve(v.image),
      sourceUrl: valid(v.sourceUrl),
      name: str(v.name),
      title: str(v.title),
      angle: angles.includes(v.angle) ? v.angle : '',
    }));
    c.looks = rows('looks').map((v) => ({
      img: resolve(v.image),
      ...Object.fromEntries(
        ['id', 'name', 'hair', 'color', 'age', 'makeup', 'accessory', 'wear', 'wearName'].map((k) => [k, str(v[k])]),
      ),
    }));
    c.activeLook = c.looks.find((v) => v.id === data.activeLook)?.id;
    const base = fingerprint(c);
    c.checks = rows('checks')
      .filter((v) => tests.includes(v.test) && ['通过', '需修正'].includes(v.result))
      .map((v) => ({
        test: v.test,
        result: v.result,
        name: str(v.name),
        when: Number(v.when),
        note: str(v.note, 160),
        img: resolve(v.image),
        reference: resolve(v.reference),
        base: v.current ? base : 'history',
      }));
  }
  CS.actor = {
    vocab,
    migrate,
    profile,
    summary,
    angle,
    angles,
    fields,
    swatch,
    sources,
    setting,
    characteristics,
    pack,
    unpack,
  };
})();
