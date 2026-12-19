(function () {
  'use strict';

  const { esc, state, shell, imageSession: A, imageTools: T, wirePlan: W, ICONS: I, desks: D } = CS;
  const im = state.image;
  const kinds = { person: '人像', wear: '服装', pose: '白模', style: '风格', scene: '场景' };

  const btn = (k, t, p = false, disabled = false) =>
    `<button data-sf="${k}" class="btn btn-${p ? 'primary' : 'secondary'}" ${disabled ? 'disabled' : ''}>${t}</button>`;
  const act = (root, key, fn) => {
    const el = root.querySelector(`[data-sf="${key}"]`);
    if (el) el.onclick = fn;
  };
  const badge = (s) => `<span class="sf-label">${esc(s)}</span>`;
  const stamp = (run) =>
    run.created
      ? new Date(run.created).toLocaleString('zh-CN', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '本地批次';
  function runs(b) {
    return [...Object.values(b.runs), ...(b.past || [])].sort((a, b) => (b.created || 0) - (a.created || 0));
  }
  function openRun(b, run, index) {
    if (W.board() !== b) return;
    const k = run.branch || Object.keys(b.runs).find((k) => b.runs[k] === run);
    if (!k) return;
    if (b.runs[k] !== run) {
      b.past = b.past.filter((v) => v.id !== run.id);
      if (b.runs[k]) b.past.unshift({ ...b.runs[k], branch: k });
      b.runs[k] = run;
    }
    run.active = index ?? run.active;
    state.wireReview = b.last = k;
    shell.closeDialog();
    A.persist();
    CS.navigate('img-studio', 'review');
  }
  function history() {
    const b = W.create(),
      rows = runs(b);
    shell.openDialog({
      title: '批次记录',
      body: `<div class="sf-history">${rows.map((v, i) => `<button data-h="${i}"><img src="${esc(A.frame(v.items[0]).img)}" alt=""><span>${esc(v.draft.title)}<small>${stamp(v)} · ${v.id.slice(0, 6)} · ${v.remaining ? '试拍' : '组图'}</small></span><b>${v.items.filter((o) => A.frame(o).review?.result === '通过').length} / ${v.items.length} 通过</b></button>`).join('') || '暂无画布批次'}</div>`,
      onMount(body) {
        body.querySelectorAll('[data-h]').forEach((el) => (el.onclick = () => openRun(b, rows[+el.dataset.h])));
      },
    });
  }
  function send(entry) {
    shell.closeDialog();
    if (CS.shelfTarget) return CS.shelfTarget(entry);
    CS.shelfItem = entry;
    CS.navigate('img-studio', 'wire');
  }
  async function convert(img, name, kind) {
    const id = 'user' + A.id(),
      item = { id, kind, img, name, source: '成图复用' };
    if (kind === 'style')
      item.style = {
        id,
        name,
        swatches: await CS.imageEngine.palette(img),
        prompt: '取色与明暗关系，保留人物固有色。',
        files: [{ img, role: '取色' }],
      };
    return item;
  }
  function asRef(img, name) {
    return CS.pick.ref(img, name);
  }
  const isCharacter = (row) => row.kind === 'person' && im.characters.some((c) => c.id === row.asset);
  function assets(b, bank) {
    const rows = new Map();
    const families = new Set();
    for (const v of Object.values(bank)) {
      if (v.snapshotOf || v.transient || !kinds[v.kind]) continue;
      const family = v.style?.family || v.style?.id;
      if (family && families.has(family)) continue;
      if (family) families.add(family);
      const key = v.kind + '-' + (v.asset || v.id);
      if (!rows.has(key))
        rows.set(key, {
          kind: v.kind,
          asset: v.asset,
          ids: [],
          imgs: [],
          labels: [],
          name: v.pack || v.name,
          source: v.source,
        });
      let row = rows.get(key);
      if (!row.imgs.includes(v.img)) {
        row.ids.push(v.id);
        row.imgs.push(v.img);
        row.labels.push(v.name);
      }
    }
    const featured = ['snow', 'snow-dress', 'snow-red-robe', 'snow-side', 'snow-down', 'snow-stand', 'snow-light'];
    for (const r of rows.values()) {
      r.name =
        { snow: '雪宁', 'snow-dress': '青瓷 · 轻纱披帛', 'snow-red-robe': '绛红 · 轻纱披帛' }[r.asset] || r.name;
      if (r.kind === 'style') {
        const files = bank[r.ids[0]].style?.files;
        if (files) {
          r.imgs = files.map((x) => x.img);
          r.labels = files.map((x) => x.role);
        }
      }
      r.meta =
        kinds[r.kind] +
        ' · ' +
        (r.imgs.length > 1
          ? r.imgs.length + ' 张套包'
          : r.source === '本地导入'
            ? '本地导入'
            : r.labels[0] === r.name
              ? '单张'
              : r.labels[0]);
      if (r.kind === 'style') {
        const look = bank[r.ids[0]].style;
        r.look = look;
        r.meta = '风格 · ' + r.imgs.length + ' 张参考 · V' + (look?.edition || 1);
      }
      r.rank = r.look?.family
        ? -2
        : b.uploads[r.ids[0]]
          ? -1
          : featured.includes(r.asset)
            ? featured.indexOf(r.asset)
            : 100;
    }
    return [...rows.values()].sort((x, y) => x.rank - y.rank);
  }
  function outputs(b) {
    const seen = new Map(),
      rows = [];
    const all = [...CS.series.runs(), ...runs(b), ...Object.values(im.quickRuns || {})].sort(
      (a, b) => b.created - a.created,
    );
    for (const run of all)
      run.items.forEach((o, i) => {
        for (let j = o.versions.length - 1; j >= 0; j--) {
          const v = o.versions[j],
            key = o.id + '-' + j;
          if (v.pending || seen.get(key)?.has(v.img)) continue;
          if (!seen.has(key)) seen.set(key, new Set());
          seen.get(key).add(v.img);
          const r = v.recipe || o.recipe;
          rows.push({
            name: r.name || run.draft.title,
            imgs: [v.img],
            meta: `${D.pad(r.order)} 镜 · v${j + 1} · ${v.review?.result || '待审'}`,
            source: v.origin,
            run,
            i,
            j,
            r,
          });
        }
      });
    return rows;
  }
  function inspect(row, b, updated, query = '') {
    const styles = row.look ? im.styles.filter((s) => (s.family || s.id) === (row.look.family || row.look.id)) : [];
    if (row.look && !styles.length) styles.push(row.look);
    let index = 0;
    shell.openDialog({
      title: row.name,
      wide: true,
      body: '',
      foot: btn('single', '仅用本张') + btn('full', '加入画布', true),
      onMount(body, f) {
        function draw() {
          const style = styles[index],
            photos = style?.files.map((x) => x.img) || row.imgs;
          let n = 0;
          body.innerHTML = `<div class="sf-inspect"><div><img class="sf-hero" src="${esc(photos[0])}" alt=""><div class="sf-minis">${photos.map((img, i) => `<button data-img="${i}" aria-pressed="${i === 0}"><img src="${esc(img)}" alt=""></button>`).join('')}</div></div>
          <section>${badge(kinds[row.kind])}<h2>${esc(row.name)}</h2>
          ${
            style
              ? `<select id="sfLookVersion" class="select" aria-label="风格版本">${styles.map((x, j) => `<option value="${j}" ${j === index ? 'selected' : ''}>V${x.edition || 1} · ${x.files.length} 张参考</option>`).join('')}</select>
          <p>${esc(style.prompt)}</p><div class="hub-actions">${btn('series', '新建组图')}${btn('apply', '用于当前组')}</div>`
              : ''
          }
          <div class="img-parts" hidden></div><h4>${style ? '参考分工' : '套包内容'}</h4>${(style?.files.map((x) => x.role) || row.labels).map((label, i) => `<p>${D.pad(i)}　${esc(label)}</p>`).join('')}
          ${btn('dl', '下载本张')}</section></div>`;
          const select = body.querySelector('select');
          if (select)
            select.onchange = () => {
              index = +select.value;
              draw();
            };
          const showParts = () => {
            if (style) return;
            const item = b.uploads[row.ids[n]];
            if (item) CS.imageLinks.mount(body, item, item, updated);
          };
          showParts();
          body.querySelectorAll('[data-img]').forEach(
            (el) =>
              (el.onclick = () => {
                n = +el.dataset.img;
                showParts();
                body.querySelector('.sf-hero').src = photos[n];
                body.querySelectorAll('[data-img]').forEach((x) => x.setAttribute('aria-pressed', x === el));
              }),
          );
          if (query && !style) {
            const match = row.ids.findIndex((id) =>
              CS.imageLinks.labels(b.uploads[id]?.bindings).some((x) => x.toLowerCase().includes(query)),
            );
            if (match > 0) body.querySelector(`[data-img="${match}"]`).click();
          }
          act(body, 'dl', () => T.download(photos[n], row.name + '-' + (n + 1)));
          act(body, 'series', () => CS.series.withStyle(style));
          act(body, 'apply', () => CS.series.withStyle(style, true));
          f.querySelector('[data-sf=single]').hidden = photos.length < 2;
          act(f, 'single', () => {
            if (style)
              CS.pick.open({
                initialItem: { img: photos[n], name: style.name, origin: style.id, purpose: style.files[n].role },
                role: 'style',
              });
            else send({ kind: row.kind, ids: [row.ids[n]] });
          });
          act(f, 'full', () => send({ ...row, ids: style && index ? ['s-' + style.id] : row.ids }));
        }
        draw();
      },
    });
  }
  function importPack(b, done, files) {
    const list = Array.from(files);
    if (!list.length) return;
    shell.openDialog({
      title: '导入素材',
      body: `<div class="is-form"><label class="is-field">用途<select class="select" id="packKind"><option value="set">单图或组图</option>${Object.entries(
        kinds,
      )
        .map(([k, v]) => `<option value="${k}">${v}</option>`)
        .join('')}</select></label>
 <label class="is-field">名称<input class="input" id="packName" value="${esc(list[0].name.replace(/\.[^.]+$/, ''))}"></label>
 ${CS.albums.castField()}
 <label id="importStyle" class="is-field">风格<input id="importLook" class="input" list="importLooks" maxlength="48" placeholder="选择或新建风格"><datalist id="importLooks">${names()
   .map((name) => `<option value="${esc(name)}"></option>`)
   .join(
     '',
   )}</datalist></label><select id="importSubject" class="select" aria-label="题材">${subjectOptions()}</select>
 <select class="select" id="packMode"><option value="together">合为一组 · ${list.length} 张</option><option value="single">分别入库</option></select>
 <div id="sfFiles">${list.map((v, i) => `<div><span>${esc(v.name)}</span><input class="input" aria-label="第 ${i + 1} 张视角" value="${['正面', '侧面', '背面'][i] || '细节 ' + (i + 1)}"></div>`).join('')}</div><small id="sfIssue"></small></div>`,
      foot: btn('cancel', '取消') + btn('import', '确认导入', true),
      onMount(body, f) {
        const q = (id) => body.querySelector('#' + id);
        const bind = CS.albums.bindField(body);
        act(f, 'cancel', shell.closeDialog);
        const refresh = () => {
          const album = q('packKind').value === 'set';
          body.querySelector('.ab-field').hidden = q('importStyle').hidden = q('importSubject').hidden = !album;
          q('sfFiles').hidden = album || q('packMode').value === 'single';
          if (album) return;
          const roles = {
            scene: ['全景', '中景', '细节'],
            person: ['正面', '侧面', '斜侧'],
            wear: ['正面', '侧面', '背面'],
            style: ['取色', '光影', '质感'],
            pose: ['白模', '骨架', '深度'],
          };
          q('sfFiles')
            .querySelectorAll('input')
            .forEach((el, i) => (el.value = roles[q('packKind').value][i] || '细节 ' + (i + 1)));
        };
        q('packKind').onchange = refresh;
        q('packMode').onchange = refresh;
        refresh();
        act(f, 'import', async (e) => {
          const name = q('packName').value.trim(),
            kind = q('packKind').value,
            group = q('packMode').value === 'together',
            asset = A.id(),
            inputs = Array.from(q('sfFiles').querySelectorAll('input')).map((x) => x.value.trim());
          if (!name) return (q('sfIssue').textContent = '填写名称后导入');
          const button = e.currentTarget;
          button.disabled = true;
          try {
            if (kind === 'set') {
              const photos = Array.from(new Set(await Promise.all(list.map(T.readPhoto))));
              if (!button.isConnected || W.board() !== b) return;
              const style = q('importLook').value.trim(),
                subject = q('importSubject').value;
              const albums = group ? [photos] : photos.map((img) => [img]);
              const imports = albums.map((part, i) => ({
                id: 'gallery-' + A.id(),
                source: '本地导入',
                status: '草稿',
                rights: '待核对',
                author: '',
                title: group ? name : name + ' · ' + D.pad(i),
                galleryStyle: style,
                category: subject,
                model: '未注明',
                tags: [],
                cover: part[0],
                promptOriginal: '',
                promptZh: '',
                media: part.map((img, i) => ({ img, label: '第 ' + D.pad(i) + ' 张' })),
              }));
              imports.forEach(bind);
              (b.gallery ??= []).unshift(...imports);
              CS.albums.assign(posts());
              CS.albums.resetView(imports.some(CS.albums.album));
              shell.closeDialog();
              A.persist();
              CS.render();
              return shell.toast('已导入 ' + photos.length + ' 张');
            }
            const batch = [];
            for (const [i, file] of list.entries()) {
              const img = await T.readPhoto(file);
              if (batch.some((v) => v.img === img)) continue;
              const v = await convert(img, group ? name + ' · ' + inputs[i] : file.name, kind);
              v.source = '本地导入';
              if (group) {
                v.asset = asset;
                v.pack = name;
              }
              batch.push(v);
            }
            if (!button.isConnected || W.board() !== b) return;
            if (group && kind === 'style') {
              batch[0].style.files = batch.map((v, i) => ({ img: v.img, role: inputs[i] }));
              batch[0].style.name = name;
              batch.splice(1);
            }
            for (const x of batch) b.uploads[x.id] = x;
            shell.closeDialog();
            b.shelfTab = 'assets';
            A.persist();
            done(kind);
            shell.toast('已导入 ' + name);
          } catch {
            if (q('sfIssue')) q('sfIssue').textContent = '有图片无法读取，请检查格式';
            button.disabled = false;
          }
        });
      },
    });
  }

  const subjects = ['人像摄影', '动漫插画', '风景', '产品设计', '建筑空间', '概念艺术'];
  const styleLabels = {
    'x-robe': '古风 · 长安',
    'x-book': '古风 · 清雅',
    'x-night': '古风 · 夜色',
    'x-bloom': '古风 · 清雅',
    'x-river': '古风 · 夜色',
    'x-pine': '古风 · 雪景',
    'snow-post': '古风 · 雪景',
  };
  const posts = () => [...(W.create().gallery || []), ...im.cases];
  const styleOf = (p) => p.galleryStyle ?? styleLabels[p.id] ?? '';
  const subjectOptions = (selected) =>
    [...new Set([...subjects, selected].filter(Boolean))]
      .map((v) => `<option ${selected === v ? 'selected' : ''}>${esc(v)}</option>`)
      .join('');
  const names = () => [...new Set([...posts().map(styleOf), ...im.styles.map((s) => s.name)].filter(Boolean))];
  function classify(post, done) {
    shell.openDialog({
      title: post.id ? (CS.albums.album(post) ? '整理组图' : '整理图片') : '整组存入图库',
      body: `<div class="is-form">
    <div class="hub-refs">${post.media
      .slice(0, 6)
      .map((x) => `<img src="${esc(x.img)}" alt="">`)
      .join('')}</div><b>${esc(post.title)} · ${post.media.length} 张</b>
    ${CS.albums.album(post) ? CS.albums.castField(post) : ''}
    <label class="is-field">风格<input class="input" id="galleryStyle" list="galleryStyles" value="${esc(styleOf(post))}" placeholder="选择或新建风格分组" maxlength="48"></label><datalist id="galleryStyles">${names()
      .map((name) => `<option value="${esc(name)}"></option>`)
      .join('')}</datalist>
    <label class="is-field">题材<select class="select" id="gallerySubject">${subjectOptions(post.category)}</select></label>
    <label class="is-field">用途与特征<input class="input" id="galleryTags" value="${esc((post.tags || []).join('、'))}" placeholder="服装、汉服、夜景"></label></div>`,
      foot: btn('cancel', '取消') + btn('store', post.id ? '保存' : '存入图库', true),
      onMount(body, foot) {
        act(foot, 'cancel', shell.closeDialog);
        const bind = CS.albums.bindField(body);
        act(foot, 'store', () => {
          bind(post);
          post.galleryStyle = body.querySelector('#galleryStyle').value.trim();
          post.category = body.querySelector('#gallerySubject').value;
          post.tags = body
            .querySelector('#galleryTags')
            .value.split(/[,，、]/)
            .map((x) => x.trim())
            .filter(Boolean);
          if (!post.id) {
            post.id = 'gallery-' + A.id();
            (W.create().gallery ??= []).unshift(post);
            CS.albums.resetView(CS.albums.album(post));
          }
          CS.albums.assign(posts());
          shell.closeDialog();
          A.persist();
          CS.render();
          done?.();
          shell.toast(
            '已保存到图库 · ' + (CS.albums.album(post) ? CS.albums.title(post) : post.galleryStyle || post.title),
          );
        });
      },
    });
  }
  function collectWork(work, w, choice) {
    const plan = w.draft?.seriesPlan,
      version = choice < 0 ? '工作稿' : 'V' + (choice + 1);
    const exists = (W.create().gallery || []).find(
      (p) =>
        p.workId === work.id &&
        p.version === version &&
        p.cover === w.cover &&
        p.media.length === w.images.length &&
        p.media.every(
          (x, i) =>
            x.img === w.images[i] &&
            JSON.stringify(x.bindings || []) === JSON.stringify(CS.imageLinks.shot(w.shots?.[i])),
        ),
    );
    if (exists) return classify(exists);
    const style = plan?.style || (w.shots?.[0] && A.frame(w.shots[0]).recipe?.style);
    const post = {
      workId: work.id,
      seriesPlan: structuredClone(plan),
      version,
      title: w.title,
      source: '创作台',
      author: version,
      model: w.model,
      status: '草稿',
      rights: '待核对',
      cover: w.cover,
      category: subjects.find((s) => w.category?.startsWith(s)) || '未分类',
      tags: [...(w.features || [])],
      galleryStyle: style?.files?.length ? style.name : '',
      look: style?.files?.length ? structuredClone(style) : null,
      promptOriginal: plan?.prompt || '',
      promptZh: '',
      media: w.images.map((img, i) => ({
        img,
        ...CS.imageLinks.metadata(w.shots?.[i]),
        label: plan?.rows[i]?.title || '第 ' + D.pad(i) + ' 张',
        promptOverride: w.shots?.[i] ? (A.frame(w.shots[i]).recipe || w.shots[i].recipe)?.text : '',
      })),
    };
    classify(post);
  }
  function restoreReleases() {
    for (const post of W.create().gallery || []) {
      if (!post.workId || !/^V[1-9]\d*$/.test(post.version) || post.media.every((m) => m.bindings && 'cast' in m))
        continue;
      const work = CS.hub.byId(post.workId);
      const release = work && CS.hub.revisions(work)[Number(post.version.slice(1)) - 1];
      if (!release?.shots || release.images.length !== post.media.length) continue;
      if (!post.seriesPlan && release.draft?.seriesPlan && post.media.every((m, i) => m.img === release.images[i]))
        post.seriesPlan = structuredClone(release.draft.seriesPlan);
      post.media.forEach((m, i) => {
        if (m.img === release.images[i] && !m.cast && (!m.bindings || release.shots[i]?.recipe?.cast))
          Object.assign(m, CS.imageLinks.metadata(release.shots[i]));
      });
    }
  }
  function referenceGroups() {
    restoreReleases();
    return posts()
      .filter((c) => c.media?.some((m) => m.img))
      .map((c) => ({
        post: c,
        name: c.title,
        source: c.source,
        imgs: c.media.map((m) => m.img).filter(Boolean),
        labels: [
          c.author,
          c.sourceUrl,
          c.category,
          ...(c.tags || []),
          ...c.media.flatMap((m) => [m.label, ...CS.imageLinks.labels(CS.albums.bindings(c, m))]),
        ],
        meta: [styleOf(c), c.source, c.author].filter(Boolean).join(' · ') || '参考图',
      }));
  }

  function showPost(post, query = '', updated, initial) {
    const photos = post.media.filter((m) => m.img);
    let current =
      initial ??
      (query
        ? Math.max(
            0,
            photos.findIndex((m) => CS.imageLinks.labels(m.bindings).some((x) => x.toLowerCase().includes(query))),
          )
        : 0);
    shell.openDialog({
      title: CS.albums.album(post) ? CS.albums.title(post) : post.title,
      wide: true,
      body: '',
      foot:
        btn('manage', '编辑资料') +
        btn('one', '使用本张') +
        btn('series', post.seriesPlan || CS.albums.album(post) ? '整组复用' : '新建组图', true),
      onMount(body, foot) {
        function draw() {
          const photo = photos[current];
          const text =
            photo.custom ||
            photo.promptZh ||
            photo.promptOverride ||
            (photo.inherit === false ? '' : post.promptZh || post.promptOriginal);
          const link =
            state.route === 'img-library' &&
            /^https:\/\/(?:www\.)?(x\.com|twitter\.com)\//i.test(post.sourceUrl || '')
              ? `<a href="${esc(post.sourceUrl)}" target="_blank" rel="noreferrer">查看原帖 ↗</a>`
              : '';
          body.innerHTML = `<div class="hub-detail"><div class="hub-preview">
          <div class="hub-image"><img src="${esc(photo.img)}" alt=""><em>${D.pad(current)} / ${photos.length}</em></div>
          <div class="hub-film">${photos.map((m, i) => `<button data-post-frame="${i}" aria-pressed="${i === current}"><img src="${esc(m.img)}" alt="${esc(m.label || D.pad(i))}"></button>`).join('')}</div></div>
          <aside><small>${state.route === 'img-library' ? esc([post.source, post.author].filter(Boolean).join(' · ')) : '图库'}　${link}</small>
          <h2>${esc(photo.label || post.title)}</h2><div class="img-parts"></div>${text ? (text.length > 110 ? `<div class="sf-prompt"><button aria-expanded="false">查看提示词</button><p hidden>${esc(text)}</p></div>` : `<p>${esc(text)}</p>`) : ''}
          <div class="hub-actions">${btn('organize', '分类与风格')}${post.look ? btn('reuseStyle', '沿用风格') : ''}${post.workId ? btn('original', '原作品') : ''}</div>
          <h4>用这张图</h4><div class="hub-actions">${btn('person', '人像')}${btn('wear', '提取穿搭')}${btn('pose', '提取白模')}${btn('scene', '场景')}${btn('style', '风格')}</div>
          <h4>用整组 · ${photos.length} 张</h4><div class="hub-actions">${btn('look', '提取风格')}${btn('select', '多选')}</div>
          </aside></div>`;
          CS.imageLinks.mount(
            body,
            post.albumCharacter ? { ...photo, bindings: CS.albums.bindings(post, photo) } : photo,
            post.workId || post.source === 'AI 角色合成台' ? null : photo,
            updated,
          );
          const prompt = body.querySelector('.sf-prompt button');
          if (prompt)
            prompt.onclick = () => {
              const content = prompt.nextElementSibling;
              content.hidden = !content.hidden;
              prompt.textContent = content.hidden ? '查看提示词' : '收起提示词';
              prompt.setAttribute('aria-expanded', !content.hidden);
            };
          body.querySelectorAll('[data-post-frame]').forEach(
            (el) =>
              (el.onclick = () => {
                current = +el.dataset.postFrame;
                draw();
              }),
          );
          for (const role of Object.keys(kinds))
            act(body, role, () => CS.pick.open({ post, initial: current, role }));
          act(body, 'wear', () => {
            shell.closeDialog();
            CS.startWardrobe(photo.img);
          });
          act(body, 'pose', () => {
            shell.closeDialog();
            CS.poseRig.start(null, photo.img);
          });
          act(body, 'organize', () => classify(post));
          act(body, 'reuseStyle', () => CS.series.withStyle(post.look));
          act(body, 'original', () => {
            const w = CS.hub.byId(post.workId);
            if (w) CS.hub.detail(w, /^V[0-9]+$/.test(post.version) ? Number(post.version.slice(1)) - 1 : undefined);
            else shell.toast('找不到原作品');
          });
          act(body, 'look', () => CS.pick.open({ post, role: 'style', whole: true }));
          act(body, 'select', () => CS.pick.open({ post }));
        }
        act(foot, 'manage', () =>
          post.workId || post.source === '示例' || post.source === '本地导入'
            ? classify(post)
            : CS.openReference(post),
        );
        act(foot, 'one', () => CS.pick.open({ post, initial: current }));
        act(foot, 'series', () => CS.series.fromCase(post));
        draw();
      },
    });
  }
  let firstGalleryView = new URLSearchParams(location.search).get('view');
  let firstAlbum = new URLSearchParams(location.search).get('album');
  function mount(host, b, docked = false) {
    const view = CS.hub.viewState(docked ? 'dock' : 'gallery', {
      size: docked ? 16 : 24,
      grouped: !docked && firstGalleryView === 'styles',
      albums: !docked && !['styles', 'images'].includes(firstGalleryView),
      albumId: !docked && firstAlbum,
    });
    if (!docked) firstGalleryView = firstAlbum = null;
    let { albums = false, role = '' } = view;
    const openAlbum = (post) => {
      view.albumId = post.id;
      view.offset = host.querySelector('.sf-list').scrollTop;
      mount(host, b);
    };
    if (!docked && view.albumId) {
      const post = posts().find((x) => x.id === view.albumId);
      if (CS.albums.album(post)) {
        host.ondragover = host.ondrop = null;
        return CS.albums.inside(host, post, {
          back: () => {
            view.albumId = '';
            mount(host, b);
          },
          edit: () => classify(post),
          inspect: (index) =>
            showPost(
              post,
              '',
              () => {
                CS.albums.assign(posts());
                A.persist();
                mount(host, b);
              },
              index,
            ),
        });
      }
      view.albumId = '';
    }
    let { origin = '', subject = '', lookName = '', kind = 'all', query = '', page, grouped } = view;
    let rows = [];
    host.className = 'shelf ' + (docked ? 'sf-dock' : 'sf-page page-wide');
    host.innerHTML = `<div class="sf-top"><div><h2>${docked ? '图库' : CS.shell.ROUTE_META['img-library'].title}</h2></div><div class="sf-actions">${docked ? '<button data-sf="expand" title="展开图库">↗</button>' : btn('makeTool', '') + btn('posts', '导入帖子')}${btn('choose', '选图')}${btn('add', docked ? '导入' : I.upload + ' 导入', true)}</div></div>
 <input type="file" multiple hidden accept="image/jpeg,image/png,image/webp" id="sfUpload"><div class="sf-bar">${docked ? '' : '<div class="sf-modes"><button data-sf="albums">组图</button><button data-sf="images">全部图片</button><button data-sf="byStyle">按风格</button></div>'}<small class="sf-total"></small>
    ${
      docked
        ? ''
        : '<select id="sfSubject" aria-label="题材" class="select"><option value="">全部题材</option>' +
          subjectOptions() +
          '</select><select id="sfStyle" aria-label="风格分组" class="select"><option value="">全部风格</option><option>未分组</option>' +
          names()
            .map((x) => `<option>${esc(x)}</option>`)
            .join('') +
          '</select><select id="sfOrigin" class="select" aria-label="来源"><option value="">全部来源</option><option value="studio">创作台</option><option value="X">X 帖子</option><option value="local">本地导入</option><option value="other">其他来源</option></select>'
    }
    <div class="sf-search"><input class="input" type="search" placeholder="搜索图片、作者或搭配"></div></div>
 <div class="sf-filters"></div><div class="sf-list"></div><div class="sf-foot"></div>`;
    const q = (s) => host.querySelector(s);
    q('input[type=search]').value = query;
    if (!docked) {
      q('#sfOrigin').value = origin;
      q('#sfStyle').value = lookName;
      q('#sfSubject').value = subject;
    }
    act(host, 'expand', () => CS.navigate('img-library'));
    const toolByKind = { style: 'style' };
    act(host, 'makeTool', () => CS.navigate('img-studio', toolByKind[kind]));
    act(host, 'posts', () => CS.series.importPosts());
    if (!docked) {
      for (const key of ['albums', 'images', 'byStyle'])
        act(host, key, () => {
          grouped = key === 'byStyle';
          albums = key === 'albums';
          kind = 'all';
          role = '';
          lookName = q('#sfStyle').value = '';
          page = 0;
          draw();
        });
      q('#sfSubject').onchange = (e) => {
        subject = e.target.value;
        page = 0;
        draw();
      };
      q('#sfStyle').onchange = (e) => {
        lookName = e.target.value;
        grouped = false;
        page = 0;
        draw();
      };
    }
    if (!docked)
      q('#sfOrigin').onchange = (e) => {
        origin = e.target.value;
        kind = 'all';
        page = 0;
        draw();
      };
    act(host, 'choose', () =>
      CS.pick.open({
        tab: 'assets',
        filterKind: kind === 'all' ? '' : kind,
        role: kinds[kind] ? kind : undefined,
      }),
    );
    act(host, 'add', () => q('#sfUpload').click());
    const upload = (files) =>
      importPack(
        b,
        (k) => {
          kind = k;
          albums = grouped = false;
          role = '';
          if (!docked) {
            q('#sfOrigin').value = origin = '';
            q('#sfStyle').value = lookName = '';
            q('#sfSubject').value = subject = '';
          }
          q('input[type=search]').value = query = '';
          page = 0;
          draw();
          CS.refreshBank?.();
        },
        files,
      );
    q('#sfUpload').onchange = (e) => {
      upload(e.target.files);
      e.target.value = '';
    };
    host.ondragover = (e) => e.preventDefault();
    host.ondrop = (e) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
    };
    q('input[type=search]').oninput = (e) => {
      query = e.target.value.trim().toLowerCase();
      page = 0;
      draw();
    };
    function draw() {
      const bank = albums ? null : W.catalog(b),
        saved = albums
          ? []
          : assets(b, bank).filter(
              (row) => docked || (!isCharacter(row) && !CS.poses.isPose(row) && !CS.wardrobes.has(row)),
            ),
        posts = referenceGroups(),
        groups = posts.filter((r) => CS.albums.album(r.post)),
        all = albums ? groups : [...saved.filter((r) => r.rank < 0), ...posts, ...saved.filter((r) => r.rank >= 0)],
        raw = all.filter((r) => {
          r.character = docked && isCharacter(r);
          if (docked && r.post) r.meta = [styleOf(r.post), r.imgs.length + ' 张'].filter(Boolean).join(' · ');
          r.lookName = r.post ? styleOf(r.post) : r.look?.name || '';
          r.subject =
            r.post?.category?.split('/')[0] || (['person', 'wear', 'pose'].includes(r.kind) ? '人像摄影' : '');
          const from =
            r.source === 'X'
              ? 'X'
              : r.source === '本地导入'
                ? 'local'
                : ['创作台', 'AI 角色合成台', '成图复用'].includes(r.source) || r.look?.family
                  ? 'studio'
                  : 'other';
          return (
            (!origin || origin === from) &&
            (!subject || subject === r.subject) &&
            (!lookName || lookName === (r.lookName || '未分组'))
          );
        }),
        filters = { all: '全部', final: '成品', reference: '参考图', ...kinds };
      CS.albums.assign(posts.map((r) => r.post));
      if (!docked)
        Object.assign(filters, { person: '人像与发型', wear: '服装穿搭', pose: '姿势参考', style: '风格配方' });

      q('.sf-filters').classList.toggle('ab-roles', albums);
      if (albums) {
        CS.albums.roleFilters(q('.sf-filters'), raw, role, (selected) => {
          role = selected;
          page = 0;
          draw();
        });
      } else
        q('.sf-filters').innerHTML = Object.entries(filters)
          .map(([k, v]) => `<button data-kindfilter="${k}" aria-pressed="${k === kind}">${v}</button>`)
          .join('');
      host.querySelectorAll('[data-kindfilter]').forEach(
        (el) =>
          (el.onclick = () => {
            kind = el.dataset.kindfilter;
            page = 0;
            draw();
          }),
      );
      const terms = query.split(/\s+/);
      function matchesQuery(r) {
        if (!query) return true;
        const text = [
          r.name,
          CS.albums.album(r.post) ? CS.albums.title(r.post) : '',
          r.lookName,
          r.subject,
          r.meta,
          ...r.labels,
          ...(r.ids || []).flatMap((id) => CS.imageLinks.labels(b.uploads[id]?.bindings)),
        ]
          .join(' ')
          .toLowerCase();
        return terms.every((term) => text.includes(term));
      }
      let results = raw.filter(
        (r) =>
          (!albums || CS.albums.roleMatches(r.post, role)) &&
          (kind === 'all' ||
            (kind === 'final' && r.post?.workId) ||
            kind === (r.post ? 'reference' : r.kind) ||
            (r.post && kinds[kind] && r.post.tags?.some((t) => t.includes(kinds[kind])))) &&
          matchesQuery(r),
      );
      if (!docked) {
        const tool = q('[data-sf=makeTool]');
        tool.hidden = !toolByKind[kind];
        tool.textContent = D.names[toolByKind[kind]] || '';
        q('[data-sf=albums]').setAttribute('aria-pressed', albums);
        q('.sf-list').classList.toggle('ab-grid', albums);
        q('input[type=search]').placeholder = albums ? '搜索角色、风格、组号或服装' : '搜索图片、作者或搭配';
        q('[data-sf=images]').setAttribute('aria-pressed', !grouped && !albums);
        q('[data-sf=byStyle]').setAttribute('aria-pressed', grouped);
        q('.sf-list').classList.toggle('sf-folders', grouped);
      }
      if (grouped) {
        const folders = new Map();
        for (const row of results) {
          const name = row.lookName || '未分组';
          if (!folders.has(name)) folders.set(name, { name, imgs: [], sets: 0, folder: true });
          const folder = folders.get(name);
          folder.sets++;
          folder.imgs.push(...row.imgs);
        }
        results = [...folders.values()].sort((a, b) => Number(a.name === '未分组') - Number(b.name === '未分组'));
      }
      q('.sf-total').textContent =
        results.length +
        (albums
          ? ' 组 · ' + results.reduce((n, r) => n + r.imgs.length, 0) + ' 张'
          : grouped
            ? ' 个风格分组'
            : ' 项');
      Object.assign(view, { origin, subject, lookName, grouped, albums, role, query, kind, page });
      q('.sf-foot').innerHTML =
        '<div class="sf-pages"></div>' +
        (docked || albums ? '' : `<div>${btn('cases', '管理提示词')}${btn('refs', '管理分类')}</div>`);
      rows = CS.hub.paginate(
        q('.sf-pages'),
        results,
        view,
        () => {
          page = view.page;
          draw();
        },
        docked,
      );
      page = view.page;
      q('.sf-list').innerHTML =
        rows
          .map((r, i) => {
            const imgs = r.imgs;
            if (albums) return CS.albums.cover(r, i);
            if (r.folder)
              return `<button class="sf-folder" data-folder="${i}"><div class="hub-montage m${Math.min(3, imgs.length)}">${imgs
                .slice(0, 3)
                .map((img) => `<img src="${esc(img)}" alt="">`)
                .join('')}</div><b>${esc(r.name)}</b><small>${r.sets} 组 · ${imgs.length} 张</small></button>`;
            const label =
              r.kind === 'person' && r.asset === 'snow'
                ? 'sf-face'
                : r.kind === 'wear'
                  ? 'sf-garment'
                  : r.kind === 'pose'
                    ? 'sf-rig'
                    : '';
            return `<div class="sf-card ${label}" data-card="${i}" draggable="true" tabindex="0" role="button" title="${esc(r.name)}"><div class="sf-art">${!docked && CS.albums.album(r.post) ? CS.albums.montage(imgs) : `<img src="${esc(r.post?.cover || imgs[0])}" alt="" draggable="false">${imgs.length > 1 ? `<span>${imgs.length} 张</span>` : ''}`}${
              r.kind === 'style'
                ? `<div class="sf-colors">${(bank[r.ids[0]].style.swatches || [])
                    .filter((x) => /^#[a-f\d]{6}$/i.test(x))
                    .map((x) => `<i style="background:${x}"></i>`)
                    .join('')}</div>`
                : ''
            }</div>
 <div class="sf-caption"><b>${esc(r.name)}</b><small>${esc(r.character ? '角色卡 · ' + r.imgs.length + ' 张身份参考' : r.meta)}</small><button title="${r.kind ? '加入画布' : '用作参考'}" data-place="${i}">＋</button></div></div>`;
          })
          .join('') ||
        `<div class="sf-empty">${albums ? '没有匹配的组图' : query ? '没有匹配的素材' : '暂无素材'}${btn('reset', query || role || kind !== 'all' || origin || lookName || subject ? '清空筛选' : '导入素材')}</div>`;
      host.querySelectorAll('[data-folder]').forEach(
        (el) =>
          (el.onclick = () => {
            lookName = rows[+el.dataset.folder].name;
            grouped = false;
            q('#sfStyle').value = lookName;
            page = 0;
            draw();
          }),
      );
      for (const el of host.querySelectorAll('[data-album]'))
        el.onclick = () => openAlbum(rows[+el.dataset.album].post);
      q('.sf-list').scrollTop = view.offset || 0;
      view.offset = 0;
      act(host, 'reset', () => {
        if (query || role || kind !== 'all' || origin || lookName || subject) {
          role = origin = lookName = subject = '';
          kind = 'all';
          page = 0;
          if (!docked) for (const id of ['#sfOrigin', '#sfSubject', '#sfStyle']) q(id).value = '';
          q('input[type=search]').value = query = '';
          draw();
        } else q('#sfUpload').click();
      });
      host.querySelectorAll('[data-card]').forEach((el) => {
        const r = rows[+el.dataset.card];
        el.onclick = (e) => {
          if (r.post)
            return e.target.closest('[data-place]')
              ? CS.pick.open({ post: r.post })
              : !docked && CS.albums.album(r.post)
                ? openAlbum(r.post)
                : showPost(r.post, query, draw);
          if (e.target.closest('[data-place]')) return r.kind ? send(r) : asRef(r.imgs[0], r.name);
          inspect(r, b, draw, query);
        };
        el.onkeydown = (e) => {
          if (e.key === 'Enter' && e.target === el) el.click();
        };
        el.ondragstart = (e) => e.dataTransfer.setData('text/x-shelf', el.dataset.card);
      });
      for (const key of ['cases', 'refs']) act(host, key, () => CS.navigate('img-' + key));
    }
    draw();
    return { draw, get: (i) => rows[i] };
  }
  CS.views['img-library'] = (stage) => {
    stage.className = 'stage no-scroll';
    stage.innerHTML = '<section></section>';
    mount(stage.firstChild, W.create());
  };
  CS.shelf = {
    isCharacter,
    posts,
    collectWork,
    styleOf,
    assets,
    outputs,
    openRun,
    mount,
    history,
    asRef,
    convert,
    inspect,
  };
})();
