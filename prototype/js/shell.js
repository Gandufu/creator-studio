window.CS = window.CS || {};

window.CS.CMD_ROUTES = [
  { label: '01. 项目管理 · 跨模态看板与项目设定锁', old: '/projects', nav: { mode: 'main', route: 'projects' } },
  { label: '02. 资料空间 · 全局复用库 / 自由草稿箱 / Google Drive 资产', old: '/space · /assets', nav: { mode: 'main', route: 'space' } },
  { label: '03. 灵感与提示词 · 多图拆解与纯提示词库', old: '/inspiration · /prompts', nav: { mode: 'main', route: 'inspiration', galleryPublicMode: false } },
  { label: '04. 场景一：图像合成（Lovart 画布 + WeShop 四卡槽）', old: '/studio/image · /compose', nav: { mode: 'main', route: 'studio-image' } },
  { label: '05. 场景二：视频生成与剪辑（Veo/Omni/Flow 生成池 + 多轨 NLE）', old: '/studio/video', nav: { mode: 'main', route: 'studio-video' } },
  { label: '06. 场景三：文档与排版（Word / PPT / Excel / HTML / 公众号 / 小红书）', old: '/studio/doc', nav: { mode: 'main', route: 'studio-doc' } },
  { label: '07. 场景四：游戏 3D 与特效（重拓扑绑骨 / Alpha VFX / 2D 像素 / 预演）', old: '/studio/game3d', nav: { mode: 'main', route: 'studio-game3d' } },
  { label: '08. MCP & Skills 中心（10+ Tools 调试 / 画布选中态 / 4 套 SKILL.md）', old: '/mcp · /settings/mcp', nav: { mode: 'main', route: 'mcp-hub' } },
  { label: '公开灵感馆（独立只读前台视角）', old: '/gallery', nav: { mode: 'main', route: 'inspiration', galleryPublicMode: true } },
  { label: 'Google Drive 映射目录树（实时查看云盘物理结构）', old: 'Drive Tree', action: 'openDriveTree' },
  { label: 'UI 设计系统规范画板（DESIGN.md）', old: 'specs/DESIGN.md', nav: { mode: 'main', route: 'design-system' } },
  { label: '设置 → Google 云盘同步与 SHA-256 队列', old: '/admin/drive', nav: { mode: 'settings', route: 'set-drive' } },
  { label: '设置 → 模型与本机引擎连接（ComfyUI / Blender / FFmpeg）', old: '/settings/connections', nav: { mode: 'settings', route: 'set-connections' } },
  { label: '设置 → 原工作台资料只读迁移', old: '/admin/legacy', nav: { mode: 'settings', route: 'set-legacy' } },
];

window.CS.openDialog = function openDialog({ title, body, foot = '', wide = false }) {
  const { $ } = window.CS;
  $('dialogTitle').textContent = title;
  $('dialogBody').innerHTML = body;
  $('dialogFoot').innerHTML = foot;
  $('dialogFoot').style.display = foot ? 'flex' : 'none';
  $('dialogBox').classList.toggle('wide', wide);
  $('dialogBackdrop').classList.add('open');
};

window.CS.closeDialog = function closeDialog() { window.CS.$('dialogBackdrop').classList.remove('open'); };

window.CS.openDrawer = function openDrawer(title, html) {
  const { $ } = window.CS;
  $('drawerTitle').textContent = title;
  $('drawerBody').innerHTML = html;
  $('drawerBackdrop').classList.add('open');
};

