(function () {
  'use strict';
  const { imageSession: A, imageEngine: E, continuity: C, state, desks: D } = CS;
  const im = state.image;
  const board = () => im.wireBoards?.[A.space()];
  const lastRun = () => board()?.runs[board().last];
  const title = () => board()?.title || '雪落窗前 · 双色试衣';
  function create() {
    im.wireBoards ??= {};
    return (im.wireBoards[A.space()] ??= { title: '雪落窗前 · 双色试衣', serial: 0, uploads: {}, runs: {} });
  }
  const defaults = {
    person: ['face1', 'face2'],
    wear: ['green', 'red'],
    pose: ['p0', 'p1', 'p2'],
    style: ['s-snow-light'],
  };
  const prompt = '木格窗外飞雪，侧逆光照亮发梢。保留人物与服饰细节。';
  const roles = { person: 'char', wear: 'costume', pose: 'pose', style: 'style' };
  const poses = ['snow-side', 'snow-down', 'snow-stand'];
  function catalog(b) {
    const bank = {};
    const post = im.cases.find((x) => x.id === 'snow-post')?.sourceUrl;
    function put(id, kind, name, img, meta = {}) {
      if (img) bank[id] = { id, kind, name, img, ...meta };
    }
    put('face1', 'person', '原帖 · 垂眸', E.path('snow-source1'), { asset: 'snow', source: post });
    put('face2', 'person', '原帖 · 侧脸', E.path('snow-source2'), { asset: 'snow', source: post });
    for (const [i, c] of ['青瓷', '绛红'].entries()) {
      const asset = i ? 'snow-red-robe' : 'snow-dress';
      ['正面', '侧面', '背面'].forEach((view, j) =>
        put(j ? `robe${3 * i + j}` : i ? 'red' : 'green', 'wear', c + ' · ' + view, E.path('robe' + (3 * i + j)), {
          asset,
          source: '服装推演',
          prompt: c + '交领，淡金滚边、白纱宽袖与浅色绒边。',
        }),
      );
    }
    poses.forEach((asset, i) =>
      put('p' + i, 'pose', ['侧身望雪', '低头捧雪', '背身起立'][i], `assets/atelier/wire-p${i}.png`, {
        asset,
        source: i === 2 ? '推演图提取' : '原帖姿态提取',
      }),
    );
    for (const c of im.characters) {
      const refs = c.approvedRefs?.length
        ? c.approvedRefs
        : c.id === 'snow'
          ? []
          : [{ img: c.avatar, label: '主图' }];
      refs.forEach((f, i) =>
        put('c-' + c.id + '-' + i, 'person', c.name + ' · ' + (f.label || i + 1), f.img, {
          asset: c.id,
          source: c.sourceUrl,
          prompt: c.fixedTraits?.join('。'),
        }),
      );
    }
    for (const [kind, items] of [
      ['wear', im.refs.costume],
      ['pose', im.refs.pose],
    ]) {
      for (const x of items) {
        const files = x.files?.length ? x.files : [{ img: x.thumb, role: x.variants?.[0] }];
        files.forEach((f, i) =>
          put(kind + '-' + x.id + '-' + i, kind, [x.name, f.view, f.role].filter(Boolean).join(' · '), f.img, {
            asset: x.id,
            source: x.sourceUrl || x.source,
            prompt: x.prompt,
          }),
        );
      }
    }
    for (const style of im.styles)
      put('s-' + style.id, 'style', style.name, style.files[0]?.img, { style, asset: style.id });
    return Object.assign(bank, b.uploads);
  }
  function styleOf(rows) {
    if (!rows.length) return;
    const presets = rows.map((v) => v.style);
    if (rows.length === 1 && presets[0]) return structuredClone(presets[0]);
    return {
      id: rows.map((x) => x.id).join('+'),
      name: rows.map((x) => x.name).join(' + '),
      prompt:
        presets
          .map((x) => x?.prompt)
          .filter(Boolean)
          .join('。') || '统一画面色调和光影',
      files: rows.flatMap((v) => v.style?.files || [{ img: v.img, role: '取色与光影' }]),
    };
  }
  function compile(m, shot, order, bank) {
    const refs = [],
      style = styleOf(shot.style.map((id) => bank[id]));
    const groups = Object.fromEntries(Object.entries(shot).map(([k, ids]) => [k, ids.map((id) => bank[id])]));
    for (const kind of ['person', 'wear', 'pose']) {
      groups[kind].forEach((x, i) => {
        const rule = {
          person: i
            ? '补充同一人的轮廓与发型，以第一张身份图为准。'
            : '锁定五官比例、脸型、发际线与年龄感，不继承服装和动作。',
          wear: '仅参考服装，保持剪裁、领口、袖型、配色与面料结构。',
          pose: '只取姿态、重心、肢体朝向与透视，不保留白模外观。',
        }[kind];
        refs.push({
          key: roles[kind],
          id: x.asset || x.id,
          name: x.name,
          img: x.img,
          source: x.source || null,
          rule: rule + (x.prompt || ''),
        });
      });
    }
    if (style) refs.push(...C.styleRefs(style));
    const first = (k) => groups[k][0].asset || groups[k][0].id;
    const person = {
      id: first('person'),
      name: groups.person[0].name,
      avatar: groups.person[0].img,
      fixedTraits: [],
      approvedRefs: groups.person.map((x) => ({ img: x.img, label: x.name })),
    };
    const input = {
      wire: true,
      task: 'matrix',
      model: m.model,
      ratio: '2:3',
      resolution: '2K',
      prompt: m.prompt,
      locks: { char: true },
      charId: person.id,
      identity: person,
      lockedPerson: person,
      costumeIds: [first('wear')],
      poseIds: [first('pose')],
      poseVariant: '白模',
      poseView: '参考机位',
      styleId: style?.id || null,
      styleMix: style?.grade?.mix ?? 55,
      stylePreset: '',
      expression: '',
      mainId: null,
    };
    const r = {
      input,
      style,
      order,
      type: '人物',
      name: groups.wear[0].name + ' · ' + groups.pose[0].name,
      refs: C.mergeRefs(refs),
      wireInputs: shot,
    };
    r.directive = C.directive(r);
    return D.compile(r);
  }
  // Order and canvas coordinates do not affect a shot's identity.
  function same(a, b) {
    return (
      a.input.ratio === b.input.ratio &&
      a.input.resolution === b.input.resolution &&
      a.text === b.text &&
      a.input.model === b.input.model &&
      a.refs.length === b.refs.length &&
      a.refs.every((ref, i) => ref.img === b.refs[i].img && ref.id === b.refs[i].id) &&
      JSON.stringify([a.style?.swatches, a.style?.grade]) === JSON.stringify([b.style?.swatches, b.style?.grade])
    );
  }
  function prior(b, m, r) {
    return b.runs[m.id]?.items.find((o) => same(r, o.recipe));
  }
  function sample(r) {
    const v = r.wireInputs;
    if (
      r.input.prompt !== prompt ||
      v.person.join() !== 'face1,face2' ||
      v.wear.length !== 1 ||
      v.pose.length !== 1 ||
      !['red', 'green'].includes(v.wear[0])
    )
      return;
    const i = defaults.pose.indexOf(v.pose[0]);
    if (i < 0 || (r.style && (!r.style.swatches || v.style.length !== 1))) return;
    const red = v.wear[0] === 'red';
    const src = red
      ? `assets/atelier/wire-red${[4, 3, 5][i]}.png`
      : E.path(['snow-source2', 'snow-source1', 'snow-shot2'][i]);
    const origin = red ? '局部换色' : i === 2 ? 'AI 推演' : '原帖照片';
    return { img: src, origin };
  }
  async function materialize(r) {
    let v = sample(r);
    if (!v) return A.produce(r);
    if (r.style) {
      const options = C.settings(r.style, C.gradeOf(r.style, r.input.styleMix));
      try {
        v = { img: await E.process(v.img, options), origin: '本地调色' };
      } catch {
        return A.produce(r);
      }
    }
    return { id: A.id(), recipe: r, picked: true, version: 0, versions: [v] };
  }
  async function review(b, m, plans, index, root, graph) {
    const items = [];
    for (const r of plans) {
      const previous = prior(b, m, r);
      if (previous && !items.some((x) => x.id === previous.id)) {
        const o = structuredClone(previous);
        o.recipe.order = r.order;
        for (const v of o.versions) if (v.recipe) v.recipe.order = r.order;
        items.push(o);
      } else items.push(await materialize(r));
    }
    if (!root.isConnected || board() !== b) return;
    const keep = new Set([
      m.id,
      ...graph.links.filter(([, to]) => to === m.id).map(([from]) => from),
      ...graph.links.filter(([from]) => from === m.id).map(([, to]) => to),
    ]);
    const snapshot = structuredClone({
      nodes: graph.nodes.filter((n) => keep.has(n.id)),
      links: graph.links.filter(([from, to]) => keep.has(from) && keep.has(to)),
    });
    const draft = {
      title: b.title,
      wire: snapshot,
      trialIndex: index,
      model: m.model,
      ratio: '2:3',
      resolution: '2K',
      task: 'matrix',
    };
    b.runs[m.id] = { id: A.id(), items, draft, active: index };
    state.wireReview = b.last = m.id;
    A.persist();
    D.nav('review');
  }
  function reopen(w, index) {
    state.projectFilter = w.projectId;
    const b = create(),
      g = structuredClone(w.draft.wire),
      map = new Map();
    const y = Math.max(0, ...(b.graph?.nodes || []).map((n) => n.y + 665));
    const top = Math.min(...g.nodes.map((n) => n.y));
    for (const n of g.nodes) {
      const id = 'n' + ++b.serial;
      map.set(n.id, id);
      n.id = id;
      n.y += y - top;
    }
    b.graph ??= { nodes: [], links: [] };
    b.graph.nodes.push(...g.nodes);
    b.graph.links.push(...g.links.map((edge) => edge.map((id) => map.get(id))));
    const m = g.nodes.find((n) => n.type === 'mix');
    b.last = m.id;
    b.runs[m.id] = {
      id: A.id(),
      items: structuredClone(w.shots),
      draft: structuredClone(w.draft),
      active: index || 0,
    };
    delete b.view;
    CS.navigate('img-studio', 'wire');
  }
  CS.wirePlan = {
    board,
    lastRun,
    title,
    create,
    defaults,
    prompt,
    catalog,
    compile,
    prior,
    sample,
    review,
    reopen,
  };
})();
