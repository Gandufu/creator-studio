window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.openImageSlotPicker = function openImageSlotPicker(slotKey) {
  const { $, DATA, state, openDialog, closeDialog, render, showToast } = window.CS;
  const catMap = { base: 'image', portrait: 'portrait', costume: 'costume', mannequin: 'mannequin' };
  const labelMap = { base: '主图槽（环境/光影）', portrait: '人像槽（五官/发型）', costume: '服装槽（材质/配饰）', mannequin: '姿势 / 白模槽' };
  const preferredCat = catMap[slotKey];
  let showAll = false;
  let pickedAngle = state.imgSlots.mannequin?.viewAngle || '斜侧面';
  let pickedChannel = state.imgSlots.mannequin?.channel || '素体白模';

  function draw() {
    const list = DATA.spaceItems.filter((it) => it.modality === 'image' && (showAll || it.category === preferredCat || it.category === 'image'));
    const variantBar = slotKey === 'mannequin' ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-default);margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span style="font-size:11.5px;color:var(--text-muted);font-weight:600;">视角</span>
          ${['正面', '侧面', '背面', '斜侧面', '俯视', '仰视'].map((a) => `<button class="facet-chip ${pickedAngle === a ? 'active' : ''}" data-pick-ang="${a}">${a}</button>`).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:11.5px;color:var(--text-muted);font-weight:600;">通道</span>
          ${['参考图', '素体白模', '深度图'].map((ch) => `<button class="facet-chip ${pickedChannel === ch ? 'active' : ''}" data-pick-ch="${ch}">${ch}</button>`).join('')}
        </div>
      </div>` : '';

    openDialog({
      title: `选入 ${labelMap[slotKey]}`,
      wide: true,
      body: `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <span class="muted" style="font-size:12px;">全局公共库 · 自由草稿箱 · 项目资料</span>
          <div class="seg">
            <button class="${!showAll ? 'active' : ''}" id="spPickMatched">推荐匹配 (${list.length})</button>
            <button class="${showAll ? 'active' : ''}" id="spPickAll">全部图片</button>
          </div>
        </div>
        ${variantBar}
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          ${list.map((it) => `<article class="asset-v5-card" data-pick-slot-item="${it.id}">
            <div class="asset-v5-thumb" style="aspect-ratio:4/3;">
              <img src="${it.img}" alt="${it.title}" style="${slotKey === 'mannequin' && pickedChannel === '深度图' ? 'filter:grayscale(1) invert(1) contrast(1.4);' : slotKey === 'mannequin' && pickedChannel === '素体白模' ? 'filter:grayscale(1) contrast(1.08);' : ''}">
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
    $('dialogBody').querySelectorAll('[data-pick-ang]').forEach((b) => b.addEventListener('click', () => { pickedAngle = b.dataset.pickAng; draw(); }));
    $('dialogBody').querySelectorAll('[data-pick-ch]').forEach((b) => b.addEventListener('click', () => { pickedChannel = b.dataset.pickCh; draw(); }));
    $('dialogBody').querySelectorAll('[data-pick-slot-item]').forEach((card) => {
      card.addEventListener('click', () => {
        const it = DATA.spaceItems.find((x) => x.id === card.dataset.pickSlotItem);
        if (it) {
          state.imgSlots[slotKey] = {
            ...(state.imgSlots[slotKey] || {}),
            id: it.id, title: it.title, img: it.img, locked: true, enabled: true,
            ...(slotKey === 'mannequin' ? { viewAngle: pickedAngle, channel: pickedChannel } : {}),
          };
          window.CS.composeImageRecipePrompt(true);
          window.CS.selectCanvasNode({
            studio: 'image', nodeId: `img:${state.activeSpace}:slot-${slotKey}`, label: `${labelMap[slotKey]} · ${it.title}`,
            type: 'reference_slot', assetId: it.id, params: { slot: slotKey, viewAngle: pickedAngle, channel: pickedChannel },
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
    ['base', '主图', '环境与光影'],
    ['portrait', '人像', '五官与发型'],
    ['costume', '服装', '材质与配饰'],
    ['mannequin', '姿势/白模', `${slots.mannequin.viewAngle || '斜侧面'}·${slots.mannequin.channel || '素体白模'}`],
  ];

  // Compute deterministic reference order chips (zero token cost)
  const refOrder = [];
  if (slots.mannequin.enabled && state.imgExpr !== '保留主图神态') {
    refOrder.push(`图1 姿势(${slots.mannequin.viewAngle}·${slots.mannequin.channel})`);
    if (slots.base.enabled) refOrder.push('图2 主图');
    if (slots.portrait.enabled) refOrder.push('图3 人像');
    if (slots.costume.enabled) refOrder.push('图4 服装');
  } else {
    if (slots.base.enabled) refOrder.push('图1 主图');
    if (slots.portrait.enabled) refOrder.push('图2 人像');
    if (slots.costume.enabled) refOrder.push('图3 服装');
    if (slots.mannequin.enabled) refOrder.push(`图4 姿势(${slots.mannequin.viewAngle})`);
  }

  let stageInner = '';
  if (state.imgMode === 'multiview') {
    stageInner = `
      <div style="width:min(1040px,94%);display:grid;grid-template-columns:repeat(3,1fr);gap:14px;" data-studio-node-id="img:${sp.id}:tpose-sheet" class="${selId.includes('tpose') ? 'node-selected' : ''}">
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
        <button class="btn btn-primary btn-sm" id="imgPush3dBtn">🧊 送入游戏 3D 建模 →</button>
      </div>`;
  } else {
    stageInner = `
      <div class="lovart-float-bar">
        <button class="${state.imgStageView === 'single' ? 'active' : ''}" data-istage="single">单图精修</button>
        <button class="${state.imgStageView === 'compare' ? 'active' : ''}" data-istage="compare">⇄ 卷帘对比</button>
        <button class="${state.imgStageView === 'alpha' ? 'active' : ''}" data-istage="alpha">✂ 透明抠图</button>
        <span style="width:1px;height:16px;background:rgba(255,255,255,0.16);margin:0 2px;"></span>
        <button class="${state.imgMaskOverlay ? 'active' : ''}" id="imgMaskToggleBtn">◎ 蒙版层</button>
        <button id="imgTouchUpscaleBtn">⬆ 4K 超分</button>
        <button id="imgTo3ViewBtn">🧊 三视图</button>
      </div>

      <div class="curtain-frame ${state.imgStageView === 'alpha' ? 'checker-bg' : ''} ${selId === `img:${sp.id}:canvas-main` ? 'node-selected' : ''}"
           id="imgCurtainFrame"
           data-studio-node-id="img:${sp.id}:canvas-main">
        <img src="${cand.img}" alt="${cand.label}" style="${state.imgStageView === 'alpha' ? 'filter:drop-shadow(0 12px 24px rgba(0,0,0,0.45));mix-blend-mode:normal;' : ''}">
        ${state.imgStageView === 'compare' ? `
          <img src="${slots.base.img}" alt="主图输入对比" style="clip-path:inset(0 ${100 - state.imgComparePos}% 0 0);opacity:0.94;">
          <div class="curtain-handle" style="left:${state.imgComparePos}%;"><div class="curtain-knob">⇄</div></div>
          <span class="ver-stack-pill" style="left:10px;right:auto;">主图输入</span>
          <span class="ver-stack-pill">合成成图 (${state.imgRes})</span>
        ` : `<span class="ver-stack-pill">${state.imgStageView === 'alpha' ? 'RGBA 透明分层' : `${cand.label} · ${state.imgRatio}`}</span>`}
        ${state.imgMaskOverlay ? `<div style="position:absolute;top:24%;left:36%;width:28%;height:26%;border:2px dashed #fbbf24;background:rgba(251,191,36,0.22);border-radius:12px;display:grid;place-items:center;color:#fef08a;font-size:11.5px;font-weight:700;">🔒 领口/徽标保留蒙版</div>` : ''}
      </div>

      ${state.imgStageView === 'compare' ? `
        <div style="display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:var(--text-muted);">
          <span>主图输入</span>
          <input type="range" id="imgCompareRange" min="5" max="95" value="${state.imgComparePos}" style="width:220px;accent-color:var(--accent);">
          <span>合成成图</span>
        </div>` : ''}

      <div style="display:flex;align-items:center;gap:8px;margin-top:14px;flex-wrap:wrap;justify-content:center;">
        ${state.imgCandidates.map((c, idx) => `
          <button data-icand="${idx}" style="display:flex;align-items:center;gap:7px;padding:4px 9px 4px 4px;border-radius:9px;border:1px solid ${state.imgCandidate === idx ? 'var(--accent)' : 'var(--border-default)'};background:var(--bg-app);color:var(--text-primary);font-size:12px;">
            <img src="${c.img}" alt="" style="width:36px;height:26px;border-radius:5px;object-fit:cover;">
            <span>${c.label}</span>
          </button>`).join('')}
      </div>`;
  }

  return `<div class="studio-v5-shell">
    <div class="studio-v5-bar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <b style="font-size:14px;">🖼️ 图像合成</b>
        <div class="seg">
          <button class="${state.imgMode === 'compose' ? 'active' : ''}" data-imode="compose">角色换装合成</button>
          <button class="${state.imgMode === 'multiview' ? 'active' : ''}" data-imode="multiview">3D 三视图</button>
          <button class="${state.imgMode === 'matting' ? 'active' : ''}" data-imode="matting">透明抠图</button>
        </div>
        <span class="node-id-chip" title="实时同步至 MCP studio://canvas/selection">${state.liveSelection.nodeId}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button class="btn btn-soft btn-sm" id="imgRecipesDrawerBtn">🔖 配方库 (${state.imgSavedRecipes.length})</button>
        <button class="btn btn-secondary btn-sm" id="imgSaveAsCaseBtn">📌 存为案例</button>
        <button class="btn btn-secondary btn-sm" id="imgDownloadBtn">⬇️ 下载 PNG</button>
        <button class="btn btn-primary btn-sm" id="imgSaveSpaceBtn">☁ 存入空间</button>
      </div>
    </div>

    ${state.activeProposalBanner ? `<div style="padding:8px 16px;background:var(--accent-soft);border-bottom:1px solid var(--border-default);display:flex;align-items:center;justify-content:space-between;font-size:12.5px;">
      <span>✦ 已载入：<b>${state.activeProposalBanner}</b></span>
      <button class="btn btn-ghost btn-sm" id="dismissPropBannerBtn">✕</button>
    </div>` : ''}

    <div class="studio-v5-main">
      <div class="img-studio-grid">
        <aside class="img-slots-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <b style="font-size:12.5px;white-space:nowrap;">4 槽位参考配方</b>
            <button class="link-quiet" style="font-size:11.5px;white-space:nowrap;flex-shrink:0;" onclick="CS.openAssetSpaceDrawer()">打开资料抽屉</button>
          </div>
          <div class="slot-2x2">
            ${slotDefs.map(([key, label, sub]) => {
              const s = slots[key];
              const nid = `img:${sp.id}:slot-${key}`;
              return `<div class="slot-box ${selId === nid ? 'node-selected' : ''}" style="${s.enabled ? '' : 'opacity:0.46;'}" data-slot-open="${key}" data-studio-node-id="${nid}">
                <div class="slot-box-thumb">
                  <img src="${s.img}" alt="${label}" style="${key === 'mannequin' && s.channel === '深度图' ? 'filter:grayscale(1) invert(1) contrast(1.4);' : ''}">
                  <span class="ver-stack-pill" style="font-size:10px;">${sub}</span>
                </div>
                <div class="slot-box-foot">
                  <span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${label}</span>
                  <button class="badge ${s.enabled ? 'accent' : ''}" data-slot-toggle="${key}" onclick="event.stopPropagation()" title="启用/停用该参考槽">${s.enabled ? '✓ 启用' : '关闭'}</button>
                </div>
              </div>`;
            }).join('')}
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 9px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-subtle);font-size:11.5px;">
            <span style="font-weight:600;color:var(--text-secondary);">局部保留蒙版（领口/徽标）</span>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="imgKeepMaskChk" ${state.imgKeepMask ? 'checked' : ''}>
              <span>${state.imgKeepMask ? '开启' : '关闭'}</span>
            </label>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field" style="margin-bottom:0;">
              <label>画风预设</label>
              <select class="select" id="imgStyleSel" style="width:100%;">
                ${['写实电影', '棚拍时尚', '赛博暗调', '二次元厚涂'].map((st) => `<option ${state.imgStyle === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>表情与神态</label>
              <select class="select" id="imgExprSel" style="width:100%;">
                ${['自然重绘', '保留主图神态'].map((ex) => `<option ${state.imgExpr === ex ? 'selected' : ''}>${ex}</option>`).join('')}
              </select>
            </div>
          </div>

          <!-- Deterministic Reference Ordering Strip -->
          <div style="padding:8px 10px;border-radius:9px;background:var(--bg-subtle);border:1px solid var(--border-default);">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
              <span style="font-size:11px;font-weight:700;color:var(--text-secondary);">确定性参考图序（0 费用规则编排）</span>
              <button class="link-quiet" id="imgCopyRecipeBtn" style="font-size:11px;">⧉ 复制配方</button>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${refOrder.length ? refOrder.map((chip) => `<span class="badge accent" style="height:20px;font-size:10.5px;">${chip}</span>`).join('') : '<span class="muted" style="font-size:11px;">纯文生图模式（未启用参考图）</span>'}
            </div>
          </div>

          <div class="field" style="margin-bottom:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
              <label style="margin:0;">编排提示词</label>
              <div style="display:flex;gap:8px;">
                <button class="link-muted" id="imgRecomposeBtn" style="font-size:11px;">↺ 规则重编</button>
                <button class="link-quiet" id="imgAiOptPromptBtn" style="font-size:11px;">✦ AI 优化</button>
              </div>
            </div>
            <textarea class="textarea" id="imgPromptInput" rows="5" style="width:100%;font-size:12.5px;line-height:1.55;">${state.imgPrompt}</textarea>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field" style="margin-bottom:0;">
              <label>画幅</label>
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
            <label>生图模型路由（支持工作区托管 / 个人 Key）</label>
            <select class="select" id="imgEngineSel" style="width:100%;">
              ${[
                'Gemini Image 多图参考 API',
                'OpenAI GPT Image Edits',
                '阿里通义千问 Qwen Image',
                '火山方舟豆包 Doubao Seedream',
                'Flux Kontext Pro',
                'PixAI 角色生成',
                '本地 ComfyUI ControlNet + VTON',
              ].map((e) => `<option ${state.imgEngine === e ? 'selected' : ''}>${e}</option>`).join('')}
            </select>
          </div>

          <div style="position:sticky;bottom:0;background:var(--bg-app);padding:12px 0 14px;margin-top:auto;border-top:1px solid var(--border-subtle);z-index:2;">
            <button class="btn btn-primary" id="imgGenerateBtn" style="width:100%;">✦ 生成候选图</button>
          </div>
        </aside>

        <section class="infinite-canvas-stage">${stageInner}</section>
      </div>
    </div>
  </div>`;
};

window.CS.views.bindImageStudio = function bindImageStudio(stage) {
  const { $, DATA, state, render, showToast, openDialog, closeDialog, saveArtifactToSpace, downloadArtifactLocal, selectCanvasNode, getActiveSpaceMeta, go, composeImageRecipePrompt } = window.CS;
  const sp = getActiveSpaceMeta();

  stage.querySelectorAll('[data-imode]').forEach((b) => b.addEventListener('click', () => {
    state.imgMode = b.dataset.imode;
    if (state.imgMode === 'matting') state.imgStageView = 'alpha';
    render();
  }));
  stage.querySelectorAll('[data-istage]').forEach((b) => b.addEventListener('click', () => { state.imgStageView = b.dataset.istage; render(); }));
  stage.querySelectorAll('[data-icand]').forEach((b) => b.addEventListener('click', () => { state.imgCandidate = Number(b.dataset.icand); render(); }));
  stage.querySelectorAll('[data-slot-open]').forEach((el) => el.addEventListener('click', () => window.CS.views.openImageSlotPicker(el.dataset.slotOpen)));
  stage.querySelectorAll('[data-slot-toggle]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.slotToggle;
    state.imgSlots[k].enabled = !state.imgSlots[k].enabled;
    composeImageRecipePrompt(true);
    showToast(`${state.imgSlots[k].title} 已${state.imgSlots[k].enabled ? '启用' : '停用'}，参考图序已重算`);
    render();
  }));

  const km = $('imgKeepMaskChk');
  if (km) km.addEventListener('change', (e) => { state.imgKeepMask = e.target.checked; composeImageRecipePrompt(true); render(); });
  const sty = $('imgStyleSel');
  if (sty) sty.addEventListener('change', (e) => { state.imgStyle = e.target.value; composeImageRecipePrompt(true); render(); });
  const exp = $('imgExprSel');
  if (exp) exp.addEventListener('change', (e) => { state.imgExpr = e.target.value; composeImageRecipePrompt(true); render(); });

  const recomp = $('imgRecomposeBtn');
  if (recomp) recomp.addEventListener('click', () => { composeImageRecipePrompt(true); showToast('已按当前启用槽位重新编排图序与提示词（0 费用）'); render(); });

  const aiOpt = $('imgAiOptPromptBtn');
  if (aiOpt) aiOpt.addEventListener('click', () => {
    state.imgPrompt = `${state.imgPrompt} [AI 多模态压缩图润色：强化面部与主光源冷暖过渡，压实服装织物高光与景深层次]`;
    showToast('已完成压缩参考图多模态优化');
    render();
  });

  const copyRec = $('imgCopyRecipeBtn');
  if (copyRec) copyRec.addEventListener('click', () => {
    showToast('已复制「参考图顺序 + 完整提示词配方」，可直接粘贴至外部生图工具');
  });

  const saveCurrentRecipe = () => {
    const enabledCnt = Object.values(state.imgSlots).filter((x) => x.enabled).length;
    state.imgSavedRecipes.unshift({
      id: 'rec_' + Date.now(),
      name: `${sp.name.slice(0, 8)} · ${state.imgStyle}配方`,
      style: state.imgStyle,
      expr: state.imgExpr,
      slotsSummary: `${enabledCnt} 槽启用 · ${state.imgSlots.mannequin.viewAngle}/${state.imgSlots.mannequin.channel}`,
      updated: '刚刚',
    });
    showToast('已保存至可复用角色配方库');
    render();
  };

  const recTop = $('imgSaveRecipeTopBtn');
  if (recTop) recTop.addEventListener('click', saveCurrentRecipe);

  const recDrawerBtn = $('imgRecipesDrawerBtn');
  if (recDrawerBtn) recDrawerBtn.addEventListener('click', () => {
    openDialog({
      title: `可复用角色配方库 (${state.imgSavedRecipes.length})`,
      body: `<div style="display:flex;flex-direction:column;gap:8px;">
        ${state.imgSavedRecipes.map((r, i) => `<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);">
          <div>
            <b style="font-size:13px;display:block;">${r.name}</b>
            <span class="muted" style="font-size:11.5px;">${r.slotsSummary} · ${r.style} · ${r.expr} · ${r.updated}</span>
          </div>
          <button class="btn btn-secondary btn-sm" data-apply-rec="${i}">载入合成台</button>
        </div>`).join('')}
      </div>`,
      foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">关闭</button>
        <button class="btn btn-primary btn-sm" id="dlgSaveCurrRecBtn">+ 保存当前配方</button>`,
    });
    $('dlgSaveCurrRecBtn')?.addEventListener('click', () => { closeDialog(); saveCurrentRecipe(); });
    $('dialogBody').querySelectorAll('[data-apply-rec]').forEach((b) => b.addEventListener('click', () => {
      const r = state.imgSavedRecipes[Number(b.dataset.applyRec)];
      if (r) {
        state.imgStyle = r.style;
        state.imgExpr = r.expr;
        composeImageRecipePrompt(true);
        closeDialog();
        showToast(`已载入配方「${r.name}」`);
        render();
      }
    }));
  });

  const saveCaseBtn = $('imgSaveAsCaseBtn');
  if (saveCaseBtn) saveCaseBtn.addEventListener('click', () => {
    const c = state.imgCandidates[state.imgCandidate] || state.imgCandidates[0];
    const newId = 'c_' + Date.now();
    DATA.cases.unshift({
      id: newId,
      title: `${c.label} · 合成沉淀`,
      kind: '案例库',
      status: '草稿',
      edition: 1,
      author: '本工作台合成',
      model: state.imgEngine,
      tags: [state.imgStyle, state.imgRatio, state.imgRes],
      frames: [{
        img: c.img,
        orig: state.imgPrompt,
        zh: state.imgPrompt,
        observed: `${state.imgStyle} · ${state.imgRatio} · ${state.imgEngine}`,
        inferred: '由 4 槽合成台确定性编排沉淀，待人工核准入馆',
      }],
    });
    showToast('已沉淀为灵感库新案例（草稿态），可随时核准入馆并同步 Drive');
  });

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
        params: { ratio: state.imgRatio, resolution: state.imgRes, style: state.imgStyle, engine: state.imgEngine },
      });
    });
  }

  const cr = $('imgCompareRange');
  if (cr) cr.addEventListener('input', (e) => { state.imgComparePos = Number(e.target.value); render(); });
  const mt = $('imgMaskToggleBtn');
  if (mt) mt.addEventListener('click', () => { state.imgMaskOverlay = !state.imgMaskOverlay; render(); });
  const up = $('imgTouchUpscaleBtn');
  if (up) up.addEventListener('click', () => { state.imgRes = '4K'; showToast('画质已切换至 4K 超分'); render(); });
  const t3v = $('imgTo3ViewBtn');
  if (t3v) t3v.addEventListener('click', () => { state.imgMode = 'multiview'; showToast('已生成正/侧/背 T-Pose 无光影三视图'); render(); });
  const p3d = $('imgPush3dBtn');
  if (p3d) p3d.addEventListener('click', () => {
    state.g3dRefAsset = { id: 'sp_valk_img1', title: '女武神 T-Pose 正侧背三视图', img: state.imgCandidates[state.imgCandidate].img };
    state.gameSubMode = '3d';
    go({ mode: 'main', route: 'studio-game3d' });
    showToast('已将 T-Pose 三视图送入游戏 3D 建模');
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
    state.imgCandidates.unshift({ label: `生成候选 #${state.imgCandidates.length + 1}`, img: imgs[nextIdx], before: state.imgSlots.base.img });
    state.imgCandidate = 0;
    showToast(`已通过「${state.imgEngine}」生成新候选`);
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
          { id: state.imgSlots.base.id, role: '主图', img: state.imgSlots.base.img },
          { id: state.imgSlots.portrait.id, role: '人像', img: state.imgSlots.portrait.img },
          { id: state.imgSlots.costume.id, role: '服装', img: state.imgSlots.costume.img },
          { id: state.imgSlots.mannequin.id, role: `姿势(${state.imgSlots.mannequin.viewAngle})`, img: state.imgSlots.mannequin.img },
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