/* ===== Topbar Dual-Mode Context Bus Renderer ===== */
window.CS.renderTopbarContext = function renderTopbarContext() {
  const { $, DATA, state, getActiveSpaceMeta, closeAllPopovers, render, showToast, go } = window.CS;
  const sp = getActiveSpaceMeta();

  // 1. Context Switcher Button
  const swBtn = $('ctxSwitcherBtn');
  if (swBtn) {
    swBtn.classList.toggle('sandbox', sp.isSandbox);
    swBtn.innerHTML = `
      <span>${sp.shortLabel}</span>
      <span class="ctx-switcher-path">${sp.isSandbox ? 'Drive/01_Quick_Drafts' : `Drive/Projects/${sp.name}`}</span>
      <span style="opacity:0.65;font-size:11px;">▾</span>`;
  }

  // 2. Context Switcher Popover
  const swPop = $('ctxSwitcherPop');
  if (swPop) {
    const draftCnt = DATA.spaceItems.filter((x) => x.spaceId === 'sandbox').length;
    swPop.innerHTML = `
      <div class="pop-section">模式 A · 自由创作模式（零项目管理负担）</div>
      <button class="pop-item" data-switch-space="sandbox" style="${sp.isSandbox ? 'background:var(--status-warn-bg);color:var(--status-warn);font-weight:650;' : ''}">
        <span>⚡ 自由草稿箱 (Quick_Drafts)</span>
        <span class="num muted" style="margin-left:auto;font-size:11px;">${draftCnt} 项</span>
      </button>
      <div class="pop-sep"></div>
      <div class="pop-section">模式 B · 项目驱动模式（自动挂载专属资产与 Drive 子目录）</div>
      ${DATA.projects.map((p) => {
        const cnt = DATA.spaceItems.filter((x) => x.spaceId === p.id).length;
        const active = !sp.isSandbox && sp.id === p.id;
        return `<button class="pop-item" data-switch-space="${p.id}" style="${active ? 'background:var(--accent-soft);color:var(--accent);font-weight:650;' : ''}">
          <span>📁 ${p.name}</span>
          <span class="num muted" style="margin-left:auto;font-size:11px;">${cnt} 项</span>
        </button>`;
      }).join('')}
      <div class="pop-sep"></div>
      <button class="pop-item" id="ctxNewProjBtn" style="color:var(--accent);font-weight:600;">+ 新建项目并初始化 Google Drive 目录…</button>`;

    swPop.querySelectorAll('[data-switch-space]').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeSpace = b.dataset.switchSpace;
        if (state.activeSpace !== 'sandbox') state.projFilterId = state.activeSpace;
        closeAllPopovers();
        const nextSp = getActiveSpaceMeta();
        showToast(nextSp.isSandbox ? '已切至 ⚡ 自由草稿模式 → 产物默认存 Drive/01_Quick_Drafts' : `已挂载项目上下文 📁 ${nextSp.name}`);
        render();
      });
    });
    const newBtn = $('ctxNewProjBtn');
    if (newBtn) newBtn.addEventListener('click', () => { closeAllPopovers(); window.CS.views.openNewProjectDialog && window.CS.views.openNewProjectDialog(); });
  }

  // 3. Google Drive Pill count
  const syncedCnt = DATA.spaceItems.filter((x) => x.driveSynced).length;
  const drvLbl = $('drivePillLabel');
  if (drvLbl) drvLbl.textContent = `Drive 已同步 (${syncedCnt})`;

  // 4. MCP Live Popover
  const mcpPop = $('mcpStatusPop');
  const mcpBtn = $('mcpStatusBtn');
  if (mcpBtn) mcpBtn.classList.toggle('active', state.route === 'mcp-hub');
  if (mcpPop) {
    const sel = state.liveSelection;
    mcpPop.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <b style="font-size:12.5px;">MCP v3 本机服务在线</b>
        <span class="badge ok"><span class="badge-dot"></span>2 Agents</span>
      </div>
      <div style="display:grid;gap:6px;margin-bottom:10px;font-size:12px;">
        <div style="padding:7px 9px;border-radius:7px;background:var(--bg-subtle);display:flex;justify-content:space-between;">
          <span>Antigravity 编排助手</span><span class="mono" style="color:var(--status-ok);font-size:11px;">Stdio · 活跃</span>
        </div>
        <div style="padding:7px 9px;border-radius:7px;background:var(--bg-subtle);display:flex;justify-content:space-between;">
          <span>Claude Code (Unity)</span><span class="mono" style="color:var(--status-ok);font-size:11px;">HTTP · 活跃</span>
        </div>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">当前实时选中态 (studio://canvas/selection)</div>
      <div class="mono" style="padding:8px;border-radius:7px;background:var(--bg-stage);border:1px solid var(--border-default);font-size:11px;color:var(--accent);margin-bottom:10px;word-break:break-all;">
        ${sel.nodeId}<br><span style="color:var(--text-secondary);">${sel.label}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <button class="btn btn-secondary btn-sm" id="popOpenSkillsBtn">4 套 SKILL.md</button>
        <button class="btn btn-primary btn-sm" id="popOpenMcpHubBtn">打开 MCP 中心 →</button>
      </div>`;
    const b1 = $('popOpenMcpHubBtn');
    const b2 = $('popOpenSkillsBtn');
    if (b1) b1.addEventListener('click', () => go({ mode: 'main', route: 'mcp-hub', mcpTab: 'selection' }));
    if (b2) b2.addEventListener('click', () => go({ mode: 'main', route: 'mcp-hub', mcpTab: 'skills' }));
  }

  // 5. Task Queue Popover
  const taskPop = $('taskPopover');
  if (taskPop) {
    const uploading = DATA.driveQueue.filter((q) => q.status === 'uploading').length;
    taskPop.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <b style="font-size:12.5px;">异步任务与云盘同步队列</b>
        <span class="badge ok"><span class="badge-dot"></span>${uploading + 1} 活跃</span>
      </div>
      <div style="display:grid;gap:8px;font-size:12px;">
        <div style="padding:8px;border-radius:7px;background:var(--bg-subtle);">
          <div style="display:flex;justify-content:space-between;"><span>Blender QuadriFlow 重拓扑</span><span class="num" style="color:var(--accent)">82%</span></div>
          <div style="height:3px;background:var(--border-default);border-radius:9px;margin-top:6px;overflow:hidden;"><div style="width:82%;height:100%;background:var(--accent)"></div></div>
        </div>
        <div style="padding:8px;border-radius:7px;background:var(--bg-subtle);">
          <div style="display:flex;justify-content:space-between;"><span>Google Drive 8MiB 分片同步</span><span class="num" style="color:var(--status-ok)">76%</span></div>
          <div style="height:3px;background:var(--border-default);border-radius:9px;margin-top:6px;overflow:hidden;"><div style="width:76%;height:100%;background:var(--status-ok)"></div></div>
        </div>
      </div>
      <div style="margin-top:10px;text-align:right;">
        <button class="link-quiet" style="font-size:12px;" onclick="CS.go({mode:'settings',route:'set-drive'})">查看完整 Drive 队列与 SHA-256 回执 →</button>
      </div>`;
  }
};

