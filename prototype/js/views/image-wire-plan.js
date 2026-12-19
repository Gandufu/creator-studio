(function () {
  'use strict';
  const { imageSession: A, imageEngine: E, continuity: C, state, desks: D } = CS;
  const im = state.image;
  const board = () => im.wireBoard;
  const lastRun = () => board()?.runs[board().last];
  const title = () => board()?.title || '雪落窗前 · 双色试衣';
  function create() {
    const b = (im.wireBoard ??= { title: '雪落窗前 · 双色试衣', serial: 0, uploads: {}, runs: {} });
    b.canvasId ??= A.id();
    return b;
  }
  const defaults = {
    person: ['face2', 'face1'],
    wear: ['green', 'robe1', 'robe2', 'red', 'robe4', 'robe5'],
    pose: ['p0', 'p1', 'p2'],
    style: ['s-snow-light'],
  };
  const prompt = '木格窗外飞雪，侧逆光照亮发梢。保留人物与服饰细节。';
  const roles = { person: 'char', wear: 'costume', pose: 'pose', style: 'style', scene: 'main' };
  const poses = ['snow-side', 'snow-down', 'snow-stand'];
  function catalog(b) {
    const bank = {};
    const post = im.cases.find((x) => x.id === 'snow-post')?.sourceUrl;
    function put(id, kind, name, img, meta = {}) {
      if (img) bank[id] = { id, kind, name, img, ...meta };
    }
    put('face1', 'person', '雪宁 · 垂眸', E.path('snow-source1'), { asset: 'snow', source: post });
    put('face2', 'person', '雪宁 · 侧脸', E.path('snow-source2'), { asset: 'snow', source: post });
    for (const [i, c] of ['青瓷', '绛红'].entries()) {
      const asset = i ? 'snow-red-robe' : 'snow-dress';
      ['正面', '侧面', '背面'].forEach((view, j) =>
        put(j ? `robe${3 * i + j}` : i ? 'red' : 'green', 'wear', c + ' · ' + view, E.path('robe' + (3 * i + j)), {
          asset,
          variant: view,
          source: '服装推演',
          prompt: c + '交领，淡金滚边、白纱宽袖与浅色绒边。',
        }),
      );
    }
    poses.forEach((asset, i) =>
      put('p' + i, 'pose', ['侧身望雪', '低头捧雪', '背身起立'][i], `assets/atelier/wire-p${i}.png`, {
        asset,
        variant: '白模',
        view: '原机位',
        source: i === 2 ? '推演图提取' : '姿态提取',
      }),
    );
    for (const c of im.characters) {
      const refs = C.identityRefs(c);
      refs.forEach((f, i) =>
        put('c-' + c.id + '-' + i, 'person', c.name + (i ? ' · 辅助图' : ' · 身份主图'), f.img, {
          asset: c.id,
          source: f.sourceUrl,
          crop: CS.portrait.region(f),
          prompt: i
            ? ''
            : [...CS.actor.characteristics(c), CS.actor.setting(c).look?.text].filter(Boolean).join('。'),
          actorSetup: CS.actor.setting(c),
        }),
      );
    }
    for (const [kind, items] of [
      ['wear', im.refs.costume],
      ['pose', im.refs.pose],
      ['scene', im.refs.portrait],
    ]) {
      for (const x of items) {
        if (x.photoOnly) continue;
        if (['snow-dress', 'snow-red-robe'].includes(x.id) || poses.includes(x.id)) {
          if (x.id === 'snow-dress' && x.files?.at(-1))
            put('snow-detail', 'wear', '青瓷 · 细节', x.files.at(-1).img, {
              asset: x.id,
              source: x.sourceUrl,
              variant: '细节',
            });
          continue;
        }
        const files = x.files?.length ? x.files : [{ img: x.thumb, role: x.variants?.[0] }];
        files.forEach((f, i) =>
          put(kind + '-' + x.id + '-' + i, kind, [x.name, f.view, f.role].filter(Boolean).join(' · '), f.img, {
            asset: x.id,
            custom: !!x.files?.length && !x.atlasSeed,
            revision: f.revision,
            view: f.view,
            variant: f.role,
            transient: x.transient || ['案例', '作品'].includes(x.type),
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
    for (const kind of ['person', 'wear', 'pose', 'scene']) {
      groups[kind]?.forEach((x, i) => {
        const rule = {
          person: i
            ? '补充同一人的轮廓与发型，以第一张身份图为准。'
            : '锁定五官比例、脸型、发际线与年龄感，不继承服装和动作。',
          wear: '整套穿搭按此图还原，包含配饰、剪裁、领口、袖型、配色与面料结构。以图片为准，名称仅作辅助。',
          scene: '仅参考环境、光向与空间关系，排除人物与服装。',
          pose: '只取动作、重心、四肢朝向与镜头透视。忽略白模的材质、颜色和外形。',
        }[kind];
        refs.push({
          key: roles[kind],
          id: x.asset || x.id,
          referenceId: x.id,
          name: x.name,
          img: x.img,
          crop: kind === 'person' ? CS.portrait.region(x) : undefined,
          portraitRole: kind === 'person' ? (i ? 'auxiliary' : 'primary') : undefined,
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
      ...groups.person[0].actorSetup,
      approvedRefs: groups.person.map((x) => ({ img: x.img, label: x.name, crop: CS.portrait.region(x) })),
    };
    const input = {
      wire: true,
      task: 'matrix',
      model: m.model,
      ratio: '2:3',
      resolution: '2K',
      prompt: [m.prompt, m.notes?.[JSON.stringify(shot)]].filter(Boolean).join('\n'),
      locks: { char: true },
      charId: person.id,
      identity: person,
      lockedPerson: person,
      costumeIds: groups.wear.length ? [first('wear')] : [],
      poseIds: groups.pose.length ? [first('pose')] : [],
      poseVariant: groups.pose[0]?.variant || '',
      poseView: groups.pose[0]?.view || '',
      styleId: style?.id || null,
      styleMix: style?.grade?.mix ?? 55,
      stylePreset: '',
      expression: '',
      mainId: groups.scene?.length ? first('scene') : null,
      mainRole: '场景',
    };
    const r = {
      input,
      style,
      order,
      type: '人物',
      name: [person.name, groups.wear[0]?.name, groups.pose[0]?.name].filter(Boolean).join(' · '),
      refs: C.mergeRefs(refs),
      wireInputs: shot,
    };
    r.bindings = CS.imageLinks.read(r);
    Object.assign(r.bindings[0], {
      locks: Object.keys(m.locks || {}).filter((k) => m.locks[k]),
      poseChannel: input.poseVariant,
      poseView: input.poseView,
      costumeRefs: [...shot.wear],
      poseRefs: [...shot.pose],
    });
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
      a.refs.every(
        (ref, i) =>
          ref.img === b.refs[i].img &&
          ref.id === b.refs[i].id &&
          JSON.stringify(ref.crop) === JSON.stringify(b.refs[i].crop),
      ) &&
      JSON.stringify([a.style?.swatches, a.style?.grade]) === JSON.stringify([b.style?.swatches, b.style?.grade])
    );
  }
  function prior(b, m, r) {
    for (const run of [b.runs[m.id], ...(b.past || []).filter((v) => v.branch === m.id)]) {
      const found = run?.items.find((o) => same(r, o.recipe));
      if (found) return found;
    }
  }
  function sample(r) {
    const v = r.wireInputs;
    if (
      v.scene?.length ||
      r.input.prompt !== prompt ||
      !['face1,face2', 'face2,face1'].includes(v.person.join()) ||
      !v.wear.every((id) =>
        (v.wear[0] === 'red' ? ['red', 'robe4', 'robe5'] : ['green', 'robe1', 'robe2']).includes(id),
      ) ||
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
    const origin = red ? '局部换色' : i === 2 ? 'AI 推演' : '已有参考';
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
  function keepRun(b, m, run) {
    b.past ??= [];
    const old = b.runs[m.id];
    run.canvasId = b.canvasId;
    if (old?.workId) run.workId = old.workId;
    if (old && old.id !== run.id) b.past.unshift({ ...old, branch: m.id });
    b.runs[m.id] = run;
    state.wireReview = b.last = m.id;
  }
  async function review(b, m, plans, index, root, graph, trial = false, destination = 'review') {
    const items = [];
    for (const r of plans) {
      if (trial && r.order !== index) continue;
      const previous = prior(b, m, r);
      if (previous && !items.some((x) => x.id === previous.id)) {
        const o = structuredClone(previous);
        o.recipe.order = r.order;
        o.recipe.ticket = r.ticket;
        for (const v of o.versions)
          if (v.recipe) {
            v.recipe.order = r.order;
            v.recipe.ticket = r.ticket;
          }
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
    keepRun(b, m, {
      id: A.id(),
      items,
      draft,
      active: trial ? 0 : index,
      branch: m.id,
      created: Date.now(),
      remaining: trial ? plans : null,
    });
    if (destination !== 'wire') b.shelfTab = 'outputs';
    A.persist();
    CS.light?.publish(items.at(-1), true);
    if (destination === 'wire') return b.runs[m.id];
    state.desk = destination;
    CS.render();
  }
  async function finishTrial(run, inline = false) {
    const anchor = run.items[0],
      v = A.frame(anchor);
    if (!run.remaining || v.pending || v.review?.result !== '通过') return;
    const b = board(),
      m = { id: run.branch },
      items = [];
    for (const r of run.remaining) {
      let o = r.order === anchor.recipe.order ? anchor : structuredClone(prior(b, m, r));
      if (!o) o = await materialize(r);
      o.recipe.order = r.order;
      o.recipe.ticket = r.ticket;
      for (const f of o.versions)
        if (f.recipe) {
          f.recipe.order = r.order;
          f.recipe.ticket = r.ticket;
        }
      items.push(o);
    }
    if (
      (inline ? b.runs[run.branch] !== run : A.batch !== run) ||
      A.frame(anchor) !== v ||
      v.review?.result !== '通过' ||
      !run.remaining
    )
      return;
    run.approval = { order: anchor.recipe.order, img: v.img, id: anchor.id, version: anchor.version };
    run.items = items;
    run.remaining = null;
    CS.light?.publish(items.at(-1), true);
    run.active = anchor.recipe.order;
    if (!inline) A.choose(run.active);
    A.persist();
    if (!inline) CS.render();
  }
  function reopen(w, index) {
    const b = create(),
      g = structuredClone(w.draft.wire),
      map = new Map();
    const selected = index == null ? null : w.shots[index];
    if (selected) {
      const shot = selected.recipe.wireInputs;
      for (const n of g.nodes) {
        if (shot[n.type]) {
          n.ids = [...shot[n.type]];
          n.off = [];
          n.each = false;
        }
        if (n.type === 'mix') {
          n.mode = 'one';
          n.prompt = selected.recipe.input.prompt;
          n.notes = {};
        }
        n.active = 0;
      }
    }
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
    const picked = structuredClone(selected ? [selected] : w.shots);
    if (selected) {
      picked[0].recipe.order = 0;
      for (const v of picked[0].versions) if (v.recipe) v.recipe.order = 0;
    }
    b.runs[m.id] = {
      id: A.id(),
      items: picked,
      branch: m.id,
      canvasId: b.canvasId,
      created: Date.now(),
      draft: {
        ...structuredClone(w.draft),
        wire: { nodes: structuredClone(g.nodes), links: g.links.map((edge) => edge.map((id) => map.get(id))) },
        trialIndex: 0,
      },
      active: 0,
    };
    b.focus = m.id;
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
    same,
    sample,
    review,
    finishTrial,
    keepRun,
    reopen,
  };
})();
