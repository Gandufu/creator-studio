window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

// Lightweight adapter so preserved PixelLab 2D Pixel & Set.a.light 3D Previs plug cleanly inside Game 3D & VFX sub-modes!
window.CS.views.wrapStudioWorkspace = function wrapStudioWorkspace(_mode, innerHtml) {
  return `<div style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:auto;">${innerHtml}</div>`;
};

window.CS.views.renderGame3dStudio = function renderGame3dStudio() {
  const { state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const sub = state.gameSubMode || '3d';
  const selId = state.liveSelection?.nodeId || '';

  const shaderCode = state.vfxEngine === 'Unity URP HLSL'
    ? `// Unity URP Unlit Premultiplied Alpha Flipbook Shader
Shader "CreatorStudio/VFX_FlipbookSlash" {
  Properties { _MainTex ("Sprite Sheet ${state.vfxGrid}", 2D) = "white" {} _Grid ("Cols/Rows", Float) = ${state.vfxGrid === '8x8' ? '8' : '4'} _Glow ("HDR Intensity", Range(1,6)) = 3.2 }
  SubShader { Tags { "Queue"="Transparent" "RenderType"="Transparent" } Blend One OneMinusSrcAlpha ZWrite Off }`
    : state.vfxEngine === 'UE5 Material'
      ? `// UE5 FlipBook SubUV Particle Material Params
SubUV_Columns = ${state.vfxGrid === '8x8' ? '8' : '4'}; SubUV_Rows = ${state.vfxGrid === '8x8' ? '8' : '4'};
BlendMode = Translucent (Premultiplied); EmissiveBoost = 3.4; SoftParticleDepth = 24.0;`
      : `// Godot 4 CanvasItem / Spatial VFX Flipbook
shader_type spatial; render_mode unshaded, blend_add, cull_disabled;
uniform int grid_size = ${state.vfxGrid === '8x8' ? '8' : '4'}; uniform float glow = 3.0;`;

  let bodyHtml = '';
  if (sub === '3d') {
    bodyHtml = `
      <div class="game3d-grid">
        <!-- Left: Tripo Studio + Meshy + Headless Blender Quad Remesh / PBR / Auto-Rig -->
        <aside class="game3d-controls">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <b style="font-size:12.5px;">三视图输入（来自资料空间）</b>
            <button class="link-quiet" style="font-size:11.5px;" onclick="CS.openAssetSpaceDrawer()">从资料空间替换</button>
          </div>
          <div style="display:grid;grid-template-columns:68px minmax(0,1fr);gap:10px;padding:9px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);align-items:center;">
            <img src="${state.g3dRefAsset.img}" alt="" style="width:68px;height:52px;border-radius:7px;object-fit:cover;">
            <div style="min-width:0;">
              <b style="font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${state.g3dRefAsset.title}</b>
              <span class="badge ok" style="margin-top:4px;font-size:10px;">T-Pose 正/侧/背已就绪</span>
            </div>
          </div>

          <div style="padding:11px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);display:grid;gap:10px;">
            <b style="font-size:12.5px;">Headless Blender 工业可用性管线</b>
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                <span>四边面重拓扑面数预算</span>
                <b class="mono" style="color:var(--accent);">${state.g3dQuads},000 Quads</b>
              </div>
              <input type="range" id="g3dQuadRange" min="5" max="50" step="1" value="${state.g3dQuads}" style="width:100%;accent-color:var(--accent);">
              <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-muted);" class="mono"><span>5k 移动端</span><span>18k 端游标准</span><span>50k 影视高模</span></div>
            </div>

            <div class="field" style="margin-bottom:0;">
              <label>PBR 贴图烘焙精度 (Base/Normal/Rough/Metal/AO)</label>
              <div class="seg" style="width:100%;">
                ${['1K', '2K', '4K'].map((r) => `<button class="${state.g3dPbrRes === r ? 'active' : ''}" data-g3d-pbr="${r}" style="flex:1;">${r} PBR</button>`).join('')}
              </div>
            </div>

            <label class="check-row" style="margin:0;">
              <input type="checkbox" id="g3dRigChk" ${state.g3dAutoRig ? 'checked' : ''}>
              <span><b>Humanoid 自动绑骨 & 蒙皮权重</b></span>
            </label>
            ${state.g3dAutoRig ? `
              <select class="select" id="g3dRigStdSel" style="width:100%;">
                ${['Unity Humanoid (Mecanim · 65 Bones)', 'UE5 Mannequin (Quinn · 68 Bones)', 'Godot 4 SkeletonProfileHumanoid'].map((r) => `<option ${state.g3dRigStandard === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>` : ''}
          </div>

          <button class="btn btn-primary" id="g3dBuildMeshBtn" style="width:100%;">🧊 生成 / 重拓扑并自动绑骨</button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:auto;">
            <button class="btn btn-secondary btn-sm" id="g3dDlGlbBtn">⬇ .glb 网格</button>
            <button class="btn btn-secondary btn-sm" id="g3dDlFbxBtn">⬇ FBX+PBR.zip</button>
          </div>
        </aside>

        <!-- Center: Interactive 360° WebGL/Canvas 3D Viewport -->
        <section class="viewport-3d-wrap ${selId.includes('g3d:') ? 'node-selected' : ''}" id="g3dViewportWrap" data-studio-node-id="g3d:${sp.id}:mesh-valkyrie">
          <div class="viewport-hud-top">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge" style="background:rgba(15,18,24,0.82);color:#eef1f8;border:1px solid rgba(255,255,255,0.14);">Quads: <b class="mono" style="margin-left:4px;color:#6d94ff;">${(state.g3dQuads * 1012).toLocaleString()}</b></span>
              <span class="badge" style="background:rgba(15,18,24,0.82);color:#eef1f8;border:1px solid rgba(255,255,255,0.14);">PBR: <b class="mono" style="margin-left:4px;color:#4ade80;">${state.g3dPbrRes}</b></span>
              <span class="badge" style="background:rgba(15,18,24,0.82);color:#eef1f8;border:1px solid rgba(255,255,255,0.14);">Rig: <b class="mono" style="margin-left:4px;color:#fbbf24;">${state.g3dAutoRig ? '65 Bones ✓' : '未绑骨'}</b></span>
            </div>
            <div class="viewport-mode-bar">
              ${[['wire', '线框'], ['clay', '白模'], ['pbr', 'PBR 材质'], ['rig', '骨骼预览'], ['vfx', 'VFX 叠加']].map(([k, lbl]) => `<button class="${state.g3dViewportMode === k ? 'active' : ''}" data-g3d-vm="${k}">${lbl}</button>`).join('')}
            </div>
          </div>
          <canvas id="studio3dCanvas" width="820" height="540" style="width:100%;height:100%;cursor:grab;"></canvas>
          <div style="position:absolute;bottom:14px;left:14px;right:14px;display:flex;justify-content:space-between;font-size:11.5px;color:#94a3b8;pointer-events:none;">
            <span>鼠标左键拖拽 360° 轨道旋转检查四边面布线与肩胯权重</span>
            <span class="mono">Tripo3D + Headless Blender 4.3 · ${state.g3dRigStandard}</span>
          </div>
        </section>
      </div>`;
  } else if (sub === 'vfx') {
    bodyHtml = `
      <div class="game3d-grid">
        <aside class="game3d-controls">
          <b style="font-size:12.5px;">2D Alpha 透明游戏特效序列帧 & Shader</b>
          <div class="field" style="margin-bottom:0;">
            <label>特效预设</label>
            <div style="display:grid;gap:6px;">
              ${[['slash', '⚡ 赛博电弧刀光 (Slash)'], ['blast', '🔥 高能爆裂冲击 (Blast)'], ['aura', '🛡️ 量子护盾光环 (Aura)']].map(([k, lbl]) => `<button class="btn ${state.vfxPreset === k ? 'btn-primary' : 'btn-secondary'} btn-sm" style="justify-content:flex-start;width:100%;" data-vfx-preset="${k}">${lbl}</button>`).join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field" style="margin-bottom:0;">
              <label>序列帧网格</label>
              <div class="seg" style="width:100%;">
                <button class="${state.vfxGrid === '4x4' ? 'active' : ''}" data-vfx-grid="4x4" style="flex:1;">4×4</button>
                <button class="${state.vfxGrid === '8x8' ? 'active' : ''}" data-vfx-grid="8x8" style="flex:1;">8×8</button>
              </div>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>查看方式</label>
              <div class="seg" style="width:100%;">
                <button class="${state.vfxView === 'anim' ? 'active' : ''}" data-vfx-view="anim" style="flex:1;">动态</button>
                <button class="${state.vfxView === 'sheet' ? 'active' : ''}" data-vfx-view="sheet" style="flex:1;">大图</button>
              </div>
            </div>
          </div>

          <label class="check-row" style="margin:0;">
            <input type="checkbox" id="vfxAlphaChk" ${state.vfxAlpha ? 'checked' : ''}>
            <span>Premultiplied Alpha 透明通道（零黑边）</span>
          </label>

          <div class="field" style="margin-bottom:0;">
            <label>目标游戏引擎粒子 Shader 导出</label>
            <select class="select" id="vfxEngineSel" style="width:100%;">
              ${['Unity URP HLSL', 'UE5 Material', 'Godot 4 Shader'].map((e) => `<option ${state.vfxEngine === e ? 'selected' : ''}>${e}</option>`).join('')}
            </select>
          </div>
          <pre class="code-block" style="font-size:11px;max-height:140px;overflow:auto;">${shaderCode}</pre>
          <button class="btn btn-secondary btn-sm" id="copyShaderBtn">📋 复制引擎 Shader 代码</button>
        </aside>

        <section class="viewport-3d-wrap ${state.vfxAlpha ? 'checker-bg' : ''}" data-studio-node-id="g3d:${sp.id}:vfx-${state.vfxPreset}">
          <div class="viewport-hud-top">
            <span class="badge ok" style="background:rgba(15,18,24,0.86);">RGBA Premultiplied Alpha · ${state.vfxGrid === '8x8' ? '64 Frames' : '16 Frames'} (2048×2048)</span>
            <button class="btn btn-secondary btn-sm" id="vfxTogglePlayBtn" style="height:28px;">${state.vfxPlaying ? '⏸ 暂停循环' : '▶ 播放循环'}</button>
          </div>
          <canvas id="studioVfxCanvas" width="760" height="500" style="width:100%;height:100%;"></canvas>
        </section>
      </div>`;
  } else if (sub === 'pixel') {
    const pStage = state.pixelStage === 'anim' ? '游戏·动画' : '游戏·角色';
    const toggleBar = `<div style="padding:8px 14px;border-bottom:1px solid var(--border-default);background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;font-size:12px;">
      <div class="seg">
        <button class="${pStage === '游戏·角色' ? 'active' : ''}" data-px-stage="char">① 4/8 向像素角色旋转</button>
        <button class="${pStage === '游戏·动画' ? 'active' : ''}" data-px-stage="anim">② 2D 骨骼动画与 Dope Sheet</button>
      </div>
      <span class="mono muted">PixelLab × Aseprite × Godot 4 .tres</span>
    </div>`;
    bodyHtml = `<div style="flex:1;display:flex;flex-direction:column;min-height:0;overflow:hidden;">${toggleBar}${window.CS.views.renderPixelStudio ? window.CS.views.renderPixelStudio(pStage) : ''}</div>`;
  } else {
    bodyHtml = window.CS.views.renderPrevisStudio ? window.CS.views.renderPrevisStudio() : '';
  }

  return `<div class="studio-v5-shell">
    <div class="studio-v5-bar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <b style="font-size:14px;">🧊 游戏 3D 与特效</b>
        <div class="seg">
          <button class="${sub === '3d' ? 'active' : ''}" data-gsub="3d">🧊 3D 建模与绑骨</button>
          <button class="${sub === 'vfx' ? 'active' : ''}" data-gsub="vfx">✨ 游戏 VFX 特效</button>
          <button class="${sub === 'pixel' ? 'active' : ''}" data-gsub="pixel">👾 2D 像素与骨骼</button>
          <button class="${sub === 'previs' ? 'active' : ''}" data-gsub="previs">💡 3D 布光预演</button>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button class="btn btn-soft btn-sm" onclick="CS.openStudioCopilot('game3d')">✦ AI 副驾驶</button>
        <button class="btn btn-secondary btn-sm" id="g3dTopDownloadBtn">⬇️ 下载引擎包</button>
        <button class="btn btn-primary btn-sm" id="g3dSaveSpaceBtn">☁ 存入资料空间</button>
      </div>
    </div>
    <div class="studio-v5-main">${bodyHtml}</div>
  </div>`;
};

window.CS.views.bindGame3dStudio = function bindGame3dStudio(stage) {
  const { $, state, render, showToast, saveArtifactToSpace, downloadArtifactLocal, selectCanvasNode, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();

  stage.querySelectorAll('[data-gsub]').forEach((b) => b.addEventListener('click', () => { state.gameSubMode = b.dataset.gsub; render(); }));

  if (state.gameSubMode === '3d') {
    window.CS.mountInteractive3DCanvas($('studio3dCanvas'), {
      getMode: () => state.g3dViewportMode,
      getQuads: () => state.g3dQuads,
    });
    stage.querySelectorAll('[data-g3d-vm]').forEach((b) => b.addEventListener('click', () => {
      state.g3dViewportMode = b.dataset.g3dVm;
      selectCanvasNode({ studio: 'game3d', nodeId: `g3d:${sp.id}:mesh-valkyrie`, label: `3D 角色网格 (${state.g3dQuads}k Quads)`, type: 'mesh_3d', params: { quads: state.g3dQuads * 1000, pbr: state.g3dPbrRes, rig: state.g3dAutoRig, mode: state.g3dViewportMode } });
      render();
    }));
    stage.querySelectorAll('[data-g3d-pbr]').forEach((b) => b.addEventListener('click', () => { state.g3dPbrRes = b.dataset.g3dPbr; render(); }));
    const qr = $('g3dQuadRange');
    if (qr) qr.addEventListener('input', (e) => { state.g3dQuads = Number(e.target.value); render(); });
    const rc = $('g3dRigChk');
    if (rc) rc.addEventListener('change', (e) => { state.g3dAutoRig = e.target.checked; render(); });
    const rs = $('g3dRigStdSel');
    if (rs) rs.addEventListener('change', (e) => { state.g3dRigStandard = e.target.value; render(); });
    const bm = $('g3dBuildMeshBtn');
    if (bm) bm.addEventListener('click', () => {
      state.g3dViewportMode = state.g3dAutoRig ? 'rig' : 'pbr';
      showToast(`Headless Blender 已完成 ${state.g3dQuads}k 四边面重拓扑 + ${state.g3dPbrRes} PBR 烘焙${state.g3dAutoRig ? ' + Humanoid 自动绑骨' : ''}`);
      render();
    });
    const d1 = $('g3dDlGlbBtn'), d2 = $('g3dDlFbxBtn');
    if (d1) d1.addEventListener('click', () => downloadArtifactLocal({ id: 'g3d_glb', title: `${sp.name}_3D模型_${state.g3dQuads}k`, ver: 'v3', spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Game_3D_VFX', sha: 'glb_mesh', formats: [{ key: 'glb', label: '轻量模型 (.glb)', ext: 'glb' }], lineage: { quads: state.g3dQuads * 1000, pbr: state.g3dPbrRes } }, 'glb'));
    if (d2) d2.addEventListener('click', () => downloadArtifactLocal({ id: 'g3d_fbx', title: `${sp.name}_Unity_FBX_PBR`, ver: 'v3', spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Game_3D_VFX', sha: 'fbx_pbr', formats: [{ key: 'unity_fbx_zip', label: 'Unity FBX + 4K PBR 完整包 (.zip)', ext: 'zip' }], lineage: { quads: state.g3dQuads * 1000, rig: state.g3dRigStandard } }, 'unity_fbx_zip'));
  } else if (state.gameSubMode === 'vfx') {
    window.CS.mountVfxCanvas($('studioVfxCanvas'), {
      getPreset: () => state.vfxPreset,
      getView: () => state.vfxView,
      getGrid: () => state.vfxGrid,
      getPlaying: () => state.vfxPlaying,
    });
    stage.querySelectorAll('[data-vfx-preset]').forEach((b) => b.addEventListener('click', () => { state.vfxPreset = b.dataset.vfxPreset; render(); }));
    stage.querySelectorAll('[data-vfx-grid]').forEach((b) => b.addEventListener('click', () => { state.vfxGrid = b.dataset.vfxGrid; render(); }));
    stage.querySelectorAll('[data-vfx-view]').forEach((b) => b.addEventListener('click', () => { state.vfxView = b.dataset.vfxView; render(); }));
    const ac = $('vfxAlphaChk');
    if (ac) ac.addEventListener('change', (e) => { state.vfxAlpha = e.target.checked; render(); });
    const es = $('vfxEngineSel');
    if (es) es.addEventListener('change', (e) => { state.vfxEngine = e.target.value; render(); });
    const tp = $('vfxTogglePlayBtn');
    if (tp) tp.addEventListener('click', () => { state.vfxPlaying = !state.vfxPlaying; render(); });
    const cs = $('copyShaderBtn');
    if (cs) cs.addEventListener('click', () => showToast(`已复制 ${state.vfxEngine} 粒子序列帧 Shader 代码`));
  } else if (state.gameSubMode === 'pixel') {
    stage.querySelectorAll('[data-px-stage]').forEach((b) => b.addEventListener('click', () => { state.pixelStage = b.dataset.pxStage; render(); }));
    const enterAnim = $('pixelEnterAnimBtn');
    if (enterAnim) enterAnim.addEventListener('click', () => { state.pixelStage = 'anim'; showToast('已带 8 向像素角色进入 2D 骨骼与 Dope Sheet 舞台'); render(); });
    if (window.CS.views.bindPixelStudio) window.CS.views.bindPixelStudio(stage);
  } else if (state.gameSubMode === 'previs' && window.CS.views.bindPrevisStudio) {
    window.CS.views.bindPrevisStudio(stage);
  }

  const saveBtn = $('g3dSaveSpaceBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const isVfx = state.gameSubMode === 'vfx';
    saveArtifactToSpace({
      title: isVfx ? `${state.vfxPreset.toUpperCase()} ${state.vfxGrid} Alpha VFX 序列帧` : `${sp.name} · 3D 绑骨模型 (${state.g3dQuads}k Quads)`,
      category: isVfx ? 'vfx' : 'model3d',
      catLabel: isVfx ? 'VFX 特效' : '3D 模型',
      modality: isVfx ? 'vfx' : 'model3d',
      driveSubfolder: 'Game_3D_VFX',
      size: isVfx ? `2048×2048 (${state.vfxGrid} Alpha)` : `${state.g3dQuads},000 Quads · ${state.g3dPbrRes} PBR`,
      fileSize: isVfx ? '9.2 MB' : '64.8 MB',
      img: isVfx ? 'assets/mark.png' : 'assets/pose.png',
      formats: isVfx
        ? [{ key: 'png', label: 'Alpha 序列帧大图 (.png)', ext: 'png' }, { key: 'shader_zip', label: '序列帧 + 引擎 Shader (.zip)', ext: 'zip' }]
        : [{ key: 'glb', label: '在线模型 (.glb)', ext: 'glb' }, { key: 'unity_fbx_zip', label: 'Unity FBX + 4K PBR (.zip)', ext: 'zip' }, { key: 'ue5_fbx_zip', label: 'UE5 FBX + PBR (.zip)', ext: 'zip' }],
      lineage: { studio: '游戏 3D 与特效', model: isVfx ? `VFX Packer + ${state.vfxEngine}` : `Tripo3D + Blender ${state.g3dQuads}k QuadriFlow`, prompt: isVfx ? `${state.vfxPreset} ${state.vfxGrid} Premultiplied Alpha` : `T-Pose 三视图 → ${state.g3dQuads}k 四边面 + ${state.g3dRigStandard}`, inputs: isVfx ? [] : [{ id: state.g3dRefAsset.id, role: 'T-Pose 三视图', img: state.g3dRefAsset.img }] },
    });
  });

  const dlTop = $('g3dTopDownloadBtn');
  if (dlTop) dlTop.addEventListener('click', () => {
    const isVfx = state.gameSubMode === 'vfx';
    downloadArtifactLocal({
      id: 'g3d_top_dl', title: isVfx ? `VFX_${state.vfxPreset}_${state.vfxGrid}` : `Model3D_${state.g3dQuads}k_FBX_PBR`, ver: 'v1', spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Game_3D_VFX',
      sha: 'engine_pack', formats: [{ key: isVfx ? 'shader_zip' : 'unity_fbx_zip', label: isVfx ? 'VFX + Shader 引擎包 (.zip)' : 'Unity/UE5 FBX + 4K PBR (.zip)', ext: 'zip' }],
      lineage: { subMode: state.gameSubMode },
    }, isVfx ? 'shader_zip' : 'unity_fbx_zip');
  });
};
