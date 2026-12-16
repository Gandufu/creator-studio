window.CS = window.CS || {};

window.CS.state = {
  mode: 'main', // 'main' | 'settings'
  route: 'projects', // 'projects' | 'space' | 'inspiration' | 'studio-image' | 'studio-video' | 'studio-doc' | 'studio-game3d' | 'mcp-hub' | 'design-system' | 'set-*'

  // Dual-Mode Context Bus: 'sandbox' (⚡ 01_Quick_Drafts) OR project id ('valkyrie' | 'rain' | 'ridge')
  activeSpace: 'valkyrie',

  // Projects Module
  projViewTab: 'kanban', // 'kanban' | 'spec' | 'channels'
  projFilterId: 'valkyrie', // 'all' or projectId

  // Asset Space Module (In-Page 238px Vertical Taxonomy Tree + Multi-Facet Filter + Collections + Recipe Dock)
  spaceTreeOpen: true,
  spaceTreeQuery: '',
  spaceTreeExpandedMods: { image: true, video: true, doc: false, game3d: false },
  spaceFacetExpandedGroups: {},
  spaceScope: 'all', // 'all' | 'sandbox' | 'global' | 'current'
  spaceModality: '全部', // '全部' | 'image' | 'video' | 'doc' | 'game3d'
  spaceVerticalLib: 'all', // dynamic per modality
  spaceShowKind: 'all', // 'all' | 'packs' | 'items'
  spaceSelectedFacets: new Set(),
  spaceRightsFilter: [],
  spaceQuery: '',
  spaceView: 'grid', // 'grid' | 'list'
  spacePage: 1,
  spacePageSize: 12,
  selectedAssets: new Set(),
  recipeDock: { image: {}, video: {}, doc: {}, game3d: {} },

  // Inspiration & Public Gallery (preserved Frame Set capability)
  inspSub: '案例库',
  inspStatus: '全部',
  inspQuery: '',
  inspPage: 1,
  inspPageSize: 10,
  promptPage: 1,
  promptPageSize: 10,
  promptLang: 'zh',
  galleryPublicMode: false,
  publicTab: 'cases',
  publicShowAllTags: false,
  publicLoggedIn: false,
  importTab: 'manifest',
  xBatchProgress: 65,
  xBatchPaused: false,

  // Studio 1: Image Studio (Frame Set 4 Slots: Base + Portrait + Costume + Pose/Angle + Deterministic Composer)
  imgMode: 'compose', // 'compose' | 'multiview' | 'matting'
  imgSlots: {
    base: { id: 'sp_valk_img1', title: '雨夜霓虹街景主图', img: 'assets/rain.png', locked: true, enabled: true },
    portrait: { id: 'sp_global_p1', title: '御用女模肖像', img: 'assets/dawn.png', locked: true, enabled: true },
    costume: { id: 'sp_valk_c1', title: '碳纤维战甲外套', img: 'assets/fabric.png', locked: true, enabled: true },
    mannequin: { id: 'sp_global_m1', title: 'T-Pose 标准白模', img: 'assets/pose.png', locked: true, enabled: true, viewAngle: '斜侧面', channel: '素体白模' },
  },
  imgKeepMask: true,
  imgStyle: '写实电影', // '写实电影' | '棚拍时尚' | '赛博暗调' | '二次元厚涂'
  imgExpr: '自然重绘', // '自然重绘' | '保留主图神态'
  imgPromptManualNote: '',
  imgPrompt: '参考图 1（姿势白模·斜侧面）确定人物动作、身体重心与机位构图，白模仅提供空间关系，最终画面不保留白模外观。参考图 2（主图）提供雨夜霓虹环境、湿润街道反光与整体光影氛围。参考图 3（人像）提供人物五官、脸型与发型身份特征。参考图 4（服装）提供碳纤维战甲外套款式、材质与领口压胶细节（开启领口保留蒙版）。最终呈现写实电影质感，自然重绘神态并保持人物比例与环境光影协调。',
  imgSavedRecipes: [
    { id: 'rec_1', name: '女武神雨夜定妆配方 v2', style: '写实电影', expr: '自然重绘', slotsSummary: '4 槽全开 · 斜侧面/白模', updated: '10 分钟前' },
    { id: 'rec_2', name: '仅换装保留主图构图', style: '棚拍时尚', expr: '保留主图神态', slotsSummary: '主图 + 服装 · 锁原人像', updated: '昨天' },
  ],
  imgRatio: '16:9',
  imgRes: '2K',
  imgEngine: 'Gemini Image 多图参考 API',
  imgStageView: 'compare', // 'single' | 'compare' | 'alpha'
  imgComparePos: 54,
  imgMaskOverlay: false,
  imgCandidate: 0,
  imgCandidates: [
    { label: '候选 A · 赛博雨夜 v3', img: 'assets/rain.png', before: 'assets/pose.png' },
    { label: '候选 B · 晨曦棚拍', img: 'assets/dawn.png', before: 'assets/pose.png' },
    { label: '候选 C · 压胶微距', img: 'assets/fabric.png', before: 'assets/pose.png' },
  ],
  activeProposalBanner: null,

  // Studio 2: Video Generation & NLE Studio (Google Flow + Veo 3.1 / Omni + CapCut Web + Descript)
  videoSubMode: 'gen', // 'gen' (AI 视频生成 Flow) | 'nle' (多轨剪辑 NLE)
  videoGenMode: 'flf', // 'flf' (首尾帧) | 'ingredients' (多参考主体锁) | 't2v' (文生视频) | 'extend' (镜头延展与视频编辑)
  videoLeftTab: 'transcript', // 'transcript' | 'subtitles' (in NLE sub-mode)
  videoRightTab: 'space', // 'space' | 'props'
  videoFirstFrame: { id: 'sp_valk_img1', title: '赛博女武神定妆照 v3', img: 'assets/rain.png' },
  videoLastFrame: { id: 'sp_rain_img1', title: '压胶面料微距', img: 'assets/fabric.png' },
  videoIngredients: {
    character: { id: 'sp_global_p1', title: '御用女模肖像', img: 'assets/dawn.png' },
    costume: { id: 'sp_valk_c1', title: '碳纤维战甲外套', img: 'assets/fabric.png' },
    scene: { id: 'sp_valk_img1', title: '雨夜霓虹街景', img: 'assets/rain.png' },
  },
  videoModel: 'Veo 3.1 (原生音频)',
  videoCamera: 'dolly_in', // 'dolly_in' | 'tracking' | 'orbit' | 'pull_out' | 'handheld' | 'static'
  videoDuration: '8s', // '5s' | '8s' | '10s'
  videoRes: '1080p', // '720p' | '1080p' | '4K'
  videoFps: '24fps',
  videoNativeAudio: true,
  videoFlowPrompt: '35mm 电影低机位缓慢推近赛博女武神，湿润雨夜霓虹冷青反光掠过压胶战甲，雨丝慢动作划过前景，伴随雨滴落伞与远处低频电子脉冲声',
  videoGenPlaying: true,
  videoActiveShotIdx: 0,
  videoShots: [
    { id: 'shot_1', title: 'Shot 01 · 女武神雨夜推镜定场', mode: '首尾帧过渡', model: 'Veo 3.1', dur: '8s', aspect: '16:9', camera: '缓慢推镜 Dolly In', audio: '原生雨夜环境音 + 脉冲', img: 'assets/rain.png', prompt: '35mm 电影低机位缓慢推近赛博女武神，冷青逆光与雨滴慢动作。', inTimeline: true },
    { id: 'shot_2', title: 'Shot 02 · 战甲压胶水珠微距环绕', mode: '主体参考锁', model: 'Gemini Omni 1.2', dur: '5s', aspect: '16:9', camera: '360° 环绕 Orbit', audio: '水珠敲击微距音', img: 'assets/fabric.png', prompt: '微距镜头环绕防风硬壳拉链与压胶水珠，高光锐利通透。', inTimeline: true },
    { id: 'shot_3', title: 'Shot 03 · 晨雾高台远景跟拍转场', mode: '文生视频', model: 'Kling 2.0', dur: '8s', aspect: '16:9', camera: '低机位跟拍 Tracking', audio: '风声 + 电影低音铺底', img: 'assets/dawn.png', prompt: '主角站在雨后破晓高台俯瞰霓虹城市，披风随风猎猎作响。', inTimeline: true },
    { id: 'shot_4', title: 'Shot 04 · 尾帧延展冲刺斩击 (+5s)', mode: '镜头延展', model: 'Veo 3.1 Extend', dur: '5s', aspect: '9:16', camera: '手持电影感 Handheld', audio: '电弧刀光破空声', img: 'assets/light.png', prompt: '承接上一镜末帧，女武神拔剑向前冲刺劈出青蓝弧光。', inTimeline: false },
  ],
  videoBeatSnap: true,
  videoSafeZone: true,
  videoAspect: '9:16',
  videoSubStyle: 'viral',
  videoFillerRemoved: false,
  videoZoom: 100,
  videoSpeed: 1.0,
  videoAudioDb: -6,
  videoCutIds: new Set(),
  studioVideoClip: 0,
  studioVideoPlaying: false,
  studioVideoPos: 34,
  videoClips: [
    { id: 0, name: '镜头 01 · 女武神雨夜定场', dur: '00:08', tc: '00:00', img: 'assets/rain.png', ok: true, w: 30, line: '欢迎来到新赛博纪元，女武神全套机能战甲首次实机亮相。', filler: '嗯…那个，欢迎来到新赛博纪元，女武神全套机能战甲首次实机亮相。' },
    { id: 1, name: '镜头 02 · 压胶战甲微距推镜', dur: '00:10', tc: '00:08', img: 'assets/fabric.png', ok: true, w: 36, line: '镜头贴近碳纤维压胶与水珠细节，每处纹理均由白模与平铺图精准锁定。', filler: '然后呢，镜头贴近碳纤维压胶与水珠细节，每处纹理均由白模与平铺图精准锁定。' },
    { id: 2, name: '镜头 03 · 刀光斩击冲刺收尾', dur: '00:12', tc: '00:18', img: 'assets/dawn.png', ok: true, w: 34, line: '点击预约领限定外观，完整 3D 模型与壁纸已开放下载。', filler: '点击预约领限定外观，完整 3D 模型与壁纸已开放下载。' },
  ],

  // Studio 3: Doc & Publish (DocAST v1 + 6 Format Preview)
  docFormatTab: 'wechat', // 'docx' | 'pptx' | 'xlsx' | 'html' | 'wechat' | 'xhs'
  docSelectedBlockId: 'b_kpi',
  docHtmlViewport: 'desktop', // 'desktop' | 'mobile'
  docSlidePage: 0,

  // Studio 4: Game 3D & VFX (+ preserved 2D Pixel & 3D Previs sub-modes)
  gameSubMode: '3d', // '3d' | 'vfx' | 'pixel' | 'previs'
  g3dViewportMode: 'pbr', // 'wire' | 'clay' | 'pbr' | 'rig' | 'vfx'
  g3dQuads: 18, // in thousands (5 - 50)
  g3dPbrRes: '4K',
  g3dAutoRig: true,
  g3dRigStandard: 'Unity Humanoid',
  g3dRefAsset: { id: 'sp_valk_img1', title: '女武神 T-Pose 三视图', img: 'assets/rain.png' },
  g3dRotY: 0.55,
  g3dRotX: 0.22,
  vfxPreset: 'slash', // 'slash' | 'blast' | 'aura'
  vfxGrid: '4x4', // '4x4' | '8x8'
  vfxAlpha: true,
  vfxPlaying: true,
  vfxView: 'anim', // 'anim' | 'sheet'
  vfxEngine: 'Unity URP HLSL',

  // Preserved PixelLab & Previs sub-mode states
  pixelViewpoint: 'topdown',
  pixelSize: 64,
  pixelDirsCount: 8,
  pixelOutline: 'black',
  pixelSelectedDir: 'S',
  pixelSkeletonOn: true,
  pixelBonePose: 'default',
  pixelBrushMode: false,
  spriteOnionSkin: true,
  spritePixelGrid: true,
  spriteHitbox: true,
  spriteFps: 12,
  spritePalette: 'cyber',
  spriteLayers: { weapon: true, cloak: true, body: true, shadow: true },
  studioSpriteDir: '右向',
  studioSpriteAct: '攻击',
  studioSpriteMissingFixed: false,
  studioSpritePlaying: false,
  studioSpriteFrame: 2,
  studioPrevisGrid: true,
  studioPrevisDepth: false,
  studioPrevisFov: 35,
  studioPrevisPass: 'clay',
  studioPrevisLight: 'rim',
  studioPrevisAngle: 135,
  previsLiveSplit: true,
  previsCompareMode: 'split',
  previsCurtainPos: 50,
  previsScene: 'dawn',
  previsStyle: 'cyber',
  previsLightIntensity: 100,
  previsPitch: -8,
  previsDepthWeight: 85,
  previsKreaStrength: 68,

  // MCP & Skills Hub
  mcpTab: 'config', // 'config' | 'tools' | 'selection' | 'proposals' | 'skills'
  mcpSelectedTool: 'space_search_assets',
  mcpLastOutput: null,
  mcpSelectedSkill: 'skill-asset-reuse-orchestrator',
  mcpActPage: 1,
  mcpActPageSize: 6,

  // Live Canvas Selection (synced to MCP Resource studio://canvas/selection)
  liveSelection: {
    studio: 'image',
    spaceId: 'valkyrie',
    nodeId: 'img:valkyrie:canvas-main',
    label: '赛博女武神 · 雨夜主视觉画板',
    type: 'composite_artboard',
    assetId: 'sp_valk_img1',
    params: { ratio: '16:9', resolution: '2K', lockedSlots: ['portrait', 'mannequin', 'costume', 'mask'], engine: 'ComfyUI ControlNet + VTON' },
    updatedAt: '刚刚',
  },

  // Settings states
  driveQuery: '',
  driveStatusFilter: 'all',
  drivePage: 1,
  drivePageSize: 6,
  legacyCompare: 'new',
  legacyScanned: false,
  settingsGenTab: 'security',
  settingsGenQuery: '',
  dsTab: 'foundations',
  studioChatOpen: false,
  inspectorItemId: null,
  inspectorTab: 'preview',
  detailPromptLang: 'zh',
};

