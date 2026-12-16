window.CS = window.CS || {};

window.CS.renderFloatBar = function renderFloatBar() {
  const { $, state } = window.CS;
  const bar = $('floatBar');
  if (!bar) return;
  const n = state.selectedAssets.size;
  $('floatCount').textContent = `已选 ${n} 项`;
  bar.classList.toggle('open', state.route === 'space' && n > 0);
};

window.CS.render = function render() {
  const { $, state, views, renderSidebar, renderTopbarContext, renderFloatBar } = window.CS;
  if (window.CS._vidTimer && state.route !== 'studio-video') {
    clearInterval(window.CS._vidTimer);
    window.CS._vidTimer = null;
    state.studioVideoPlaying = false;
  }
  // Auto-sync live MCP canvas selection when switching between the 4 studios
  const studioNodeDefaults = {
    'studio-image': { studio: 'image', nodeId: `img:${state.activeSpace}:canvas-main`, label: '图像合成主画板', type: 'composite_artboard' },
    'studio-video': { studio: 'video', nodeId: `vid:${state.activeSpace}:clip-${state.studioVideoClip}`, label: '视频时间轴主片段', type: 'timeline_clip' },
    'studio-doc': { studio: 'doc', nodeId: `doc:${state.activeSpace}:block-${state.docSelectedBlockId || 'kpi'}`, label: 'DocAST 文档块', type: 'doc_ast_block' },
    'studio-game3d': { studio: 'game3d', nodeId: `g3d:${state.activeSpace}:${state.gameSubMode === 'vfx' ? 'vfx-' + state.vfxPreset : 'mesh-valkyrie'}`, label: state.gameSubMode === 'vfx' ? 'Alpha VFX 特效' : '3D 角色网格', type: state.gameSubMode === 'vfx' ? 'vfx_sheet' : 'mesh_3d' },
  };
  const defNode = studioNodeDefaults[state.route];
  if (defNode && state.liveSelection.studio !== defNode.studio) {
    state.liveSelection = { ...state.liveSelection, ...defNode, spaceId: state.activeSpace, updatedAt: new Date().toTimeString().slice(0, 8) };
  }
  renderSidebar();
  renderTopbarContext();
  renderFloatBar();

  const stage = $('stage');
  switch (state.route) {
    case 'projects':
    case 'home':
      stage.innerHTML = views.renderProjectsBoard();
      views.bindProjectsBoard(stage);
      break;
    case 'space':
    case 'assets':
      stage.innerHTML = views.renderAssetSpace();
      views.bindAssetSpace(stage);
      break;
    case 'inspiration':
      stage.innerHTML = views.renderInspiration();
      views.bindInspiration(stage);
      break;
    case 'studio-image':
    case 'studio':
      stage.innerHTML = views.renderImageStudio();
      views.bindImageStudio(stage);
      break;
    case 'studio-video':
      stage.innerHTML = views.renderVideoStudio();
      views.bindVideoStudio(stage);
      break;
    case 'studio-doc':
      stage.innerHTML = views.renderDocStudio();
      views.bindDocStudio(stage);
      break;
    case 'studio-game3d':
      stage.innerHTML = views.renderGame3dStudio();
      views.bindGame3dStudio(stage);
      break;
    case 'mcp-hub':
    case 'set-mcp':
      stage.innerHTML = views.renderMcpHub();
      views.bindMcpHub(stage);
      break;
    case 'design-system':
      stage.innerHTML = views.renderDesignSystem();
      views.bindDesignSystem(stage);
      break;
    case 'set-drive':
      stage.innerHTML = views.renderSetDrive();
      views.bindSetDrive(stage);
      break;
    case 'set-legacy':
      stage.innerHTML = views.renderSetLegacy();
      views.bindSetOther(stage);
      break;
    case 'set-connections':
      stage.innerHTML = views.renderSetConnections();
      views.bindSetOther(stage);
      break;
    case 'set-general':
      stage.innerHTML = views.renderSetGeneral();
      views.bindSetOther(stage);
      break;
    case 'set-account':
      stage.innerHTML = views.renderSetSimple('账号与成员', '工作室成员账号与公开灵感馆读者账号分离维护。', [
        ['创作者 (Owner)', '全部项目读写、模型与引擎连接、MCP 预算与 Google 云盘管理权限', '<span class="badge ok">当前登录</span>'],
        ['访客成员 (Viewer)', '仅只读查看项目与产物，无写入与设置权限', '<span class="badge">Viewer</span>'],
        ['灵感馆读者体系', '独立于工作室密码；Google 登录由云盘设置统一开关', '<button class="btn btn-secondary btn-sm" onclick="CS.go({mode:\'settings\',route:\'set-drive\'})">去配置</button>'],
      ]);
      break;
    case 'set-feedback':
      stage.innerHTML = views.renderSetSimple('灵感馆配置与反馈', '查看访客反馈并一键转为项目管理看板任务。', [
        ['“希望开放 3D 白模 T-Pose 三视图打包下载”', '来自公开灵感馆 · 2 天前', '<button class="btn btn-secondary btn-sm" onclick="CS.showToast(\'已标记处理并转入看板\')">标记已读</button>'],
      ]);
      break;
    case 'set-dict':
      stage.innerHTML = views.renderSetSimple('字典管理', '统一维护参考分面标签、版权枚举与 3D 骨骼规范。', [
        ['参考分面库', '人像 · 白模姿态 · 服装 · 图像', '<button class="btn btn-secondary btn-sm" onclick="CS.showToast(\'打开词条编辑\')">编辑</button>'],
        ['引擎与多端交付目标', 'Unity · UE5 · Godot · 微信公众号 · 小红书 3:4', '<button class="btn btn-secondary btn-sm" onclick="CS.showToast(\'打开词条编辑\')">编辑</button>'],
      ]);
      break;
    case 'set-data':
      stage.innerHTML = views.renderSetSimple('数据核验与冷热缓存', '核查本机流式 CAS 原件 SHA-256 完整性与云端镜像冷热淘汰策略。', [
        ['本机 CAS 与 PostgreSQL 一致性', '上次核验：今天 09:00 · 0 缺失，0 损坏', '<button class="btn btn-primary btn-sm" onclick="CS.showToast(\'核验通过：所有原件 SHA-256 完整一致\')">立即核验</button>'],
        ['冷资产本地缓存释放', '仅针对已通过 Google Drive SHA-256 校验的大文件释放本地副本', '<button class="btn btn-secondary btn-sm" onclick="CS.showToast(\'当前本地热缓存占用 1.4 GB，状态健康\')">检查缓存</button>'],
      ]);
      break;
    default:
      stage.innerHTML = views.renderProjectsBoard();
      views.bindProjectsBoard(stage);
  }

  // Common delegated navigation hooks
  stage.querySelectorAll('[data-go-route]').forEach((el) =>
    el.addEventListener('click', () => window.CS.go({ mode: 'main', route: el.dataset.goRoute }))
  );
  stage.querySelectorAll('[data-go-studio]').forEach((el) =>
    el.addEventListener('click', () => window.CS.go({ mode: 'main', route: 'studio-image' }))
  );
  stage.querySelectorAll('[data-open-asset]').forEach((el) =>
    el.addEventListener('click', () => window.CS.openMultimodalInspector(el.dataset.openAsset))
  );
  stage.querySelectorAll('[data-act="import"]').forEach((b) =>
    b.addEventListener('click', () => { window.CS.closeAllPopovers(); window.CS.openImportDrawer(); })
  );
  stage.querySelectorAll('[data-act="collect"]').forEach((b) =>
    b.addEventListener('click', () => { window.CS.closeAllPopovers(); window.CS.openCollectDrawer(); })
  );
};

