(function () {
  'use strict';
  const { state, imageSession: A, photoPlan: P, photos, wirePlan: W } = CS;
  const im = state.image;
  const kinds = { person: '人像', wear: '衣服', pose: '动作', template: '模板' };
  const reserved = {
    person: ['snow', 'cast-book', 'char-linwan'],
    wear: ['snow-dress', 'snow-red-robe', 'outfit-coat'],
    pose: ['snow-down', 'snow-stand', 'study-book0', 'snow-side', 'study-book1', 'study-pine1'],
    template: ['snow-post', 'x-book', 'x-night', 'x-robe', 'x-river', 'x-pine', 'x-bloom'],
  };
  const data = () => (im.creator ??= { numbers: structuredClone(reserved), groups: [], events: [], serial: 0 });
  const pad = (n) => String(n).padStart(3, '0');
  function code(kind, id) {
    if (!id) return '';
    const list = data().numbers[kind];
    if (!list.includes(id)) list.push(id);
    return pad(list.indexOf(id) + 1);
  }
  function items(kind) {
    if (kind === 'template') return CS.shelf.posts().filter((p) => p.media?.some((m) => m.img));
    if (kind === 'person') return im.characters.filter((p) => !p.transient && CS.continuity.identityRefs(p)[0]?.img);
    return CS.reference.options(kind === 'pose' ? 'pose' : 'costume');
  }
  function lookup(kind, n) {
    const id = data().numbers[kind][Number(n) - 1];
    const raw = id && items(kind).find((r) => r.id === id);
    if (!raw) return null;
    if (kind === 'template') return raw;
    return photos.find(kind, id);
  }
  function number(kind, obj) {
    const id = kind === 'person' ? obj?.cardId : obj?.asset;
    return id ? code(kind, id) : '';
  }
  function log(g, action, detail = '', index = null) {
    const e = { id: A.id(), group: g.id, at: Date.now(), action, detail, index };
    data().events.unshift(e);
    g.updated = e.at;
  }
  function describeRecipe(r) {
    const a = r.cast?.A || {};
    return Object.keys(kinds)
      .slice(0, 3)
      .map((k) => {
        const id = number(k, a[k]);
        return kinds[k] + (id ? ' ' + id : a[k] ? ' · 临时参考' : ' · 随机');
      })
      .join('　');
  }
  const imageOf = (o) => A.frame(o).img;
  const recipeOf = (o) => A.frame(o).recipe || o.recipe;
  function register(work, meta = {}) {
    const f = work.draft.photoSetup,
      d = data(),
      groups = [];
    for (let i = 0; i < (f.set ? f.count : 1); i++) {
      const groupItems = work.shots.slice(i * P.size(f), (i + 1) * P.size(f));
      const old = d.groups.find((g) => g.workId === work.id && g.ordinal === i && g.status === 'pending');
      const r = recipeOf(groupItems[0]);
      const title =
        meta.titles?.[i] || meta.title || work.title + (f.set && f.count > 1 ? ' · 第 ' + (i + 1) + ' 组' : '');
      const prior = d.groups.find((g) => g.workId === work.id && g.ordinal === i);
      if (
        prior &&
        prior.items.length === groupItems.length &&
        prior.items.every(
          (o, j) => imageOf(o) === imageOf(groupItems[j]) && recipeOf(o).text === recipeOf(groupItems[j]).text,
        )
      ) {
        groups.push(prior);
        continue;
      }
      const g = old || {
        id: A.id(),
        serial: ++d.serial,
        workId: work.id,
        ordinal: i,
        comments: [],
        status: 'pending',
      };
      const snapshot = structuredClone(groupItems);
      Object.assign(g, {
        title,
        items: snapshot,
        status: 'pending',
        meta: structuredClone(meta),
        request: meta.request || f.note || describeRecipe(r),
        time: Date.now(),
      });
      if (!old) d.groups.unshift(g);
      log(g, old ? '调整搭配' : '接收指令', g.request);
      if (meta.source) log(g, meta.x ? '匹配 X 样例' : '选用模板', meta.source.title + ' · ' + meta.source.use);
      log(g, '绑定参考', describeRecipe(r));

      log(g, '送审', g.items.length + ' 张 · 本地预览');
      groups.push(g);
    }
    A.persist();
    return groups;
  }
  function approve(g) {
    if (g.status !== 'pending') return;
    const post = {
      id: 'gallery-' + A.id(),
      title: g.title,
      workId: g.workId,
      photoGroup: g.ordinal,
      source: '创作台',
      author: '',
      model: '本地预览',
      category: '人像摄影',
      rights: '待核对',
      status: '草稿',
      galleryStyle: g.meta.theme || '',
      tags: [],
      promptOriginal: g.request,
      cover: imageOf(g.items[0]),
      media: g.items.map((o, i) => ({
        img: imageOf(o),
        label: CS.desks.pad(i),
        ...CS.imageLinks.metadata(o),
        promptOverride: recipeOf(o).text,
      })),
    };
    (W.create().gallery ??= []).unshift(post);
    CS.albums.assign(CS.shelf.posts());
    CS.albums.resetView(g.items.length > 1);
    g.status = 'approved';
    g.postId = post.id;
    log(g, '通过入库', '模板 ' + code('template', post.id) + ' · ' + g.items.length + ' 张');
    A.persist();
  }
  async function run(f, meta) {
    const setup = P.snapshot(f),
      plans = P.recipes(setup);
    const { result } = await CS.photoSamples.sample(
      setup,
      plans,
      [],
      plans.map((_, i) => i),
    );
    const shots = plans.map((recipe, i) => ({
      id: A.id(),
      version: 0,
      picked: true,
      recipe,
      versions: [{ recipe, ...result[i] }],
    }));
    return register({ id: 'job-' + A.id(), title: meta.title, shots, draft: { photoSetup: setup } }, meta);
  }
  async function init() {
    const d = data();
    for (const k in kinds) items(k).forEach((r) => code(k, r.id));
    if (!d.seeded) {
      d.seeded = true;
      const f = photos.empty();
      f.set = true;
      f.count = 3;
      f.cast.A.person = lookup('person', 1);
      P.prepare(f);
      const poseIds = [
        ['snow-side', 'snow-down', 'snow-stand', 'study-book0', 'study-book1', 'study-pine1'],
        ['snow-down', 'snow-side', 'snow-stand', 'study-robe0', 'study-robe1', 'study-bloom0'],
        ['study-night0', 'study-river1', 'study-pine1', 'study-book0', 'study-bloom0', 'study-robe1'],
      ];
      poseIds.forEach((ids, n) => {
        f.groups[n].A.wear = lookup('wear', n + 1);
        f.groups[n].A.poses = ids.map((id) => photos.find('pose', id));
      });
      const x = lookup('template', 1);
      await run(f, {
        title: '雪日',
        titles: ['雪落窗前', '红衣听雪', '湖畔冬日'],
        theme: '冬日逆光',
        request: '人像 001，参考雪落窗前。三组，每组六张，每组换一套穿搭，动作各不相同。',
        x: true,
        example: true,
        source: x && { title: x.title, url: x.sourceUrl, use: '参考窗前逆光和雪景', id: x.id },
      });
      d.groups.reverse();
    }
    for (const work of im.works.filter((w) => w.draft?.photoSetup && w.shots?.length)) {
      if (!d.groups.some((g) => g.workId === work.id)) {
        const added = register(work);
        for (const g of added) {
          const post = CS.shelf.posts().find((p) => p.workId === work.id && p.photoGroup === g.ordinal);
          if (post) {
            g.status = 'approved';
            g.postId = post.id;
          }
          g.time = work.saved || g.time;
        }
      }
    }
    A.persist();
  }
  CS.creator = {
    data,
    code,
    number,
    kinds,
    items,
    lookup,
    log,
    register,
    approve,
    run,
    init,
    recipeOf,
    imageOf,
    pad,
  };
})();