window.CS.$ = (id) => document.getElementById(id);

window.CS.showToast = function showToast(msg, action) {
  const el = window.CS.$('toast');
  if (!el) return;
  if (action && action.label && action.onClick) {
    el.innerHTML = `<span>${msg}</span><button id="toastActBtn" style="margin-left:10px;padding:3px 9px;border-radius:6px;background:var(--accent);color:#fff;font-size:12px;font-weight:600;pointer-events:auto;">${action.label}</button>`;
    el.style.pointerEvents = 'auto';
    const btn = document.getElementById('toastActBtn');
    if (btn) btn.addEventListener('click', () => { el.classList.remove('show'); action.onClick(); });
  } else {
    el.textContent = msg;
    el.style.pointerEvents = 'none';
  }
  el.classList.add('show');
  clearTimeout(window.CS._toastTimer);
  window.CS._toastTimer = setTimeout(() => el.classList.remove('show'), action ? 4800 : 2800);
};

window.CS.getActiveSpaceMeta = function getActiveSpaceMeta() {
  const { DATA, state } = window.CS;
  if (state.activeSpace === 'sandbox') {
    return {
      id: 'sandbox',
      isSandbox: true,
      name: '自由草稿箱',
      shortLabel: '⚡ 自由草稿模式',
      drivePath: '/CreatorStudio_Workspace/01_Quick_Drafts',
      proj: null,
    };
  }
  const proj = DATA.projects.find((p) => p.id === state.activeSpace) || DATA.projects[0];
  return {
    id: proj.id,
    isSandbox: false,
    name: proj.name,
    shortLabel: `📁 ${proj.name}`,
    drivePath: proj.driveRoot || `/CreatorStudio_Workspace/Projects/${proj.name}`,
    proj,
  };
};

