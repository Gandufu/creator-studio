(function () {
  'use strict';
  const {
    series,
    desks: { pad },
  } = CS;
  const sides = (f) => (f.pair ? ['A', 'B'] : ['A']);
  const size = (f) => (f.set ? f.each : 1);
  const total = (f) => size(f) * (f.set ? f.count : 1);
  const row = () => ({ A: { poses: [] }, B: { poses: [] }, notes: [] });
  const title = (f, g, i) => (f.set ? `第 ${g + 1} 组 · 第 ${pad(i)} 张` : '单张');

  // Keep the original, shared outfit and pose when reopening an earlier photo setup.
  function prepare(f) {
    if (!f.groups) {
      f.groups = [];
      if (f.set)
        for (let n = 0; n < f.count; n++) {
          const group = row();
          for (const s of sides(f)) {
            group[s].wear = f.cast[s].wear;
            if (f.cast[s].pose) group[s].poses = Array(f.each).fill(f.cast[s].pose);
          }
          f.groups.push(group);
        }
    }
    if (f.set && !f.groups.length) {
      const first = row();
      for (const s of sides(f)) {
        first[s].wear = f.cast[s].wear;
        if (f.cast[s].pose) first[s].poses[0] = f.cast[s].pose;
      }
      f.groups.push(first);
    }
    if (f.set) while (f.groups.length < f.count) f.groups.push(row());
    f.g = Math.min(f.g || 0, f.count - 1);
    f.i = Math.min(f.i || 0, f.each - 1);
    return f;
  }
  function role(f, s, g = f.g, i = f.i) {
    if (!f.set) return f.cast[s];
    const part = f.groups[g][s];
    return { person: f.cast[s].person, wear: part.wear, pose: part.poses[i] };
  }
  function select(f, g, i) {
    if (!f.set) return;
    f.g = g;
    f.i = i;
  }
  function assign(f, s, key, value, g = f.g, i = f.i) {
    if (!f.set || key === 'person') f.cast[s][key] = value;
    else {
      select(f, g, i);
      if (key === 'wear') f.groups[g][s].wear = value;
      else f.groups[g][s].poses[i] = value;
    }
  }
  function nextEmpty(f, s, k, g, i) {
    if (!f.set) return null;
    if (k === 'pose') {
      for (let n = i + 1; n < f.each; n++) if (!f.groups[g][s].poses[n]) return { g, i: n };
    } else if (k === 'wear') {
      for (let n = g + 1; n < f.count; n++) if (!f.groups[n][s].wear) return { g: n, i: 0 };
    }
    return null;
  }

  // A saved work contains only visible people and positions. Drafts retain hidden cells while resizing.
  function snapshot(source) {
    const f = prepare(structuredClone(source));
    if (!f.pair) f.cast.B = {};
    if (!f.set) f.groups = [];
    else {
      f.groups = f.groups.slice(0, f.count);
      for (const s of sides(f)) f.cast[s] = { person: f.cast[s].person };
      for (const group of f.groups) {
        if (!f.pair) group.B = { poses: [] };
        for (const side of sides(f)) group[side].poses = group[side].poses.slice(0, f.each);
        group.notes = group.notes.slice(0, f.each);
      }
    }
    if (f.edits)
      for (const key of Object.keys(f.edits)) {
        const [g, i] = key.split('-').map(Number);
        if (f.set ? key === 'single' || g >= f.count || i >= f.each : key !== 'single') delete f.edits[key];
      }
    return f;
  }

  function prompt(f, recipe, g, i) {
    const { refs, cast } = recipe;
    const ref = (key, x) => {
      const n = refs.findIndex((r) => (r.parts || [r]).some((p) => p.key === key && p.id === x.id));
      return '图' + (n + 1);
    };
    const goal = f.pair ? '两位人物同框的照片' : '完整的单人人像';
    const lines = [
      '你是一位专业人像摄影师兼视觉导演。让光线、构图与人物神态协调，优先遵守指定参考。',
      (refs.length ? '请根据提供的 ' + refs.length + ' 张参考图，' : '请') + '生成一张' + goal + '。',
    ];
    if (f.set) lines.push(title(f, g, i) + '。所有组沿用各自的人物身份，同组服装保持一致。');
    for (const side of sides(f)) {
      const { person, wear, pose } = cast[side];
      const part = (label, text) =>
        lines.push('• ' + (f.pair ? (side === 'A' ? '左侧' : '右侧') : '') + label + '　' + text);
      if (person)
        part(
          '人物',
          `使用${ref('char', person)}中的${person.name}，保持脸型、五官比例、肤色、发型和发色一致，忽略原有服装和动作。`,
        );
      else
        part(
          '人物',
          '随机生成一位五官完整、神态自然的人物。' + (f.set ? '以首次生成的形象为准，跨组保持同一张脸和发型。' : ''),
        );
      if (wear)
        part(
          '服装',
          `穿上${ref('costume', wear)}的整套服装及配饰（${wear.name}），颜色、版型、面料和叠穿结构以图片为准。`,
        );
      else part('服装', f.set ? '为本组随机搭配一套衣服，组内保持一致，组间更换穿搭。' : '随机搭配适合人物的服装。');
      if (pose) {
        const action = [pose.name, pose.angle].filter(Boolean).join('，');
        part(
          '姿势',
          `以${ref('pose', pose)}为动作参考（${action}），保留身体朝向、重心、关节位置和机位，不沿用白模的材质或肤色。`,
        );
      } else {
        part('姿势', f.set && f.each > 1 ? '随机安排自然动作，避开本组其他照片已用的姿势。' : '随机安排自然动作。');
      }
    }
    if (f.refs.length)
      lines.push(
        '• 画面参考　' +
          f.refs.map((x) => ref('main', x)).join('、') +
          '只参考构图、光线和空间，不套用原人物、服装或动作。',
      );
    if (f.note.trim()) lines.push(f.note.trim());
    lines.push('肤色和光线统一，人物比例自然，手指结构准确。画面不含文字、标志或水印。');
    return lines.join('\n');
  }
  function build(f, g = f.g, i = f.i) {
    const actors = sides(f),
      name = title(f, g, i),
      group = series.group(name);
    group.style = null;
    // Each numbered slot supplies one primary image. Keep extra views in the library.
    group.cast = {};
    for (const side of actors) {
      const part = role(f, side, g, i);
      group.cast[side] = {};
      for (const k of ['person', 'wear', 'pose']) {
        if (!part[k]) continue;
        const { views, ...primary } = part[k];
        group.cast[side][k] = primary;
      }
    }
    group.locks = Object.fromEntries(
      actors.map((s) => [s, Object.fromEntries(['person', 'wear', 'pose'].map((k) => [k, !!group.cast[s][k]]))]),
    );
    const base = f.refs.length ? { ...f.refs[0], views: f.refs.slice(1) } : null;
    const shot = series.shot(base, actors);
    shot.title = name;
    group.rows = [shot];
    const recipe = series.compile(group, shot);
    recipe.order = f.set ? g * f.each + i : 0;
    recipe.groupIndex = f.set ? g : 0;
    recipe.photoIndex = f.set ? i : 0;
    const auto = prompt(f, recipe, g, i);
    const key = f.set ? g + '-' + i : 'single';
    const saved = f.edits?.[key];
    const signature = JSON.stringify([auto, recipe.refs.map((x) => x.id)]);
    const manual = saved?.signature === signature || !!saved?.append;
    recipe.text = saved?.signature === signature ? saved.text : saved?.append ? auto + saved.append : auto;
    recipe.input.prompt = recipe.text;
    recipe.note = recipe.text;
    return { recipe, auto, key, signature, manual };
  }
  const recipes = (f) =>
    Array.from({ length: total(f) }, (_, i) => build(f, Math.floor(i / size(f)), i % size(f)).recipe);
  function matches(recipe, old) {
    return (
      !!recipe &&
      !!old &&
      old.text === recipe.text &&
      old.refs.length === recipe.refs.length &&
      recipe.refs.every((ref, i) => {
        const other = old.refs[i];
        return (
          ref.id === other.id && ref.img === other.img && JSON.stringify(ref.crop) === JSON.stringify(other.crop)
        );
      })
    );
  }
  function changes(f, work, plans = recipes(f)) {
    const saved = work?.draft?.photoSetup;
    const compatible =
      saved &&
      f.set === saved.set &&
      f.pair === saved.pair &&
      (!f.set || (f.count === saved.count && f.each === saved.each));
    const changed = plans.flatMap((r, i) => (compatible && matches(r, work.shots?.[i]?.recipe) ? [] : [i]));
    const trial = f.trial;
    const reuseTrial =
      f.set &&
      plans.length > 1 &&
      trial &&
      matches(plans[trial.index], trial.recipe) &&
      f.each === trial.each &&
      f.count === trial.count;
    const update = compatible && changed.length > 0 && changed.length < plans.length;
    const indices = update ? changed : plans.flatMap((_, i) => (reuseTrial && i === trial.index ? [] : [i]));
    return { indices, update, reuseTrial, compatible, changed };
  }
  CS.photoPlan = {
    matches,
    changes,
    prepare,
    snapshot,
    select,
    assign,
    role,
    nextEmpty,
    build,
    recipes,
    title,
    sides,
    size,
    total,
  };
})();
