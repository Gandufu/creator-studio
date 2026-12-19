(function () {
  'use strict';
  const { state, esc, shell, imageTools: T } = CS,
    im = state.image;
  const channels = ['白模', '骨架', '深度'];
  const angles = ['正面', '斜侧', '侧面', '背面', '俯视', '仰视'];
  const snowIds = ['snow-side', 'snow-down', 'snow-stand'];
  function list() {
    const items = im.refs.pose.filter(
      (x) =>
        x.poseAsset || (x.files?.length && x.files.some((f) => channels.includes(f.role))) || snowIds.includes(x.id),
    );
    return items.map((x) => {
      const i = snowIds.indexOf(x.id);
      if (i < 0) return x;
      const img = 'assets/atelier/wire-p' + i + '.png';
      return {
        ...x,
        thumb: img,
        files: [{ img, role: '白模', view: '原机位' }],
        origin: i === 2 ? '推演提取' : '原帖提取',
        photo: x.thumb,
      };
    });
  }
  const isPose = (row) =>
    row.kind === 'pose' &&
    (snowIds.includes(row.asset) ||
      im.refs.pose.some(
        (p) => p.id === row.asset && (p.poseAsset || p.files?.some((f) => channels.includes(f.role))),
      ));
  function store(item) {
    const i = im.refs.pose.findIndex((p) => p.id === item.id);
    if (i !== -1) {
      const prev = im.refs.pose[i];
      for (const f of item.files) {
        const old = prev.files?.find((x) => x.role === f.role && x.view === f.view);
        f.revision = old?.img === f.img ? old.revision : T.id();
      }
      im.refs.pose.splice(i, 1);
    }
    im.refs.pose.unshift(item);
    Object.assign(CS.hub.viewState('poses'), { filters: {}, page: 0, query: '', filter: '全部' });
    shell.closeDialog();
    CS.navigate('img-poses');
    shell.toast('已保存白模 · ' + item.name);
  }
  function inspect(item, initial = 0) {
    if (item.editable) {
      const file = item.files[initial],
        snap = item.snapshots?.find((v) => v.files.some((f) => f.img === file.img));
      return CS.poseRig.start({
        ...item,
        pass: file.role,
        ...(snap ? { yaw: snap.yaw, pitch: snap.pitch || 0, rig: snap.points } : {}),
      });
    }
    let index = initial;
    shell.openDialog({
      title: item.name,
      wide: true,
      body: '',
      foot:
        '<button class="btn btn-secondary" data-close-dialog>关闭</button><button class="btn btn-secondary" id="pmDownload">下载本张</button><button class="btn btn-primary" id="pmUse">' +
        (CS.series.returnTitle ? '加入组图' : '用于生成') +
        '</button>',
      onMount(body, foot) {
        function draw() {
          const f = item.files[index];
          body.innerHTML = `<div class="pm-detail"><img src="${esc(f.img)}" alt=""><aside><h3>${esc(item.name)}</h3><p>${esc(f.view || '原机位')} · ${esc(f.role)}</p><div class="pm-files">${item.files.map((v, i) => `<button data-pm-file="${i}" aria-pressed="${index === i}"><img src="${esc(v.img)}" alt=""><small>${esc(v.view || '原机位')} · ${esc(v.role)}</small></button>`).join('')}</div>
            ${item.atlasSeed ? '<button id="pmEdit" class="btn btn-secondary">调整动作</button>' : ''}${item.photo ? `<h4>来源照片</h4><img class="pm-source" src="${esc(item.photo)}" alt=""><button class="btn btn-secondary" id="pmTrace">从照片创作</button>` : ''}</aside></div>`;
          body.querySelectorAll('[data-pm-file]').forEach(
            (el) =>
              (el.onclick = () => {
                index = +el.dataset.pmFile;
                draw();
              }),
          );
          const edit = body.querySelector('#pmEdit');
          if (edit)
            edit.onclick = () => {
              const [, yaw, pitch] = CS.atlas.cameras.find((c) => c[0] === f.view);
              CS.poseRig.start({ ...item, yaw, pitch, pass: f.role }, item.photo);
            };
          const trace = body.querySelector('#pmTrace');
          if (trace) trace.onclick = () => CS.poseRig.start(null, item.photo);
          foot.querySelector('#pmDownload').onclick = () =>
            T.download(f.img, [item.name, f.view, f.role].filter(Boolean).join('-'));
          foot.querySelector('#pmUse').onclick = () => {
            shell.closeDialog();
            CS.materialUse('pose', item.id, { poseVariant: f.role, poseView: f.view || '原机位' });
          };
        }
        draw();
      },
    });
  }
  function upload() {
    const files = [];
    let index = 0;
    shell.openDialog({
      title: '导入白模',
      wide: true,
      body: `<div class="pm-detail"><div id="pmPreview" class="pm-preview"></div><aside>
      <label class="is-field">姿势名称<input id="pmTitle" class="input" maxlength="52" placeholder="例如 侧身撑伞"></label>
      <label class="mk-upload">添加图片<input type="file" id="pmUpload" multiple hidden accept="image/jpeg,image/png,image/webp"></label>
      <div id="pmSettings"></div></aside></div>`,
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="pmSave" disabled>确认导入</button>',
      onMount(body, foot) {
        const q = (s) => body.querySelector(s),
          save = foot.querySelector('#pmSave'),
          name = q('#pmTitle');
        if (CS.series.returnTitle) save.textContent = '导入并带回';
        function draw() {
          const file = files[index];
          save.disabled = !file;
          q('#pmPreview').innerHTML = file
            ? `<img src="${esc(file.img)}" alt=""><div class="pm-files">${files.map((v, i) => `<button data-image="${i}" aria-pressed="${index === i}"><img src="${esc(v.img)}" alt=""><small>${v.view} · ${v.role}</small></button>`).join('')}</div>`
            : '<button class="hub-empty" id="pmEmpty">拖入白模、骨架或深度图 · PNG / JPEG / WebP</button>';
          q('#pmSettings').innerHTML = file
            ? `<p>${esc(file.name)}</p>${[
                ['role', '通道', channels],
                ['view', '机位', angles],
              ]
                .map(
                  ([key, title, items]) =>
                    `<h4>${title}</h4><div class="pm-chips">${items.map((value) => `<button data-prop="${key}" aria-pressed="${value === file[key]}">${value}</button>`).join('')}</div>`,
                )
                .join('')}<button class="btn btn-ghost" id="pmRemove">移除本张</button>`
            : '';
          body.querySelectorAll('[data-image]').forEach(
            (el) =>
              (el.onclick = () => {
                index = +el.dataset.image;
                draw();
              }),
          );
          body.querySelectorAll('[data-prop]').forEach(
            (el) =>
              (el.onclick = () => {
                file[el.dataset.prop] = el.textContent;
                draw();
              }),
          );
          if (file)
            q('#pmRemove').onclick = () => {
              files.splice(index, 1);
              index = Math.max(0, index - 1);
              draw();
            };
          else q('#pmEmpty').onclick = () => q('#pmUpload').click();
        }
        async function read(input) {
          try {
            const batch = await Promise.all(
              Array.from(input).map(async (f) => ({ img: await T.readPhoto(f), name: f.name })),
            );
            if (!save.isConnected || !batch.length) return;
            if (!name.value.trim()) name.value = batch[0].name.replace(/\.[^.]+$/, '');
            for (const f of batch) {
              if (files.some((v) => v.img === f.img)) continue;
              f.role = /骨架|skeleton|openpose/i.test(f.name) ? '骨架' : /深度|depth/i.test(f.name) ? '深度' : '白模';
              f.view =
                angles.find((v) => f.name.includes(v)) ||
                angles.find((v) => !files.some((x) => x.role === f.role && x.view === v)) ||
                '正面';
              files.push(f);
            }
            draw();
          } catch {
            shell.toast('图片读取失败');
          }
        }
        q('#pmUpload').onchange = (e) => {
          read([...e.target.files]);
          e.target.value = '';
        };
        q('#pmPreview').ondragover = (e) => e.preventDefault();
        q('#pmPreview').ondrop = (e) => {
          e.preventDefault();
          read(e.dataTransfer.files);
        };
        save.onclick = () => {
          if (!name.value.trim()) return shell.toast('填写姿势名称');
          if (new Set(files.map((v) => v.view + v.role)).size !== files.length)
            return shell.toast('同一机位的通道重复');
          const id = T.id();
          store({
            id,
            poseAsset: true,
            origin: '本地导入',
            name: name.value.trim(),
            body: '全身',
            action: '导入',
            files,
            views: [...new Set(files.map((v) => v.view))],
            variants: [...new Set(files.map((v) => v.role))],
            thumb: (files.find((v) => v.role === '白模') || files[0]).img,
            prompt: '仅沿用姿势和机位。',
          });
          if (CS.series.returnTitle)
            CS.series.bring('pose', id, { poseView: files[index].view, poseVariant: files[index].role });
        };
        draw();
      },
    });
  }
  CS.views['img-poses'] = (stage) => CS.atlas.page(stage, 'pose', () => CS.poseRig.start(), upload);
  CS.poses = { store, isPose, upload, list, inspect };
})();