document.addEventListener('DOMContentLoaded', () => {
  const { $, DATA, state, go, render, showToast, closeAllPopovers, togglePopover, closeDialog, openCmdPalette, renderCmdList, openArchDialog, openDriveTreeDialog, openAssetSpaceDrawer, openDriveDeliverDialog, downloadArtifactLocal, views } = window.CS;

  $('toggleSidebar').addEventListener('click', () => {
    if (window.innerWidth <= 900) $('app').classList.toggle('mobile-open');
    else $('app').classList.toggle('collapsed');
  });

  $('toggleTheme').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.documentElement.dataset.theme = dark ? '' : 'dark';
    showToast(dark ? '已切换至纯净浅色主题 (Light)' : '已切换至深色专业主题 (Dark)');
  });

  $('ctxSwitcherBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePopover('ctxSwitcherPop'); });
  $('driveTreeBtn').addEventListener('click', () => { closeAllPopovers(); openDriveTreeDialog(); });
  $('mcpStatusBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePopover('mcpStatusPop'); });
  $('openSpaceDrawerBtn').addEventListener('click', () => { closeAllPopovers(); openAssetSpaceDrawer(); });
  $('taskBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePopover('taskPopover'); });
  $('specMenuBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePopover('specPopover'); });

  $('toggleSpecs').addEventListener('click', () => { document.body.classList.toggle('show-specs'); closeAllPopovers(); render(); });
  $('openArchBtn').addEventListener('click', () => { closeAllPopovers(); openArchDialog(); });
  $('openDsBtn').addEventListener('click', () => {
    closeAllPopovers();
    go({ mode: 'main', route: state.route === 'design-system' ? 'projects' : 'design-system' });
  });

  $('openCmd').addEventListener('click', openCmdPalette);
  $('cmdInput').addEventListener('input', (e) => renderCmdList(e.target.value));
  $('cmdBackdrop').addEventListener('click', (e) => { if (e.target === $('cmdBackdrop')) $('cmdBackdrop').classList.remove('open'); });
  $('drawerBackdrop').addEventListener('click', (e) => { if (e.target === $('drawerBackdrop')) $('drawerBackdrop').classList.remove('open'); });
  $('closeDrawer').addEventListener('click', () => $('drawerBackdrop').classList.remove('open'));
  $('inspectorBackdrop').addEventListener('click', (e) => { if (e.target === $('inspectorBackdrop')) $('inspectorBackdrop').classList.remove('open'); });
  $('closeInspector').addEventListener('click', () => $('inspectorBackdrop').classList.remove('open'));
  $('dialogBackdrop').addEventListener('click', (e) => { if (e.target === $('dialogBackdrop')) closeDialog(); });
  $('closeDialog').addEventListener('click', closeDialog);

  // Floating Bulk Bar Actions
  $('floatBar').querySelectorAll('[data-bulk]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.bulk;
      const ids = [...state.selectedAssets];
      if (act === 'all') {
        views.getCurrentPageAssets().items.forEach((a) => state.selectedAssets.add(a.id));
      } else if (act === 'clear') {
        state.selectedAssets.clear();
      } else if (act === 'zip') {
        const picked = DATA.spaceItems.filter((x) => ids.includes(x.id));
        downloadArtifactLocal({
          id: 'bulk_zip_' + Date.now(), title: `跨模态精选打包_${picked.length}项`, ver: 'zip', spaceId: 'bulk', spaceName: 'BulkExport', driveSubfolder: 'ZIP',
          sha: 'bulk_stream_zip', formats: [{ key: 'zip', label: `批量流式打包 ${picked.length} 项 (.zip)`, ext: 'zip' }],
          lineage: { items: picked.map((p) => ({ id: p.id, title: p.title, subfolder: p.driveSubfolder })) },
        }, 'zip');
        state.selectedAssets.clear();
      } else if (act === 'move') {
        const targetProj = DATA.projects[0];
        DATA.spaceItems.filter((x) => ids.includes(x.id)).forEach((it) => {
          it.spaceId = targetProj.id;
          it.spaceName = targetProj.name;
          if (it.driveSubfolder === '01_Quick_Drafts') it.driveSubfolder = it.modality === 'doc' ? 'Docs_Publish' : 'Images';
        });
        showToast(`已将 ${ids.length} 项资产归档移入「${targetProj.name}」并更新 Google Drive 目录`);
        state.selectedAssets.clear();
      } else if (act === 'drive') {
        openDriveDeliverDialog(ids);
        return;
      } else if (act === 'archive') {
        showToast(`已归档 ${ids.length} 项资产（已定稿血缘引用保留）`);
        state.selectedAssets.clear();
      }
      render();
    });
  });

  document.addEventListener('click', closeAllPopovers);
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdPalette(); }
    if (e.key === 'Escape') {
      $('cmdBackdrop').classList.remove('open');
      $('inspectorBackdrop').classList.remove('open');
      $('drawerBackdrop').classList.remove('open');
      closeDialog();
      closeAllPopovers();
    }
  });

  // Support optional URL query params for deep links & Chrome multi-viewport QA
  const params = new URLSearchParams(window.location.search);
  const qTheme = params.get('theme');
  if (qTheme === 'light') document.documentElement.dataset.theme = '';
  else if (qTheme === 'dark') document.documentElement.dataset.theme = 'dark';
  const qRoute = params.get('route');
  if (qRoute) {
    state.route = qRoute;
    state.mode = qRoute.startsWith('set-') ? 'settings' : 'main';
  }
  const qMod = params.get('mod');
  if (qMod && ['全部', 'image', 'video', 'doc', 'game3d'].includes(qMod)) {
    state.spaceModality = qMod;
    if (qMod !== '全部' && state.spaceTreeExpandedMods) state.spaceTreeExpandedMods[qMod] = true;
  }
  const qLib = params.get('lib');
  if (qLib) state.spaceVerticalLib = qLib;
  const qFacet = params.get('facet');
  if (qFacet && state.spaceSelectedFacets) {
    qFacet.split(',').filter(Boolean).forEach((f) => state.spaceSelectedFacets.add(f));
  }

  render();
});
