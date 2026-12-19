(function () {
  'use strict';
  const { photoPlan: P, imageEngine: E } = CS;
  const random = (items) => items[Math.floor(Math.random() * items.length)];
  const file = (sheet, index) => E.path('set-' + sheet + '-' + index);
  const examples = [
    ['snow-dress', 'robes', 0, ['study-book0', 'study-book1', 'study-pine1']],
    ['snow-red-robe', 'robes', 3, ['study-robe0', 'study-robe1', 'study-bloom0']],
    [
      'outfit-coat',
      'coat',
      0,
      ['study-night0', 'study-river1', 'study-pine1', 'study-book0', 'study-bloom0', 'study-robe1'],
    ],
  ];
  function catalog() {
    const rows = CS.shelf
      .posts()
      .filter((post) => ['album-winter', 'album-ridge', 'album-mist'].includes(post.id))
      .flatMap((post) => post.media.map((m) => ({ img: m.img, ...CS.albums.bindings(post, m)[0] })));
    for (const [costumeId, sheet, index, poses] of examples) {
      poses.forEach((poseId, i) =>
        rows.push({ characterId: 'snow', costumeId, poseId, img: file(sheet, index + i) }),
      );
    }
    return rows;
  }
  async function layout(rows) {
    const height = rows.length === 1 ? 780 : 540;
    const canvas = E.canvas(1080, height * rows.length),
      ctx = canvas.getContext('2d');
    ctx.fillStyle = '#181c26';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const [row, files] of rows.entries()) {
      const width = 1080 / files.length;
      const images = await Promise.all(files.map((src) => E.load(src)));
      images.forEach((pic, j) =>
        E.fit(ctx, pic, j * width + 3, row * height + 3, width - 6, height - 6, j === 0 && files.length > 1),
      );
    }
    return E.jpeg(canvas);
  }

  // The simulated cast and outfits are never added to the creator's actual references.
  async function sample(f, plans, kept, indices, prior, previous) {
    const rows = catalog(),
      sides = P.sides(f);
    const people = sides.map((s) => f.cast[s].person?.cardId || f.cast[s].person?.asset || f.cast[s].person?.id);
    const clothes = {};
    const used = new Set(kept.filter(Boolean).map((v) => v.img));
    const scene = plans[0].cast.A;
    const twoRefs =
      !f.pair && !f.set && !scene.person && scene.wear?.asset === 'snow-dress' && scene.pose?.asset === 'snow-side';
    for (const i of people.keys()) {
      if (people[i]) continue;
      const candidates = ['snow', 'char-linwan'].filter((x) => !people.includes(x));
      const prev = prior?.randomPeople?.[i];
      const unseen = candidates.filter((x) => x !== previous?.people?.[i]);
      people[i] = candidates.includes(prev) ? prev : random(unseen.length ? unseen : candidates);
    }
    function pick(role, side, plan) {
      if (twoRefs) {
        const pool = Array.from({ length: 6 }, (_, i) => file('cast', i)).filter((img) => img !== previous?.portrait);
        return { src: random(pool) };
      }
      const id = people[side],
        group = plan.groupIndex;
      const list = rows.filter((x) => x.characterId === id);
      if (!list.length) return { src: role.person?.img, proof: true };
      const outfits = [...new Set(list.map((x) => x.costumeId).filter(Boolean))];
      const key = side + '-' + group;
      if (!clothes[key]) {
        const last = clothes[side + '-' + (group - 1)];
        const options = outfits.filter((x) => x !== last && x !== previous?.clothes?.[key]);
        clothes[key] = role.wear?.asset || prior?.randomLooks?.[key] || random(options.length ? options : outfits);
      }
      const dressed = list.filter((x) => x.costumeId === clothes[key]);
      const match = dressed.filter((x) => !role.pose || x.poseId === role.pose.asset);
      const pool = match.length ? match : dressed.length ? dressed : list;
      const reserved = plans
        .filter((p) => p.groupIndex === group)
        .map((p) => p.cast[sides[side]].pose?.asset)
        .filter(Boolean);
      const fresh = pool.filter((x) => !used.has(x.img));
      const free = fresh.filter((x) => !reserved.includes(x.poseId));
      const pick = random(!role.pose && free.length ? free : fresh.length ? fresh : pool);
      used.add(pick.img);
      return { src: pick.img, proof: !match.length };
    }
    const result = kept.slice();
    for (const i of indices) {
      const roles = sides.map((s) => plans[i].cast[s]);
      const picks = roles.map((r, j) => pick(r, j, plans[i]));
      if (!f.pair && !picks[0].proof) result[i] = { img: picks[0].src, origin: '本地样片' };
      else {
        const cells = roles.map((r, j) =>
          [picks[j].src, ...(picks[j].proof ? [r.wear?.img, r.pose?.img] : [])].filter(Boolean),
        );
        result[i] = { img: await layout(cells), origin: '参考组合' };
      }
    }
    const randomPeople = sides.map((s, i) => (f.cast[s].person ? null : people[i]));
    const looks = { ...prior?.clothes, ...clothes };
    const randomLooks = Object.fromEntries(
      Object.entries(looks).filter(([key]) => {
        const [side, n] = key.split('-').map(Number);
        return sides[side] && (!f.set || n < f.count) && !P.role(f, sides[side], n, 0).wear;
      }),
    );
    return {
      result,
      choices: { people, randomPeople, randomLooks, clothes: looks, portrait: twoRefs ? result[0]?.img : null },
    };
  }
  CS.photoSamples = { sample };
})();
