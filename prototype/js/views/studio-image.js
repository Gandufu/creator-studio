window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.openImageSlotPicker = function openImageSlotPicker(slotKey) {
  const { $, DATA, state, openDialog, closeDialog, render, showToast } = window.CS;
  const catMap = { portrait: 'portrait', mannequin: 'mannequin', costume: 'costume', mask: 'costume' };
  const labelMap = { portrait: '人物肖像槽', mannequin: '3D / 人台白模槽', costume: '平铺服装槽', mask: '局部保留蒙版槽' };
  const preferredCat = catMap[slotKey];
  let showAll = false;

  function draw() {
    const list = DATA.spaceItems.filter((it) => it.modality === 'image' && (showAll || it.category === preferredCat || it.category === 'image'));
    openDialog({
      title: `从资料空间选入 · ${labelMap[slotKey]}`,
      wide: true,
      body: `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <span class="muted" style="font-size:12.5px;">支持直接复用「00_Global_Assets 全局公共库」与当前项目素材</span>
          <div class="seg">
            <button class="${!showAll ? 'active' : ''}" id="spPickMatched">推荐匹配 (${list.length})</button>
            <button class="${showAll ? 'active' : ''}" id="spPickAll">全部图片资产</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          ${list.map((it) => `<article class="asset-v5-card" data-pick-slot-item="${it.id}">
            <div class="asset-v5-thumb" style="aspect-ratio:4/3;">
              <img src="${it.img}" alt="${it.title}">
              <span class="ver-stack-pill">${it.catLabel}</span>
            </div>
            <div style="padding:8px;">
              <b style="font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</b>
              <span style="font-size:11px;color:var(--text-muted);">${it.spaceName} · ${it.rights}</span>
            </div>
          </article>`).join('')}
        </div>`,
      foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>`,
    });
    const m1 = $('spPickMatched'), m2 = $('spPickAll');
    if (m1) m1.addEventListener('click', () => { showAll = false; draw(); });
    if (m2) m2.addEventListener('click', () => { showAll = true; draw(); });
    $('dialogBody').querySelectorAll('[data-pick-slot-item]').forEach((card) => {
      card.addEventListener('click', () => {
        const it = DATA.spaceItems.find((x) => x.id === card.dataset.pickSlotItem);
        if (it) {
          state.imgSlots[slotKey] = { id: it.id, title: it.title, img: it.img, locked: true, enabled: true };
          window.CS.selectCanvasNode({
            studio: 'image', nodeId: `img:${state.activeSpace}:slot-${slotKey}`, label: `${labelMap[slotKey]} · ${it.title}`,
            type: 'reference_slot', assetId: it.id, params: { slot: slotKey, locked: true },
          });
          closeDialog();
          showToast(`已载入「${it.title}」至 ${labelMap[slotKey]}`);
          render();
        }
      });
    });
  }
  draw();
};

window.CS.views.renderImageStudio = function renderImageStudio() {
  const { state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const cand = state.imgCandidates[state.imgCandidate] || state.imgCandidates[0];
  const slots = state.imgSlots;
  const selId = state.liveSelection?.nodeId || '';

  const slotDefs = [
    ['portrait', '人物肖像锁', 'FaceID 0.85'],
    ['mannequin', '3D/人台白模锁', 'Depth + Pose'],
    ['costume', '平铺服装锁', 'VTON 纹理'],
    ['mask', '局部保留蒙版', '领口防变形'],
  ];

  let stageInner = '';
  if (state.imgMode === 'multiview') {
    stageInner = `
      <div style="width:min(760px,95%);display:grid;grid-template-columns:repeat(3,1fr);gap:12px;" data-studio-node-id="img:${sp.id}:tpose-sheet" class="${selId.includes('tpose') ? 'node-selected' : ''}">
        ${[['正面 正交 (Front)', 'assets/rain.png'], ['侧面 正交 (Side)', 'assets/pose.png'], ['背面 正交 (Back)', 'assets/dawn.png']].map(([lbl, src]) => `
          <div style="border-radius:12px;border:1px solid var(--border-default);background:var(--bg-app);overflow:hidden;">
            <div style="aspect-ratio:3/4;background:var(--bg-subtle);position:relative;">
              <img src="${src}" alt="${lbl}" style="width:100%;height:100%;object-fit:cover;">
              <span class="ver-stack-pill">T-Pose 平涂无阴影</span>
            </div>
            <div style="padding:8px 10px;font-size:12px;font-weight:600;display:flex;justify-content:space-between;">
              <span>${lbl}</span><span class="mono muted">1024²</span>
            </div>
          </div>`).join('')}
      </div>
      <div style="margin-top:14px;display:flex;gap:8px;">
        <button class="btn btn-primary btn-sm" id="imgPush3dBtn">🧊 一键送入场景 4：游戏 3D 建模 →</button>
      </div>`;
  } else {
    stageInner = `
      <div class="lovart-float-bar">
        <button class="${state.imgStageView === 'single' ? 'active' : ''}" data-istage="single">单图精修</button>
        <button class="${state.imgStageView === 'compare' ? 'active' : ''}" data-istage="compare">⇄ 卷帘前后对比</button>
        <button class="${state.imgStageView === 'alpha' ? 'active' : ''}" data-istage="alpha">✂ 透明通道抠图</button>
        <span style="width:1px;height:16px;background:rgba(255,255,255,0.16);margin:0 2px;"></span>
        <button class="${state.imgMaskOverlay ? 'active' : ''}" id="imgMaskToggleBtn">◎ 保留蒙版高亮</button>
        <button id="imgTouchUpscaleBtn">⬆ 4K 超分</button>
        <button id="imgTo3ViewBtn">🧊 转 T-Pose 三视图</button>
      </div>

      <div class="curtain-frame ${state.imgStageView === 'alpha' ? 'checker-bg' : ''} ${selId === `img:${sp.id}:canvas-main` ? 'node-selected' : ''}"
           id="imgCurtainFrame"
           data-studio-node-id="img:${sp.id}:canvas-main">
        <img src="${cand.img}" alt="${cand.label}" style="${state.imgStageView === 'alpha' ? 'filter:drop-shadow(0 12px 24px rgba(0,0,0,0.45));mix-blend-mode:normal;' : ''}">
        ${state.imgStageView === 'compare' ? `
          <img src="${slots.mannequin.img}" alt="白模输入对比" style="clip-path:inset(0 ${100 - state.imgComparePos}% 0 0);opacity:0.94;">
          <div class="curtain-handle" style="left:${state.imgComparePos}%;"><div class="curtain-knob">⇄</div></div>
          <span class="ver-stack-pill" style="left:10px;right:auto;">白模姿态输入</span>
          <span class="ver-stack-pill">合成成图 (${state.imgRes})</span>
        ` : `<span class="ver-stack-pill">${state.imgStageView === 'alpha' ? 'BiRefNet RGBA 透明分层' : `${cand.label} · ${state.imgRatio}`}</span>`}
        ${state.imgMaskOverlay ? `<div style="position:absolute;top:24%;left:36%;width:28%;height:26%;border:2px dashed #fbbf24;background:rgba(251,191,36,0.22);border-radius:12px;display:grid;place-items:center;color:#fef08a;font-size:11.5px;font-weight:700;">🔒 领口/徽标保留蒙版</div>` : ''}
      </div>

      ${state.imgStageView === 'compare' ? `
        <div style="display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:var(--text-muted);">
          <span>白模输入</span>
          <input type="range" id="imgCompareRange" min="5" max="95" value="${state.imgComparePos}" style="width:220px;accent-color:var(--accent);">
          <span>合成成图</span>
        </div>` : ''}

      <!-- Bottom Candidate Filmstrip -->
      <div style="display:flex;align-items:center;gap:8px;margin-top:14px;">
        ${state.imgCandidates.map((c, idx) => `
          <button data-icand="${idx}" style="display:flex;align-items:center;gap:7px;padding:4px 9px 4px 4px;border-radius:9px;border:1px solid ${state.imgCandidate === idx ? 'var(--accent)' : 'var(--border-default)'};background:var(--bg-app);color:var(--text-primary);font-size:12px;">
            <img src="${c.img}" alt="" style="width:36px;height:26px;border-radius:5px;object-fit:cover;">
            <span>${c.label}</span>
          </button>`).join('')}
      </div>`;
  }

  return `<div class="studio-v5-shell">
    <!-- Unified Studio Header -->
    <div class="studio-v5-bar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <b style="font-size:14px;">🖼️ 图像合成</b>
        <div class="seg">
          <button class="${state.imgMode === 'compose' ? 'active' : ''}" data-imode="compose">白模换装与定妆</button>
          <button class="${state.imgMode === 'multiview' ? 'active' : ''}" data-imode="multiview">3D T-Pose 三视图</button>
          <button class="${state.imgMode === 'matting' ? 'active' : ''}" data-imode="matting">智能透明抠图</button>
        </div>
        <span class="node-id-chip" title="实时同步至 MCP studio://canvas/selection">${state.liveSelection.nodeId}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button class="btn btn-soft btn-sm" onclick="CS.openStudioCopilot('image')">✦ AI 副驾驶</button>
        <button class="btn btn-secondary btn-sm" id="imgDownloadBtn">⬇️ 下载 PNG</button>
        <button class="btn btn-primary btn-sm" id="imgSaveSpaceBtn">☁ 存入资料空间</button>
      </div>
    </div>

    ${state.activeProposalBanner ? `<div style="padding:8px 16px;background:var(--accent-soft);border-bottom:1px solid var(--border-default);display:flex;align-items:center;justify-content:space-between;font-size:12.5px;">
      <span>✦ 已自动载入 MCP 提案 <b>${state.activeProposalBanner}</b> 的参考槽与参数锁（付费生成仍由你确认触发）</span>
      <button class="btn btn-ghost btn-sm" id="dismissPropBannerBtn">✕</button>
    </div>` : ''}

    <div class="studio-v5-main">
      <div class="img-studio-grid">
        <!-- Left: WeShop 4 Structured Slots + Prompt & Engine Routing -->
        <aside class="img-slots-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <b style="font-size:12.5px;">结构化参考槽位（点选资料空间或上传）</b>
            <button class="link-quiet" style="font-size:11.5px;" onclick="CS.openAssetSpaceDrawer()">打开资料抽屉</button>
          </div>
          <div class="slot-2x2">
            ${slotDefs.map(([key, label, sub]) => {
              const s = slots[key];
              const nid = `img:${sp.id}:slot-${key}`;
              return `<div class="slot-box ${selId === nid ? 'node-selected' : ''}" data-slot-open="${key}" data-studio-node-id="${nid}">
                <div class="slot-box-thumb">
                  <img src="${s.img}" alt="${label}">
                  <span class="ver-stack-pill" style="font-size:10px;">${sub}</span>
                </div>
                <div class="slot-box-foot">
                  <span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${label}</span>
                  <button class="badge ${s.locked ? 'accent' : ''}" data-slot-lock="${key}" onclick="event.stopPropagation()" title="锁定/解锁参考权重">${s.locked ? '🔒' : '🔓'}</button>
                </div>
              </div>`;
            }).join('')}
          </div>

          <div class="field" style="margin-bottom:0;">
            <label>合成提示词（与 4 槽锁定权重协同）</label>
            <textarea class="textarea" id="imgPromptInput" rows="4" style="width:100%;font-size:12.5px;line-height:1.55;">${state.imgPrompt}</textarea>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field" style="margin-bottom:0;">
              <label>画幅比例</label>
              <select class="select" id="imgRatioSel" style="width:100%;">
                ${['16:9', '3:4', '1:1', '9:16'].map((r) => `<option ${state.imgRatio === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>分辨率</label>
              <select class="select" id="imgResSel" style="width:100%;">
                ${['1K', '2K', '4K'].map((r) => `<option ${state.imgRes === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field" style="margin-bottom:0;">
            <label>底层双路由引擎</label>
            <select class="select" id="imgEngineSel" style="width:100%;">
              ${['ComfyUI ControlNet + VTON', 'Gemini Image 多图参考 API', 'OpenAI gpt-image-1 Edits', 'Flux Kontext Pro'].map((e) => `<option ${state.imgEngine === e ? 'selected' : ''}>${e}</option>`).join('')}
            </select>
          </div>

          <button class="btn btn-primary" id="imgGenerateBtn" style="width:100%;margin-top:auto;">✦ 生成 3 组定妆候选（人工确认）</button>
        </aside>

        <!-- Center: Infinite Canvas Stage -->
        <section class="infinite-canvas-stage">${stageInner}</section>
      </div>
    </div>
  </div>`;
};

window.CS.views.bindImageStudio = function bindImageStudio(stage) {
  const { $, state, render, showToast, saveArtifactToSpace, downloadArtifactLocal, selectCanvasNode, getActiveSpaceMeta, go } = window.CS;
  const sp = getActiveSpaceMeta();

  stage.querySelectorAll('[data-imode]').forEach((b) => b.addEventListener('click', () => {
    state.imgMode = b.dataset.imode;
    if (state.imgMode === 'matting') state.imgStageView = 'alpha';
    render();
  }));
  stage.querySelectorAll('[data-istage]').forEach((b) => b.addEventListener('click', () => { state.imgStageView = b.dataset.istage; render(); }));
  stage.querySelectorAll('[data-icand]').forEach((b) => b.addEventListener('click', () => { state.imgCandidate = Number(b.dataset.icand); render(); }));
  stage.querySelectorAll('[data-slot-open]').forEach((el) => el.addEventListener('click', () => window.CS.views.openImageSlotPicker(el.dataset.slotOpen)));
  stage.querySelectorAll('[data-slot-lock]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.slotLock;
    state.imgSlots[k].locked = !state.imgSlots[k].locked;
    showToast(`${state.imgSlots[k].title} 已${state.imgSlots[k].locked ? '锁定' : '解锁'}`);
    render();
  }));

  const frame = $('imgCurtainFrame');
  if (frame) {
    let draggingCurtain = false;
    const updateCurtainAt = (clientX) => {
      if (state.imgStageView !== 'compare') return;
      const rect = frame.getBoundingClientRect();
      const pct = Math.max(5, Math.min(95, Math.round(((clientX - rect.left) / rect.width) * 100)));
      state.imgComparePos = pct;
      const beforeImg = frame.querySelectorAll('img')[1];
      const handle = frame.querySelector('.curtain-handle');
      const range = $('imgCompareRange');
      if (beforeImg) beforeImg.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      if (handle) handle.style.left = `${pct}%`;
      if (range) range.value = pct;
    };
    frame.style.cursor = state.imgStageView === 'compare' ? 'ew-resize' : 'pointer';
    frame.addEventListener('pointerdown', (e) => {
      if (state.imgStageView === 'compare') { draggingCurtain = true; frame.setPointerCapture(e.pointerId); updateCurtainAt(e.clientX); }
    });
    frame.addEventListener('pointermove', (e) => { if (draggingCurtain) updateCurtainAt(e.clientX); });
    frame.addEventListener('pointerup', () => { draggingCurtain = false; });
    frame.addEventListener('click', () => {
      selectCanvasNode({
        studio: 'image', nodeId: `img:${sp.id}:canvas-main`, label: state.imgCandidates[state.imgCandidate].label,
        type: 'composite_artboard', assetId: 'sp_valk_img1',
        params: { ratio: state.imgRatio, resolution: state.imgRes, engine: state.imgEngine, maskOverlay: state.imgMaskOverlay },
      });
    });
  }

  const cr = $('imgCompareRange');
  if (cr) cr.addEventListener('input', (e) => { state.imgComparePos = Number(e.target.value); render(); });
  const mt = $('imgMaskToggleBtn');
  if (mt) mt.addEventListener('click', () => { state.imgMaskOverlay = !state.imgMaskOverlay; render(); });
  const up = $('imgTouchUpscaleBtn');
  if (up) up.addEventListener('click', () => { state.imgRes = '4K'; showToast('已触发 4K 超分精修，画质已切换至 4K'); render(); });
  const t3v = $('imgTo3ViewBtn');
  if (t3v) t3v.addEventListener('click', () => { state.imgMode = 'multiview'; showToast('已生成正/侧/背标准 T-Pose 无光影三视图'); render(); });
  const p3d = $('imgPush3dBtn');
  if (p3d) p3d.addEventListener('click', () => {
    state.g3dRefAsset = { id: 'sp_valk_img1', title: '女武神 T-Pose 正侧背三视图', img: state.imgCandidates[state.imgCandidate].img };
    state.gameSubMode = '3d';
    go({ mode: 'main', route: 'studio-game3d' });
    showToast('已将标准 T-Pose 三视图推送至游戏 3D 建模工作台');
  });

  const pr = $('imgPromptInput');
  if (pr) pr.addEventListener('input', (e) => { state.imgPrompt = e.target.value; });
  const rs = $('imgRatioSel');
  if (rs) rs.addEventListener('change', (e) => { state.imgRatio = e.target.value; });
  const resS = $('imgResSel');
  if (resS) resS.addEventListener('change', (e) => { state.imgRes = e.target.value; });
  const engS = $('imgEngineSel');
  if (engS) engS.addEventListener('change', (e) => { state.imgEngine = e.target.value; });

  const dismiss = $('dismissPropBannerBtn');
  if (dismiss) dismiss.addEventListener('click', () => { state.activeProposalBanner = null; render(); });

  const gen = $('imgGenerateBtn');
  if (gen) gen.addEventListener('click', () => {
    const imgs = ['assets/rain.png', 'assets/dawn.png', 'assets/fabric.png', 'assets/light.png'];
    const nextIdx = (state.imgCandidates.length) % imgs.length;
    state.imgCandidates.unshift({ label: `新生成候选 #${state.imgCandidates.length + 1}`, img: imgs[nextIdx], before: state.imgSlots.mannequin.img });
    state.imgCandidate = 0;
    showToast(`已通过「${state.imgEngine}」生成新候选（已锁定 4 槽权重）`);
    render();
  });

  const saveBtn = $('imgSaveSpaceBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const c = state.imgCandidates[state.imgCandidate] || state.imgCandidates[0];
    const is3v = state.imgMode === 'multiview';
    saveArtifactToSpace({
      title: is3v ? `T-Pose 三视图 · ${sp.name}` : `${c.label} (${state.imgRes})`,
      category: 'image', catLabel: is3v ? '3D 三视图' : '图像', modality: 'image',
      driveSubfolder: 'Images', size: state.imgRes === '4K' ? '3840 × 2160' : '2560 × 1440',
      fileSize: state.imgRes === '4K' ? '12.8 MB' : '5.6 MB', img: c.img,
      formats: [
        { key: 'png', label: '无损分层图 (.png)', ext: 'png' },
        { key: 'alpha_png', label: '透明通道抠图 (.png)', ext: 'png' },
        ...(is3v ? [{ key: 'tpose_zip', label: '三视图打包 (.zip)', ext: 'zip' }] : []),
      ],
      lineage: {
        studio: '图像合成 (Image Studio)', model: state.imgEngine, prompt: state.imgPrompt,
        inputs: [
          { id: state.imgSlots.portrait.id, role: '肖像锁', img: state.imgSlots.portrait.img },
          { id: state.imgSlots.mannequin.id, role: '白模锁', img: state.imgSlots.mannequin.img },
          { id: state.imgSlots.costume.id, role: '服装锁', img: state.imgSlots.costume.img },
        ],
      },
    });
  });

  const dlBtn = $('imgDownloadBtn');
  if (dlBtn) dlBtn.addEventListener('click', () => {
    const c = state.imgCandidates[state.imgCandidate] || state.imgCandidates[0];
    downloadArtifactLocal({
      id: 'img_dl_' + Date.now(), title: c.label, ver: state.imgRes, spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Images',
      sha: 'local_png_' + Date.now(), formats: [{ key: 'png', label: '高清合成图 (.png)', ext: 'png' }],
      lineage: { studio: 'Image Studio', model: state.imgEngine, prompt: state.imgPrompt },
    }, 'png');
  });
};