/* ===== Interactive Google Drive Physical Directory Tree Modal ===== */
window.CS.openDriveTreeDialog = function openDriveTreeDialog() {
  const { $, DATA, openDialog, closeDialog, go, showToast } = window.CS;
  const cntGlobal = DATA.spaceItems.filter((x) => x.spaceId === 'global').length;
  const cntSandbox = DATA.spaceItems.filter((x) => x.spaceId === 'sandbox').length;

  const projTrees = DATA.projects.map((p) => {
    const items = DATA.spaceItems.filter((x) => x.spaceId === p.id);
    const subCnt = (sub) => items.filter((x) => x.driveSubfolder === sub).length;
    return `
      <div style="margin-top:8px;padding:10px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-app);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <b style="color:var(--text-primary);">📁 Projects / ${p.name} /</b>
          <button class="btn btn-secondary btn-sm" style="height:24px;" data-tree-jump-proj="${p.id}">在资料空间打开 →</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;">
          <div class="drive-tree-row"><span>├── Images/</span><span class="badge ok">${subCnt('Images')} 文件</span></div>
          <div class="drive-tree-row"><span>├── Videos/</span><span class="badge ok">${subCnt('Videos')} 文件</span></div>
          <div class="drive-tree-row"><span>├── Docs_Publish/</span><span class="badge ok">${subCnt('Docs_Publish')} 文件</span></div>
          <div class="drive-tree-row"><span>├── Game_3D_VFX/</span><span class="badge ok">${subCnt('Game_3D_VFX')} 文件</span></div>
        </div>
        <div class="drive-tree-row" style="margin-top:6px;background:var(--bg-stage);">
          <span style="color:var(--accent);">└── .project_manifest.json</span>
          <span style="font-size:11px;color:var(--text-muted);">5s 防抖单写 · 记录 ${items.length} 条 Prompt/参考图血缘</span>
        </div>
      </div>`;
  }).join('');

  openDialog({
    title: `Google Drive 映射物理目录树 · ${DATA.driveConfig.email}`,
    wide: true,
    body: `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--status-ok-bg);color:var(--status-ok);font-size:12.5px;margin-bottom:12px;">
        <span><b>drive.file 最小权限 + 8MiB 分片流式同步</b> · 本机 CAS 为权威热库，远端均经 SHA-256 回读校验</span>
        <span class="mono">Root: /CreatorStudio_Workspace/</span>
      </div>
      <div class="drive-tree">
        <div class="drive-tree-row">
          <span>🌐 00_Global_Assets/ <small style="color:var(--text-muted);">(御用模特肖像 / 通用白模 / 母版 / 通用 VFX)</small></span>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="badge ok">${cntGlobal} 项</span>
            <button class="btn btn-secondary btn-sm" style="height:24px;" data-tree-scope="global">查看</button>
          </div>
        </div>
        <div class="drive-tree-row">
          <span>⚡ 01_Quick_Drafts/ <small style="color:var(--text-muted);">(自由创作模式默认归档区 · 可一键转正移入项目)</small></span>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="badge warn">${cntSandbox} 项</span>
            <button class="btn btn-secondary btn-sm" style="height:24px;" data-tree-scope="sandbox">查看</button>
          </div>
        </div>
        ${projTrees}
      </div>`,
    foot: `
      <button class="btn btn-secondary btn-sm" id="driveTreePickerBtn">+ Google Picker 导入网盘外部文件</button>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog();CS.go({mode:'settings',route:'set-drive'})">管理 OAuth 与同步队列</button>
        <button class="btn btn-primary btn-sm" onclick="CS.closeDialog()">关闭</button>
      </div>`,
  });

  $('dialogBody').querySelectorAll('[data-tree-scope]').forEach((b) => {
    b.addEventListener('click', () => {
      closeDialog();
      go({ mode: 'main', route: 'space', spaceScope: b.dataset.treeScope, spaceModality: '全部' });
    });
  });
  $('dialogBody').querySelectorAll('[data-tree-jump-proj]').forEach((b) => {
    b.addEventListener('click', () => {
      closeDialog();
      go({ mode: 'main', route: 'space', activeSpace: b.dataset.treeJumpProj, spaceScope: 'current', spaceModality: '全部' });
    });
  });
  const pk = $('driveTreePickerBtn');
  if (pk) pk.addEventListener('click', () => {
    closeDialog();
    showToast('已模拟通过 Google Picker 授权选入 1 份外部网盘素材并流式拉入本机 CAS');
  });
};