window.CS.selectCanvasNode = function selectCanvasNode(payload) {
  window.CS.state.liveSelection = {
    ...payload,
    spaceId: window.CS.state.activeSpace,
    updatedAt: new Date().toTimeString().slice(0, 8),
  };
  if (window.CS.renderTopbarContext) window.CS.renderTopbarContext();
};

// Core Cross-Scene Asset Bus: Save from ANY Studio -> Instantly lands in Asset Space + Google Drive Tree + Queue
window.CS.saveArtifactToSpace = function saveArtifactToSpace(input) {
  const { DATA, state, getActiveSpaceMeta, showToast, render, go } = window.CS;
  const sp = getActiveSpaceMeta();
  const subfolder = sp.isSandbox ? '01_Quick_Drafts' : (input.driveSubfolder || 'Images');
  const id = 'sp_new_' + Date.now();
  const item = {
    id,
    title: input.title,
    spaceId: sp.id,
    spaceName: sp.isSandbox ? '01_Quick_Drafts' : sp.name,
    category: input.category || 'image',
    catLabel: input.catLabel || '图像',
    modality: input.modality || 'image',
    facet: input.facet || '最新产出',
    rights: '自有',
    size: input.size || '2560 × 1440',
    fileSize: input.fileSize || '5.4 MB',
    ver: input.ver || 'v1',
    versionCount: input.versionCount || 1,
    driveSynced: true,
    driveSubfolder: subfolder,
    img: input.img || 'assets/rain.png',
    sha: (Date.now().toString(16) + 'a8f3c9d1e4b072651c209f88e1d4a7c3').slice(0, 40),
    updated: '刚刚',
    formats: input.formats || [{ key: 'png', label: '无损原图 (.png)', ext: 'png' }],
    lineage: input.lineage || { studio: input.studio || '创作台', model: input.model || 'Studio Pipeline', prompt: input.prompt || '', inputs: input.inputs || [] },
    usages: [sp.isSandbox ? '位于自由草稿箱（可随时转正移入项目）' : `${sp.name} · 最新回存`],
    metaExtra: input.metaExtra || null,
  };

  DATA.spaceItems.unshift(item);
  DATA.driveQueue.unshift({
    id: 'dq_' + Date.now(),
    assetId: id,
    filename: sp.isSandbox ? `01_Quick_Drafts/${item.title}.${item.formats[0].ext}` : `Projects/${sp.name}/${subfolder}/${item.title}.${item.formats[0].ext}`,
    folder: `${subfolder}/`,
    status: 'synced',
    attempts: 1,
    msg: '流式分片完成 · SHA-256 一致 · manifest 已更新',
    created: '刚刚',
  });
  DATA.mcpActivity.unshift({
    time: '刚刚',
    tool: '工作台写入总线',
    project: item.spaceName,
    op: `CAS + Drive 归档 · ${item.title} (${subfolder})`,
  });

  render();
  showToast(`已存入资料空间 & Google Drive (${sp.isSandbox ? '01_Quick_Drafts' : `${sp.name}/${subfolder}`})`, {
    label: '去资料空间查看 →',
    onClick: () => {
      state.spaceScope = sp.isSandbox ? 'sandbox' : 'all';
      state.spaceModality = '全部';
      state.spacePage = 1;
      go({ mode: 'main', route: 'space' });
      setTimeout(() => window.CS.openMultimodalInspector && window.CS.openMultimodalInspector(id), 80);
    },
  });
  return item;
};