/* ===== Global Slide-Out Asset Space Drawer (Cross-Scene Reuse from ANY Studio!) ===== */
window.CS.openAssetSpaceDrawer = function openAssetSpaceDrawer() {
  const { $, DATA, state, getActiveSpaceMeta, openDrawer, pushArtifactToStudio, openMultimodalInspector } = window.CS;
  const sp = getActiveSpaceMeta();
  let filter = 'context'; // 'context' | 'global' | 'all'
  let q = '';

  function draw() {
    const list = DATA.spaceItems.filter((item) => {
      if (filter === 'global' && item.spaceId !== 'global') return false;
      if (filter === 'context' && item.spaceId !== sp.id && item.spaceId !== 'global') return false;
      if (q && !item.title.toLowerCase().includes(q.toLowerCase()) && !item.catLabel.includes(q)) return false;
      return true;
    });
    const studioTarget = state.route.startsWith('studio-') ? state.route.replace('studio-', '') : 'image';
    const smartLabel = (it) => {
      if (studioTarget === 'image') return it.category === 'portrait' ? '填入肖像槽' : it.category === 'mannequin' ? '填入白模槽' : it.category === 'costume' ? '填入服装槽' : '填入图像槽';
      if (studioTarget === 'video') return '填入视频首帧';
      if (studioTarget === 'doc') return '嵌入文档块';
      return it.modality === 'vfx' ? '载入 VFX 视口' : '载入 3D 参考';
    };

    openDrawer(`📦 资料空间快捷抽屉 · ${sp.isSandbox ? '自由草稿 + 全局库' : sp.name}`, `
      <div style="display:grid;gap:8px;margin-bottom:12px;">
        <input class="input" id="drwSearchInput" style="width:100%;" placeholder="快速筛选资料空间资产（名称 / 模态）…" value="${q}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="seg">
            <button class="${filter === 'context' ? 'active' : ''}" data-drw-f="context">当前上下文</button>
            <button class="${filter === 'global' ? 'active' : ''}" data-drw-f="global">全局复用库</button>
            <button class="${filter === 'all' ? 'active' : ''}" data-drw-f="all">全部 (${DATA.spaceItems.length})</button>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="CS.$('drawerBackdrop').classList.remove('open');CS.go({mode:'main',route:'space'})">展开全屏 ↗</button>
        </div>
      </div>
      <div style="display:grid;gap:10px;">
        ${list.map((it) => `
          <div style="display:grid;grid-template-columns:68px minmax(0,1fr);gap:10px;padding:9px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);align-items:center;">
            <img src="${it.img}" alt="${it.title}" data-drw-inspect="${it.id}" style="width:68px;height:54px;border-radius:7px;object-fit:cover;cursor:pointer;">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <b style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</b>
                <span class="badge">${it.catLabel}</span>
              </div>
              <div style="font-size:11px;color:var(--text-muted);margin:3px 0 6px;">${it.spaceName} · ${it.ver} · ${it.fileSize}</div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-primary btn-sm" style="height:24px;font-size:11.5px;" data-drw-push="${it.id}">${smartLabel(it)}</button>
                <button class="btn btn-secondary btn-sm" style="height:24px;font-size:11.5px;" data-drw-dl="${it.id}">⬇ 下载</button>
              </div>
            </div>
          </div>`).join('') || '<div style="text-align:center;padding:30px;color:var(--text-muted);font-size:12.5px;">没有匹配的资料</div>'}
      </div>`);

    const sInp = $('drwSearchInput');
    if (sInp) {
      sInp.addEventListener('input', (e) => { q = e.target.value; draw(); });
      if (q) { sInp.focus(); sInp.setSelectionRange(q.length, q.length); }
    }
    $('drawerBody').querySelectorAll('[data-drw-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.drwF; draw(); }));
    $('drawerBody').querySelectorAll('[data-drw-inspect]').forEach((el) => el.addEventListener('click', () => {
      $('drawerBackdrop').classList.remove('open');
      openMultimodalInspector(el.dataset.drwInspect);
    }));
    $('drawerBody').querySelectorAll('[data-drw-push]').forEach((b) => b.addEventListener('click', () => {
      const it = DATA.spaceItems.find((x) => x.id === b.dataset.drwPush);
      if (it) { $('drawerBackdrop').classList.remove('open'); pushArtifactToStudio(it, studioTarget); }
    }));
    $('drawerBody').querySelectorAll('[data-drw-dl]').forEach((b) => b.addEventListener('click', () => {
      const it = DATA.spaceItems.find((x) => x.id === b.dataset.drwDl);
      if (it) window.CS.downloadArtifactLocal(it);
    }));
  }
  draw();
};

/* ===== On-Demand Contextual AI Copilot Drawer (Canvas-First, Zero Permanent Static Chat Strip) ===== */
window.CS.openStudioCopilot = function openStudioCopilot(studioKey) {
  const { $, DATA, state, openDrawer, render, showToast } = window.CS;
  const presets = {
    image: {
      title: '✦ 图像合成 AI 副驾驶',
      actions: [
        ['生成正/侧/背 T-Pose 三视图', () => { state.imgMode = 'multiview'; showToast('AI 副驾驶已切换并生成 T-Pose 三视图'); }],
        ['切换透明通道智能抠图', () => { state.imgMode = 'matting'; state.imgStageView = 'alpha'; showToast('AI 副驾驶已启用 BiRefNet 透明通道抠图'); }],
        ['开启领口与徽标保护蒙版', () => { state.imgMode = 'compose'; state.imgMaskOverlay = true; showToast('AI 副驾驶已标记领口保留蒙版'); }],
      ],
    },
    video: {
      title: '✦ 视频剪辑 AI 副驾驶',
      actions: [
        ['一键清除 Whisper 口播气口 (-2.4s)', () => { state.videoLeftTab = 'transcript'; state.videoFillerRemoved = true; showToast('AI 副驾驶已无损清除 2.4s 气口'); }],
        ['抽末帧延展当前镜头 (+5s)', () => { state.videoClips.push({ id: state.videoClips.length, name: 'AI 副驾驶延展镜头 (+5s)', dur: '00:05', tc: '00:30', img: state.videoFirstFrame.img, ok: true, w: 22, line: 'AI 自动推镜延展 5 秒过渡。', filler: 'AI 自动推镜延展 5 秒过渡。' }); showToast('AI 副驾驶已完成 +5s 镜头延展并入轨'); }],
        ['开启 BGM 128BPM 节拍卡点吸附', () => { state.videoBeatSnap = true; showToast('已对齐 12 处鼓点节拍吸附线'); }],
      ],
    },
    doc: {
      title: '✦ 文档多端排版 AI 副驾驶',
      actions: [
        ['切至小红书 3:4 自动切片预览', () => { state.docFormatTab = 'xhs'; showToast('已按 1242×1660 黄金留白切片'); }],
        ['切至微信公众号内联手机壳', () => { state.docFormatTab = 'wechat'; showToast('已完成微信白名单内联样式清洗'); }],
        ['新增一条投放预算行并重算 SUM 公式', () => { DATA.docAst.blocks[3].rows.push(['KOL 联名宣发', '短视频+图文', 5200, 19500, `=C${DATA.docAst.blocks[3].rows.length + 2}/D${DATA.docAst.blocks[3].rows.length + 2}`]); state.docFormatTab = 'xlsx'; showToast('已追加预算行并触发 ExcelJS 公式重算'); }],
      ],
    },
    game3d: {
      title: '✦ 游戏 3D & VFX AI 副驾驶',
      actions: [
        ['优化至 15k 手游/端游平衡四边面 + 骨骼预览', () => { state.gameSubMode = '3d'; state.g3dQuads = 15; state.g3dViewportMode = 'rig'; showToast('Blender QuadriFlow 已压缩至 15,000 Quads 并校验 65 根骨骼'); }],
        ['切至 4×4 Alpha 刀光序列帧大图视图', () => { state.gameSubMode = 'vfx'; state.vfxView = 'sheet'; showToast('已切换至 4×4 Premultiplied Alpha 序列帧大图'); }],
        ['切至 3D 构图布光预演推送深度图', () => { state.gameSubMode = 'previs'; showToast('已进入 Set.a.light 3D 同构图布光预演'); }],
      ],
    },
  };
  const cfg = presets[studioKey] || presets.image;
  const msgs = [
    { role: 'ai', text: `已实时挂载当前画布节点 ${state.liveSelection.nodeId} 与项目设定锁。直接点下方快捷动作或输入指令即可联动画布：` },
  ];

  function draw() {
    openDrawer(cfg.title, `
      <div style="display:flex;flex-direction:column;height:100%;gap:12px;">
        <div class="node-id-chip" style="width:fit-content;">上下文节点：${state.liveSelection.nodeId}</div>
        <div style="display:grid;gap:6px;">
          <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">一键联动画布动作（真实修改当前工作区）</div>
          ${cfg.actions.map(([lbl], idx) => `<button class="btn btn-secondary btn-sm" style="justify-content:flex-start;width:100%;" data-cop-act="${idx}">⚡ ${lbl}</button>`).join('')}
        </div>
        <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-default);">
          ${msgs.map((m) => `<div style="padding:9px 11px;border-radius:9px;font-size:12.5px;line-height:1.5;background:${m.role === 'user' ? 'var(--accent)' : 'var(--bg-app)'};color:${m.role === 'user' ? '#fff' : 'var(--text-primary)'};align-self:${m.role === 'user' ? 'flex-end' : 'flex-start'};max-width:92%;border:1px solid var(--border-subtle);">${m.text}</div>`).join('')}
        </div>
        <div style="display:flex;gap:6px;">
          <input class="input" id="copPromptInp" style="flex:1;" placeholder="输入自然语言修改当前选中节点…">
          <button class="btn btn-primary btn-sm" id="copSendBtn">发送</button>
        </div>
      </div>`);

    $('drawerBody').querySelectorAll('[data-cop-act]').forEach((b) => b.addEventListener('click', () => {
      const [lbl, fn] = cfg.actions[Number(b.dataset.copAct)];
      fn();
      msgs.push({ role: 'user', text: lbl }, { role: 'ai', text: `✓ 已执行「${lbl}」，画布与 MCP 选中态已同步更新。` });
      render();
      draw();
    }));
    const send = () => {
      const val = $('copPromptInp')?.value.trim();
      if (!val) return;
      msgs.push({ role: 'user', text: val }, { role: 'ai', text: `已基于节点 ${state.liveSelection.nodeId} 解析指令「${val}」，参数已预填就绪（高费用调用仍保留你的人工确认）。` });
      draw();
    };
    $('copSendBtn')?.addEventListener('click', send);
    $('copPromptInp')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  }
  draw();
};

/* ===== Preserved 3-Tab Import Workspace + Arch + Drive Deliver Dialogs ===== */
window.CS.openImportWorkspace = function openImportWorkspace(defaultTab = 'manifest') {
  const { $, DATA, state, openDialog, closeDialog, showToast, render } = window.CS;
  state.importTab = defaultTab;

  function draw() {
    const tab = state.importTab;
    let inner = '';
    if (tab === 'manifest') {
      inner = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div class="field"><label>目标空间</label><select class="select" style="width:100%"><option>🌐 00_Global_Assets (全局公共库)</option><option>⚡ 01_Quick_Drafts (自由草稿箱)</option>${DATA.projects.map((p) => `<option>📁 ${p.name}</option>`).join('')}</select></div>
          <div class="field"><label>导入格式</label><select class="select" style="width:100%"><option>本地多模态文件 (PNG / MP4 / GLB / DOCX)</option><option>Frame Set 清单 (manifest.json)</option></select></div>
        </div>
        <div style="border:1.5px dashed var(--border-strong);border-radius:10px;padding:18px;text-align:center;background:var(--bg-subtle);margin-bottom:14px;">
          <b style="font-size:13px;display:block;margin-bottom:4px;">拖入本地文件或 catalog-manifest-v1.json（支持外部 AI / Muse 清洗清单）</b>
          <span class="muted" style="font-size:12px;">单文件 ≤ 4 GiB · 远程案例图默认仅存 URL · 导入默认进入草稿</span>
        </div>`;
    } else if (tab === 'xbatch') {
      inner = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <span class="badge accent">FxTwitter 元数据解析</span>
          <span class="badge">远程图仅存 URL</span>
          <span class="badge warn">未知分类/模型留空 + AI 建议</span>
          <span class="badge">统一入草稿</span>
        </div>
        <div class="field">
          <label>X 帖子链接或 { "urls": [...] } JSON</label>
          <textarea class="textarea mono" rows="4" style="width:100%;font-size:12px;">https://x.com/BeanieBlossom/status/2045411024489291957
https://x.com/hakmgpt/status/2130184563087347898</textarea>
        </div>
        <div style="padding:12px 14px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <b style="font-size:12.5px;">批量采集进度（2 条唯一任务 · 已按外部 ID 去重）</b>
            <button class="btn btn-secondary btn-sm" id="togglePauseXBtn" style="height:26px;">${state.xBatchPaused ? '▶ 恢复' : '⏸ 暂停'}</button>
          </div>
          <div style="height:6px;border-radius:99px;background:var(--border-default);overflow:hidden;">
            <div style="width:${state.xBatchProgress}%;height:100%;background:var(--accent);"></div>
          </div>
        </div>`;
    } else {
      inner = `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>批次号</th><th>来源</th><th>新增</th><th>跳过</th><th>状态</th></tr></thead>
        <tbody>${DATA.importBatches.map((b) => `<tr><td class="mono" style="font-size:11.5px;">${b.id}</td><td>${b.source}</td><td class="num"><b>${b.added}</b></td><td class="num muted">${b.skipped}</td><td><span class="badge ok">${b.status}</span></td></tr>`).join('')}</tbody>
      </table></div>`;
    }
    openDialog({
      title: '多模态导入 / X 批量采集 / 导入批次',
      wide: true,
      body: `<div class="tabs" style="margin-bottom:14px;">
          <button class="tab ${tab === 'manifest' ? 'active' : ''}" data-imptab="manifest">本地与清单预检</button>
          <button class="tab ${tab === 'xbatch' ? 'active' : ''}" data-imptab="xbatch">X / Twitter 批量采集</button>
          <button class="tab ${tab === 'history' ? 'active' : ''}" data-imptab="history">导入历史 (${DATA.importBatches.length})</button>
        </div>${inner}`,
      foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">关闭</button>
        ${tab !== 'history' ? `<button class="btn btn-primary btn-sm" id="runImportCommitBtn">确认入库并同步资料空间</button>` : ''}`,
    });
    $('dialogBody').querySelectorAll('[data-imptab]').forEach((b) => b.addEventListener('click', () => { state.importTab = b.dataset.imptab; draw(); }));
    const pb = $('togglePauseXBtn');
    if (pb) pb.addEventListener('click', () => { state.xBatchPaused = !state.xBatchPaused; draw(); });
    const rb = $('runImportCommitBtn');
    if (rb) rb.addEventListener('click', () => {
      closeDialog();
      if (tab === 'xbatch') {
        DATA.cases.unshift({
          id: 'c_x_' + Date.now(),
          title: '金色时刻的灯塔（FxTwitter 采集）',
          kind: '案例库',
          category: '未分类',
          aiSuggestedCategory: '风景摄影',
          model: null,
          status: '草稿',
          edition: 1,
          author: '@BeanieBlossom',
          tags: ['黄金时刻', '海岸', '灯塔'],
          frames: [{
            img: 'assets/light.png',
            orig: 'A lone lighthouse on a rocky cliff at golden hour, crashing waves below',
            zh: '金色时刻悬崖孤立灯塔，下方海浪拍岸',
            observed: '悬崖构图 · 暖金逆光 · 海浪动势',
            inferred: 'AI 建议分类：风景摄影 · 模型待确认（远程 URL 引用）',
          }],
        });
        showToast('已解析入草稿（远程图仅存 URL，未知分类/模型已留空待核准）');
        render();
      } else {
        window.CS.saveArtifactToSpace({ title: '清单导入参考图 · 新批次', category: 'image', catLabel: '图像', modality: 'image', img: 'assets/light.png', driveSubfolder: 'Images' });
      }
    });
  }
  draw();
};
window.CS.openImportDrawer = () => window.CS.openImportWorkspace('manifest');
window.CS.openCollectDrawer = () => window.CS.openImportWorkspace('xbatch');

window.CS.openAssetModal = (id) => window.CS.openMultimodalInspector && window.CS.openMultimodalInspector(id);

window.CS.openArchDialog = function openArchDialog() {
  const { $, openDialog, closeDialog, go } = window.CS;
  openDialog({
    title: 'Creator Studio v5.0 · 平行双模四层架构总览',
    wide: true,
    body: `
      <div style="border:1px solid var(--border-subtle);border-radius:10px;overflow:hidden;background:#f7f8f7;">
        <img src="assets/product-architecture.svg" alt="Creator Studio 四层产品架构" style="width:100%;height:auto;">
      </div>
      <div class="arch-links" style="margin-top:12px;">
        <button class="arch-jump" data-arch-go="projects"><b>01 项目管理 & 资料空间</b><small>自由草稿 ⇄ 项目双模 · Drive 目录树</small></button>
        <button class="arch-jump" data-arch-go="studio-image"><b>02 四大自由创作场景</b><small>图像 / 视频 / 6 端文档 / 游戏 3D & VFX</small></button>
        <button class="arch-jump" data-arch-go="mcp-hub"><b>03 MCP v3 & Skills 中心</b><small>实时选区 · 10+ Tools · 4 套 SKILL.md</small></button>
        <button class="arch-jump" data-arch-go="set-drive"><b>04 CAS + Google Drive 交付</b><small>drive.file · 8MiB 分片 · 双通道本地下载</small></button>
      </div>`,
    foot: `<button class="btn btn-primary btn-sm" onclick="CS.closeDialog()">关闭</button>`,
  });
  $('dialogBody').querySelectorAll('[data-arch-go]').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.archGo;
    closeDialog();
    go({ mode: t.startsWith('set-') ? 'settings' : 'main', route: t });
  }));
};

window.CS.openDriveDeliverDialog = function openDriveDeliverDialog(assetIds) {
  const { $, DATA, state, openDialog, closeDialog, showToast, render } = window.CS;
  const targets = DATA.spaceItems.filter((a) => assetIds.includes(a.id));
  openDialog({
    title: '同步至 Google Drive 目录树（SHA-256 核验）',
    body: `
      <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">将 <b>${targets.length}</b> 项资产按所属空间路由分片上传至 <code>${DATA.driveConfig.email}</code> 的对应子目录，并更新 <code>.project_manifest.json</code>。</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${targets.map((a) => `<div class="prop-ref"><img src="${a.img}" alt=""><span>${a.title}</span></div>`).join('')}
      </div>`,
    foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
      <button class="btn btn-primary btn-sm" id="confirmDriveSyncBtn">确认流式同步</button>`,
  });
  $('confirmDriveSyncBtn').addEventListener('click', () => {
    targets.forEach((a) => {
      a.driveSynced = true;
      DATA.driveQueue.unshift({ id: 'dq_' + Date.now() + a.id, assetId: a.id, filename: `${a.driveSubfolder}/${a.title}`, folder: `${a.driveSubfolder}/`, status: 'synced', attempts: 1, msg: '云端已校验 · SHA-256 一致', created: '刚刚' });
    });
    state.selectedAssets.clear();
    closeDialog();
    showToast(`已完成 ${targets.length} 项资产的 Google Drive 分片同步与 SHA-256 校验`);
    render();
  });
};

/* ===== Parallel Dual-Mode Sidebar Renderer ===== */
window.CS.renderSidebar = function renderSidebar() {
  const { $, ICONS, DATA, state, go } = window.CS;
  const nav = $('sbNav');
  const foot = $('sbFoot');
  const pendingProposals = DATA.mcpProposals.filter((p) => p.status === 'pending').length;
  const activeDrive = DATA.driveQueue.filter((q) => ['queued', 'uploading', 'retry'].includes(q.status)).length;

  if (state.mode === 'main') {
    const sections = [
      ['工作与资产', [
        ['projects', '项目管理', ICONS.project, String(DATA.projects.length)],
        ['space', '资料空间', ICONS.space, String(DATA.spaceItems.length)],
        ['inspiration', '灵感与提示词', ICONS.insp, String(DATA.cases.length)],
      ]],
      ['四大自由创作场景', [
        ['studio-image', '图像合成', ICONS.asset, ''],
        ['studio-video', '视频生成与剪辑', ICONS.video, ''],
        ['studio-doc', '文档与排版', ICONS.doc, '6端'],
        ['studio-game3d', '游戏 3D 与特效', ICONS.cube3d, ''],
      ]],
    ];

    nav.innerHTML = sections.map(([secTitle, items]) => `
      <div class="sb-sec">${secTitle}</div>
      ${items.map(([id, label, icon, badge]) => {
        const active = state.route === id && !(id === 'inspiration' && state.galleryPublicMode);
        return `<button class="nav-item ${active ? 'active' : ''}" data-nav="${id}">
          ${icon}<span class="nav-label">${label}</span>${badge ? `<span class="nav-badge">${badge}</span>` : ''}
        </button>`;
      }).join('')}`).join('');

    foot.innerHTML = `
      <button class="nav-item ${state.route === 'mcp-hub' ? 'active' : ''}" data-nav="mcp-hub">${ICONS.mcp}<span class="nav-label">MCP & Skills</span>${pendingProposals ? `<span class="nav-badge">${pendingProposals} 提案</span>` : ''}</button>
      <button class="nav-item ${state.route === 'inspiration' && state.galleryPublicMode ? 'active' : ''}" id="openGalleryBtn">${ICONS.gallery}<span class="nav-label">公开灵感馆</span></button>
      <button class="nav-item" id="enterSettingsBtn">${ICONS.settings}<span class="nav-label">系统设置</span></button>`;

    document.querySelectorAll('#sidebar [data-nav]').forEach((b) => {
      b.addEventListener('click', () => go({ mode: 'main', route: b.dataset.nav, galleryPublicMode: false }));
    });
    $('enterSettingsBtn').addEventListener('click', () => go({ mode: 'settings', route: 'set-drive' }));
    $('openGalleryBtn').addEventListener('click', () => go({ mode: 'main', route: 'inspiration', galleryPublicMode: true, inspStatus: '已入馆', inspSub: '案例库', inspPage: 1 }));
  } else {
    const groups = [
      ['集成与引擎', [
        ['set-drive', 'Google 云盘同步', activeDrive ? `${activeDrive} 活跃` : ''],
        ['set-connections', '模型与本机引擎', ''],
      ]],
      ['工作区与治理', [
        ['set-general', '全局配置', ''],
        ['set-account', '账号与成员', ''],
        ['set-feedback', '灵感馆反馈', '1'],
        ['set-dict', '字典管理', ''],
        ['set-data', '数据核验与冷缓存', ''],
        ['set-legacy', '原工作台资料迁移', ''],
      ]],
    ];
    nav.innerHTML = `<button class="back-btn" id="backMainBtn">${ICONS.back}<span class="back-label">返回工作区</span></button>` +
      groups.map(([title, list]) => `<div class="sb-sec">${title}</div>` +
        list.map(([id, label, badge]) => `<button class="nav-item ${state.route === id ? 'active' : ''}" data-set="${id}">
          <span class="nav-label">${label}</span>${badge ? `<span class="nav-badge">${badge}</span>` : ''}
        </button>`).join('')
      ).join('');
    foot.innerHTML = `<div class="user-pill"><div class="avatar">A</div><div class="user-meta"><b>系统治理子壳</b><small>Drive · 引擎 · 迁移</small></div></div>`;

    $('backMainBtn').addEventListener('click', () => go({ mode: 'main', route: 'projects' }));
    nav.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => go({ mode: 'settings', route: b.dataset.set })));
  }
};

window.CS.openCmdPalette = function openCmdPalette() {
  const { $ } = window.CS;
  $('cmdBackdrop').classList.add('open');
  $('cmdInput').value = '';
  window.CS.renderCmdList('');
  setTimeout(() => $('cmdInput').focus(), 20);
};

window.CS.renderCmdList = function renderCmdList(q) {
  const { $, CMD_ROUTES, go, openDriveTreeDialog } = window.CS;
  const filtered = CMD_ROUTES.filter((r) => !q || r.label.toLowerCase().includes(q.toLowerCase()) || r.old.toLowerCase().includes(q.toLowerCase()));
  $('cmdList').innerHTML = filtered.map((r, idx) => `
    <button class="cmd-row" data-cmd-idx="${idx}">
      <span>${r.label}</span>
      <small class="mono">${r.old}</small>
    </button>`).join('') || '<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:12.5px;">没有匹配的页面或能力</div>';
  $('cmdList').querySelectorAll('[data-cmd-idx]').forEach((b) => {
    b.addEventListener('click', () => {
      const item = filtered[Number(b.dataset.cmdIdx)];
      $('cmdBackdrop').classList.remove('open');
      if (item.action === 'openDriveTree') openDriveTreeDialog();
      else go(item.nav);
    });
  });
};