// Real Browser Local Download Helper (generates actual downloadable files for every modality!)
window.CS.downloadArtifactLocal = function downloadArtifactLocal(item, formatKey) {
  const { DATA, showToast } = window.CS;
  const fmt = (item.formats || []).find((f) => f.key === formatKey) || (item.formats && item.formats[0]) || { key: 'png', label: '原件', ext: 'json' };
  const safeName = item.title.replace(/[\\/:*?"<>|\s]+/g, '_');
  const filename = `${safeName}_${item.ver}.${fmt.ext}`;

  let content = '';
  let mime = 'application/octet-stream';
  if (fmt.key === 'wechat_html' || fmt.key === 'html') {
    mime = 'text/html;charset=utf-8';
    content = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${item.title}</title><body style="max-width:720px;margin:40px auto;font-family:-apple-system,sans-serif;line-height:1.8;color:#191d28;"><h1>${DATA.docAst.title}</h1><p style="color:#646c7c;">${DATA.docAst.subtitle}</p><hr/><p>${DATA.docAst.blocks[0].text}</p><p style="padding:14px;background:#ebf0ff;border-left:4px solid #2857eb;border-radius:6px;">Exported from Creator Studio v5.0 · SHA-256: ${item.sha}</p></body></html>`;
  } else if (fmt.key === 'xlsx') {
    mime = 'text/csv;charset=utf-8';
    const tbl = DATA.docAst.blocks.find((b) => b.type === 'table');
    content = '\uFEFF' + (tbl ? [tbl.columns.join(','), ...tbl.rows.map((r) => r.join(','))].join('\n') : 'Item,Value\nBudget,23000');
  } else {
    mime = 'application/json;charset=utf-8';
    content = JSON.stringify({
      exportedBy: 'Creator Studio v5.0 Local Stream Exporter',
      filename,
      format: fmt.label,
      assetId: item.id,
      title: item.title,
      space: item.spaceName,
      drivePath: `/CreatorStudio_Workspace/${item.spaceId === 'global' ? '00_Global_Assets' : item.spaceId === 'sandbox' ? '01_Quick_Drafts' : `Projects/${item.spaceName}/${item.driveSubfolder}`}/${filename}`,
      sha256: item.sha,
      lineage: item.lineage,
    }, null, 2);
  }

  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (_) {}
  showToast(`已触发本地下载：${filename}（${fmt.label}）`);
};

// Deterministic Multi-Reference Ordering & Prompt Composer (Zero Token Cost, inspired by Frame Set characterPrompt.ts)
window.CS.composeImageRecipePrompt = function composeImageRecipePrompt(preserveManual = true) {
  const { state } = window.CS;
  const s = state.imgSlots;
  const hasBase = s.base?.enabled;
  const hasPortrait = s.portrait?.enabled;
  const hasCostume = s.costume?.enabled;
  const hasPose = s.mannequin?.enabled;

  const order = [];
  if (hasPose && state.imgExpr !== '保留主图神态') {
    order.push({ key: 'mannequin', tag: `姿势(${s.mannequin.viewAngle || '正面'}·${s.mannequin.channel || '白模'})`, item: s.mannequin });
    if (hasBase) order.push({ key: 'base', tag: '主图', item: s.base });
    if (hasPortrait) order.push({ key: 'portrait', tag: '人像', item: s.portrait });
    if (hasCostume) order.push({ key: 'costume', tag: '服装', item: s.costume });
  } else {
    if (hasBase) order.push({ key: 'base', tag: '主图', item: s.base });
    if (hasPortrait) order.push({ key: 'portrait', tag: '人像', item: s.portrait });
    if (hasCostume) order.push({ key: 'costume', tag: '服装', item: s.costume });
    if (hasPose) order.push({ key: 'mannequin', tag: `姿势(${s.mannequin.viewAngle || '正面'}·${s.mannequin.channel || '白模'})`, item: s.mannequin });
  }

  const lines = [];
  order.forEach((entry, idx) => {
    const n = idx + 1;
    if (entry.key === 'mannequin') {
      lines.push(`参考图 ${n}（${entry.tag}）确定人物动作、身体重心、头部朝向与机位构图，白模/深度图仅提供空间结构，成图不保留素体外观。`);
    } else if (entry.key === 'base') {
      const keepAll = !hasPortrait && !hasPose && hasCostume;
      lines.push(keepAll
        ? `参考图 ${n}（主图·${entry.item.title}）严格保留原画面人物五官、发型、动作、构图与环境光影，仅替换服装。`
        : `参考图 ${n}（主图·${entry.item.title}）提供原始场景环境、空间构图与主光影氛围。`);
    } else if (entry.key === 'portrait') {
      lines.push(`参考图 ${n}（人像·${entry.item.title}）提供人物五官、脸型、发型与身份特征。`);
    } else if (entry.key === 'costume') {
      lines.push(`参考图 ${n}（服装·${entry.item.title}）提供服装款式、材质、配色与配饰${state.imgKeepMask ? '（启用局部保留蒙版防领口/徽标变形）' : ''}。`);
    }
  });
  lines.push(`画面风格：${state.imgStyle}，表情策略：${state.imgExpr}，保持人物比例与环境光影自然融合。`);
  if (preserveManual && state.imgPromptManualNote) lines.push(state.imgPromptManualNote);
  state.imgPrompt = lines.join('');
  return order;
};

// Context-Aware Smart Recipe Dock Helpers (Works across all 4 modalities!)
window.CS.addToRecipeDock = function addToRecipeDock(item, explicitSlot) {
  const { state, showToast, render } = window.CS;
  const mod = item.modalityGroup || (item.modality === 'video' ? 'video' : item.modality === 'doc' ? 'doc' : item.modality === 'model3d' || item.modality === 'vfx' ? 'game3d' : 'image');
  let slotKey = explicitSlot;
  if (!slotKey) {
    if (mod === 'image') slotKey = item.verticalLibrary === 'portrait' ? 'portrait' : item.verticalLibrary === 'costume' ? 'costume' : item.verticalLibrary === 'pose' ? 'mannequin' : 'base';
    else if (mod === 'video') slotKey = item.verticalLibrary === 'camera_motion' ? 'camera' : item.verticalLibrary === 'bgm_sfx' ? 'bgm' : 'firstFrame';
    else if (mod === 'doc') slotKey = item.verticalLibrary === 'excel_model' ? 'table' : 'master';
    else slotKey = item.modality === 'vfx' ? 'vfx' : 'mesh';
  }
  state.recipeDock[mod] = state.recipeDock[mod] || {};
  state.recipeDock[mod][slotKey] = { id: item.id, title: item.title, img: item.img };
  showToast(`已加入选料配方篮 · ${item.title}`);
  render();
};

window.CS.sendRecipeDockToStudio = function sendRecipeDockToStudio(mod) {
  const { DATA, state, go, showToast, composeImageRecipePrompt } = window.CS;
  const slots = state.recipeDock[mod] || {};
  const entries = Object.entries(slots);
  if (!entries.length) return;
  if (mod === 'image') {
    entries.forEach(([k, v]) => {
      if (state.imgSlots[k]) state.imgSlots[k] = { ...state.imgSlots[k], id: v.id, title: v.title, img: v.img, locked: true, enabled: true };
    });
    if (typeof composeImageRecipePrompt === 'function') composeImageRecipePrompt(true);
    state.recipeDock.image = {};
    go({ mode: 'main', route: 'studio-image' });
    showToast(`已带入 ${entries.length} 个选料槽位至图像合成并重排参考图序`);
  } else if (mod === 'video') {
    if (slots.firstFrame) state.videoFirstFrame = slots.firstFrame;
    if (slots.lastFrame) state.videoLastFrame = slots.lastFrame;
    state.videoSubMode = 'gen';
    state.recipeDock.video = {};
    go({ mode: 'main', route: 'studio-video' });
    showToast(`已带入 ${entries.length} 项视频素材至视频生成台`);
  } else if (mod === 'doc') {
    if (slots.cover) {
      const imgBlk = DATA.docAst.blocks.find((b) => b.type === 'image');
      if (imgBlk) { imgBlk.img = slots.cover.img; imgBlk.caption = slots.cover.title; }
    }
    state.recipeDock.doc = {};
    go({ mode: 'main', route: 'studio-doc' });
    showToast(`已载入 ${entries.length} 项母版与素材至文档排版台`);
  } else {
    if (slots.ref || slots.mesh) state.g3dRefAsset = slots.ref || slots.mesh;
    state.gameSubMode = slots.vfx && !slots.mesh ? 'vfx' : '3d';
    state.recipeDock.game3d = {};
    go({ mode: 'main', route: 'studio-game3d' });
    showToast(`已载入 ${entries.length} 项游戏资产至 3D & VFX 工作台`);
  }
};

// Cross-Scene Push Router: Send ANY Asset Space item straight into any of the 4 Studios!
window.CS.pushArtifactToStudio = function pushArtifactToStudio(item, targetStudio, slotHint) {
  const { state, go, showToast } = window.CS;
  if (targetStudio === 'image') {
    const slot = slotHint || (item.category === 'portrait' ? 'portrait' : item.category === 'mannequin' ? 'mannequin' : item.category === 'costume' ? 'costume' : 'base');
    const prev = state.imgSlots[slot] || {};
    state.imgSlots[slot] = { ...prev, id: item.id, title: item.title, img: item.img, locked: true, enabled: true };
    if (typeof window.CS.composeImageRecipePrompt === 'function') window.CS.composeImageRecipePrompt(true);
    go({ mode: 'main', route: 'studio-image' });
    const lbl = slot === 'base' ? '主图槽' : slot === 'portrait' ? '人像槽' : slot === 'mannequin' ? '姿势/白模槽' : '服装槽';
    showToast(`已将「${item.title}」推入图像合成 · ${lbl}（参考图顺序已重排）`);
  } else if (targetStudio === 'video') {
    if (slotHint === 'last') state.videoLastFrame = { id: item.id, title: item.title, img: item.img };
    else state.videoFirstFrame = { id: item.id, title: item.title, img: item.img };
    state.videoSubMode = 'gen';
    state.videoGenMode = 'flf';
    go({ mode: 'main', route: 'studio-video' });
    showToast(`已将「${item.title}」送入视频生成 · ${slotHint === 'last' ? '尾帧槽' : '首帧槽'}`);
  } else if (targetStudio === 'doc') {
    const imgBlock = window.CS.DATA.docAst.blocks.find((b) => b.type === 'image');
    if (imgBlock) {
      imgBlock.assetId = item.id;
      imgBlock.img = item.img;
      imgBlock.caption = `图 · ${item.title} (${item.ver} · 来自资料空间)`;
    }
    go({ mode: 'main', route: 'studio-doc' });
    showToast(`已将「${item.title}」嵌入文档与排版块编辑器`);
  } else if (targetStudio === 'game3d') {
    state.g3dRefAsset = { id: item.id, title: item.title, img: item.img };
    state.gameSubMode = item.modality === 'vfx' ? 'vfx' : '3d';
    go({ mode: 'main', route: 'studio-game3d' });
    showToast(`已将「${item.title}」载入游戏 3D 与特效工作台`);
  }
};

window.CS.closeAllPopovers = function closeAllPopovers() {
  document.querySelectorAll('.popover.open').forEach((p) => p.classList.remove('open'));
};

window.CS.togglePopover = function togglePopover(id) {
  const el = window.CS.$(id);
  if (!el) return;
  const wasOpen = el.classList.contains('open');
  window.CS.closeAllPopovers();
  if (!wasOpen) el.classList.add('open');
};

window.CS.go = function go(patch) {
  Object.assign(window.CS.state, patch);
  window.CS.closeAllPopovers();
  const app = window.CS.$('app');
  if (app) app.classList.remove('mobile-open');
  if (typeof window.CS.render === 'function') window.CS.render();
};
