window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.openNewProjectDialog = function openNewProjectDialog() {
  const { $, DATA, state, openDialog, closeDialog, showToast, render } = window.CS;
  openDialog({
    title: '新建项目并初始化 Google Drive 标准目录树',
    body: `
      <div class="field"><label>项目名称</label><input class="input" id="npTitle" style="width:100%;" placeholder="例如：机甲少女 2026 夏季企划" value="机甲少女夏季宣发企划"></div>
      <div class="field"><label>业务类型与目标链路</label><input class="input" id="npType" style="width:100%;" value="跨模态游戏宣发全案（图像 + 视频 + 6端文档 + 3D/VFX）"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="field"><label>3D 拓扑与骨骼规范</label><input class="input" id="npPoly" style="width:100%;" value="15,000 Quads · 4K PBR · Unity Humanoid"></div>
        <div class="field"><label>Brand Kit 字体</label><input class="input" id="npFont" style="width:100%;" value="Inter + 思源黑体"></div>
      </div>
      <label class="check-row" style="margin-top:6px;">
        <input type="checkbox" id="npInitDrive" checked>
        <span>自动在 Google Drive 创建 <code>Images / Videos / Docs_Publish / Game_3D_VFX</code> 与 <code>.project_manifest.json</code></span>
      </label>`,
    foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
      <button class="btn btn-primary btn-sm" id="npSubmitBtn">创建项目并切换上下文 →</button>`,
  });
  $('npSubmitBtn').addEventListener('click', () => {
    const name = $('npTitle').value.trim() || '未命名项目';
    const pid = 'proj_' + Date.now();
    DATA.projects.unshift({
      id: pid,
      name,
      slug: name,
      sceneType: $('npType').value.trim() || '跨模态创作项目',
      desc: '新建项目 · 自动绑定全局御用人像与白模设定锁，支持 4 大自由场景产出入库与云盘同步。',
      updated: '刚刚',
      cover: 'assets/dawn.png',
      brandColors: ['#0f1218', '#6d94ff', '#22d3ee', '#f59e0b'],
      brandFont: $('npFont').value.trim() || 'Inter',
      polyBudget: $('npPoly').value.trim() || '15k Quads · 4K PBR',
      lockedRefs: { portrait: 'sp_global_p1', mannequin: 'sp_global_m1', costume: 'sp_valk_c1' },
      driveRoot: `/CreatorStudio_Workspace/Projects/${name}`,
      channels: [],
    });
    DATA.tasks.unshift({
      id: 't_' + Date.now(),
      projId: pid,
      title: `${name} · 首批角色定妆与 T-Pose 三视图`,
      stage: 'image',
      priority: 'high',
      studio: 'image',
      ver: 'v1',
      review: 'in_review',
      notes: '已自动初始化 Google Drive 4 个标准子目录，点击直达图像合成台',
      img: 'assets/dawn.png',
      assetId: 'sp_global_p1',
    });
    state.activeSpace = pid;
    state.projFilterId = pid;
    closeDialog();
    showToast(`已创建项目「${name}」并在 Google Drive 初始化标准工程目录树`);
    render();
  });
};

window.CS.views.renderProjectsBoard = function renderProjectsBoard() {
  const { DATA, state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const focusProj = DATA.projects.find((p) => p.id === (state.projFilterId === 'all' ? (sp.isSandbox ? DATA.projects[0].id : sp.id) : state.projFilterId)) || DATA.projects[0];

  const stages = [
    ['image', '待生图 (Image)', '#6d94ff'],
    ['video', '视频剪辑 (Video)', '#22d3ee'],
    ['doc', '文档排版 (Doc)', '#a78bfa'],
    ['game3d', '3D & VFX 验收', '#fbbf24'],
    ['done', '已定稿交付', '#4ade80'],
  ];
  const reviewMap = {
    approved: ['已通过', 'ok'],
    in_review: ['Frame.io 审阅中', 'accent'],
    changes_requested: ['需修改', 'warn'],
  };

  const filteredTasks = DATA.tasks.filter((t) => state.projFilterId === 'all' || t.projId === state.projFilterId);

  let lowerSection = '';
  if (state.projViewTab === 'kanban') {
    lowerSection = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button class="chip ${state.projFilterId === 'all' ? 'active' : ''}" data-pf="all">全部项目 (${DATA.tasks.length})</button>
          ${DATA.projects.map((p) => {
            const cnt = DATA.tasks.filter((t) => t.projId === p.id).length;
            return `<button class="chip ${state.projFilterId === p.id ? 'active' : ''}" data-pf="${p.id}">📁 ${p.name} (${cnt})</button>`;
          }).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="muted" style="font-size:12px;">点击卡片直达对应创作台</span>
          <button class="btn btn-secondary btn-sm" style="height:28px;" id="kanbanNewTaskBtn">+ 新建任务</button>
        </div>
      </div>
      <div class="kanban-board">
        ${stages.map(([stKey, stName, dotColor], stIdx) => {
          const list = filteredTasks.filter((t) => t.stage === stKey);
          const nextStage = stages[stIdx + 1]?.[0] || null;
          return `<section class="kanban-col">
            <div class="kanban-col-head">
              <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:7px;height:7px;border-radius:99px;background:${dotColor};"></span>${stName}</span>
              <span class="badge num">${list.length}</span>
            </div>
            ${list.length ? list.map((t) => {
              const p = DATA.projects.find((x) => x.id === t.projId);
              const rv = reviewMap[t.review] || ['审阅中', ''];
              const thumbHtml = t.studio === 'doc'
                ? `<div style="width:100%;height:100%;background:linear-gradient(145deg,#172038,#0f1422);padding:10px;display:flex;flex-direction:column;justify-content:space-between;color:#abc5ff;font-size:10px;font-family:var(--font-mono);"><span>DocAST v1 · 6 端同步</span><div style="display:flex;gap:4px;"><span>DOCX</span><span>PPTX</span><span>XLSX</span><span>公众号</span></div></div>`
                : `<img src="${t.img}" alt="${t.title}">`;
              return `<article class="kanban-card" data-open-task="${t.id}">
                <div class="kanban-thumb">
                  ${thumbHtml}
                  <span class="ver-stack-pill">${t.ver}</span>
                </div>
                <div style="font-size:12.5px;font-weight:650;line-height:1.35;">${t.title}</div>
                <div style="font-size:11.5px;color:var(--text-muted);line-height:1.4;">${t.notes}</div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:2px;" onclick="event.stopPropagation()">
                  <button class="badge ${rv[1]}" style="font-size:10.5px;cursor:pointer;" data-cycle-review="${t.id}" title="点击切换 Frame.io 审阅状态">${rv[0]}</button>
                  ${nextStage ? `<button class="link-quiet" style="font-size:11px;" data-advance-task="${t.id}:${nextStage}" title="流转至下一阶段">推进 →</button>` : `<span style="font-size:11px;color:var(--status-ok);">✓ 已交付</span>`}
                </div>
              </article>`;
            }).join('') : `<div style="padding:26px 8px;text-align:center;color:var(--text-muted);font-size:12px;border:1px dashed var(--border-default);border-radius:8px;">暂无任务</div>`}
          </section>`;
        }).join('')}
      </div>`;
  } else if (state.projViewTab === 'spec') {
    const getRef = (id) => DATA.spaceItems.find((x) => x.id === id);
    const refs = [
      ['人物肖像锁', getRef(focusProj.lockedRefs.portrait)],
      ['3D/人台白模锁', getRef(focusProj.lockedRefs.mannequin)],
      ['核心服装锁', getRef(focusProj.lockedRefs.costume)],
    ];
    lowerSection = `
      <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:16px;">
        <section class="card">
          <div class="card-title">
            <span>项目锁定视觉参考 · ${focusProj.name}</span>
            <span class="node-id-chip">studio://projects/${focusProj.id}/spec</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px;">
            ${refs.map(([role, item]) => item ? `
              <div style="border:1px solid var(--border-default);border-radius:10px;overflow:hidden;background:var(--bg-subtle);cursor:pointer;" data-inspect-item="${item.id}">
                <div style="aspect-ratio:4/3;overflow:hidden;"><img src="${item.img}" alt="${item.title}" style="width:100%;height:100%;object-fit:cover;"></div>
                <div style="padding:8px;">
                  <div class="badge accent" style="font-size:10.5px;margin-bottom:4px;">🔒 ${role}</div>
                  <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.title}</div>
                </div>
              </div>` : '').join('')}
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-primary btn-sm" id="specJumpImageBtn">带项目设定锁进图像合成 →</button>
            <button class="btn btn-secondary btn-sm" onclick="CS.go({mode:'main',route:'mcp-hub',mcpTab:'selection'})">查看 MCP Spec JSON</button>
          </div>
        </section>
        <section class="card">
          <div class="card-title"><span>Brand Kit · 3D 规范 · Drive 映射</span><span class="badge ok">跨场景生效</span></div>
          <dl class="meta-dl">
            <div class="meta-dl-row"><dt>Brand 色板</dt><dd><div class="proj-swatches">${focusProj.brandColors.map((c) => `<span class="proj-swatch" style="background:${c}" title="${c}"></span><code style="font-size:11px;margin-right:4px;">${c}</code>`).join('')}</div></dd></div>
            <div class="meta-dl-row"><dt>排版字体</dt><dd>${focusProj.brandFont}</dd></div>
            <div class="meta-dl-row"><dt>3D 拓扑预算</dt><dd class="mono" style="font-size:12px;">${focusProj.polyBudget}</dd></div>
            <div class="meta-dl-row"><dt>Drive 根目录</dt><dd class="mono" style="font-size:11.5px;color:var(--status-ok);">${focusProj.driveRoot}</dd></div>
          </dl>
        </section>
      </div>`;
  } else {
    lowerSection = `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>渠道版本（独立派生 · 互不改定稿）</th><th>平台</th><th>交付状态</th><th>复盘指标</th><th>观察与下期动作</th><th>操作</th></tr></thead>
        <tbody>
          ${(focusProj.channels || []).map((c) => `<tr>
            <td style="font-weight:600;">${c.title}</td>
            <td><span class="badge">${c.platform}</span></td>
            <td><span class="badge ${c.status.includes('就绪') || c.status.includes('发布') || c.status.includes('交付') ? 'ok' : 'warn'}">${c.status}</span></td>
            <td class="num" style="font-size:12px;">${c.metrics}</td>
            <td style="font-size:12px;color:var(--text-secondary);">${c.note}</td>
            <td><button class="btn btn-secondary btn-sm" data-follow-task="${c.title}">带问题建下期任务</button></td>
          </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">暂无渠道记录</td></tr>'}
        </tbody>
      </table></div>`;
  }

  return `<div class="page-wide">
    <div class="page-head">
      <div>
        <h1 class="page-title">项目管理 (Projects)</h1>
        <p class="page-sub">Linear 跨模态任务流转 × Frame.io 审阅态 · 新建项目自动初始化 Google Drive 工程目录，也可随时切回自由草稿模式即兴创作。</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:nowrap;">
        <button class="btn btn-secondary btn-sm" id="projSwitchSandboxBtn">⚡ 自由草稿模式</button>
        <button class="btn btn-secondary btn-sm" id="projDriveTreeBtn">🌲 Drive 目录树</button>
        <button class="btn btn-primary btn-sm" id="projNewBtn">+ 新建项目</button>
      </div>
    </div>

    <!-- Project Cards Grid -->
    <div class="proj-card-grid">
      ${DATA.projects.map((p) => {
        const assetCnt = DATA.spaceItems.filter((x) => x.spaceId === p.id).length;
        const taskCnt = DATA.tasks.filter((t) => t.projId === p.id).length;
        const doneCnt = DATA.tasks.filter((t) => t.projId === p.id && t.stage === 'done').length;
        const isCurrent = state.activeSpace === p.id;
        return `<article class="proj-card ${isCurrent ? 'active' : ''}" data-select-proj="${p.id}">
          <div class="proj-card-cover">
            <img src="${p.cover}" alt="${p.name}">
            <div class="proj-card-cover-grad"></div>
            <span class="drive-sync-tag"><span style="width:6px;height:6px;border-radius:99px;background:#4ade80;"></span>Drive 4 子目录就绪</span>
            ${isCurrent ? '<span class="ver-stack-pill" style="background:var(--accent);border-color:transparent;">当前上下文</span>' : ''}
          </div>
          <div class="proj-card-body">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <b style="font-size:15px;">${p.name}</b>
              <span class="badge accent">${p.sceneType}</span>
            </div>
            <p style="font-size:12px;color:var(--text-muted);line-height:1.45;">${p.desc}</p>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px;">
              <div class="proj-swatches">${p.brandColors.map((c) => `<span class="proj-swatch" style="background:${c}"></span>`).join('')}</div>
              <span class="num" style="font-size:11.5px;color:var(--text-secondary);">${assetCnt} 资产 · ${doneCnt}/${taskCnt} 任务</span>
            </div>
            <div style="display:flex;gap:6px;margin-top:auto;padding-top:8px;border-top:1px solid var(--border-subtle);" onclick="event.stopPropagation()">
              <button class="btn btn-secondary btn-sm" style="height:28px;" data-proj-space="${p.id}">📦 资料空间</button>
              <button class="btn btn-secondary btn-sm" style="height:28px;" data-proj-zip="${p.id}">⬇️ 整包 .zip</button>
              <button class="btn btn-primary btn-sm" style="height:28px;margin-left:auto;" data-proj-launch="${p.id}">进入创作 →</button>
            </div>
          </div>
        </article>`;
      }).join('')}
    </div>

    <!-- Lower Sub-Tabs: Cross-Modal Kanban / Project Spec / Channel Review -->
    <div class="tabs">
      <button class="tab ${state.projViewTab === 'kanban' ? 'active' : ''}" data-ptab="kanban">跨模态任务看板 <span class="tab-cnt">${filteredTasks.length}</span></button>
      <button class="tab ${state.projViewTab === 'spec' ? 'active' : ''}" data-ptab="spec">项目设定锁 (Spec · ${focusProj.name})</button>
      <button class="tab ${state.projViewTab === 'channels' ? 'active' : ''}" data-ptab="channels">渠道运营与复盘 <span class="tab-cnt">${(focusProj.channels || []).length}</span></button>
    </div>

    ${lowerSection}
  </div>`;
};

window.CS.views.bindProjectsBoard = function bindProjectsBoard(stage) {
  const { $, DATA, state, render, go, showToast, openDriveTreeDialog, openMultimodalInspector } = window.CS;

  const newBtn = $('projNewBtn');
  if (newBtn) newBtn.addEventListener('click', window.CS.views.openNewProjectDialog);
  const drvBtn = $('projDriveTreeBtn');
  if (drvBtn) drvBtn.addEventListener('click', openDriveTreeDialog);
  const sbBtn = $('projSwitchSandboxBtn');
  if (sbBtn) sbBtn.addEventListener('click', () => {
    state.activeSpace = 'sandbox';
    showToast('已切换至 ⚡ 自由草稿模式（默认存 Drive/01_Quick_Drafts），可随时单开 4 大场景');
    go({ mode: 'main', route: 'studio-image' });
  });

  stage.querySelectorAll('[data-select-proj]').forEach((card) => {
    card.addEventListener('click', () => {
      state.activeSpace = card.dataset.selectProj;
      state.projFilterId = card.dataset.selectProj;
      const p = DATA.projects.find((x) => x.id === state.activeSpace);
      showToast(`已切换顶栏项目上下文为「${p ? p.name : ''}」`);
      render();
    });
  });

  stage.querySelectorAll('[data-proj-space]').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeSpace = b.dataset.projSpace;
      go({ mode: 'main', route: 'space', spaceScope: 'current', spaceModality: '全部' });
    });
  });

  stage.querySelectorAll('[data-proj-zip]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = DATA.projects.find((x) => x.id === b.dataset.projZip);
      if (p) {
        const items = DATA.spaceItems.filter((x) => x.spaceId === p.id);
        window.CS.downloadArtifactLocal({
          id: p.id, title: `${p.name}_项目整包交付`, ver: 'bundle', spaceId: p.id, spaceName: p.name, driveSubfolder: 'ALL',
          sha: 'zip_stream_verified_' + p.id, formats: [{ key: 'zip', label: `整包 ${items.length} 项跨模态资产 (.zip)`, ext: 'zip' }],
          lineage: { studio: 'Project Full Export', items: items.map((i) => ({ id: i.id, title: i.title, subfolder: i.driveSubfolder })) },
        }, 'zip');
      }
    });
  });

  stage.querySelectorAll('[data-proj-launch]').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeSpace = b.dataset.projLaunch;
      go({ mode: 'main', route: 'studio-image' });
    });
  });

  stage.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => { state.projViewTab = b.dataset.ptab; render(); }));
  stage.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { state.projFilterId = b.dataset.pf; render(); }));

  // Click any Kanban task card -> Mount project context + jump directly to matching Studio!
  stage.querySelectorAll('[data-open-task]').forEach((card) => {
    card.addEventListener('click', () => {
      const t = DATA.tasks.find((x) => x.id === card.dataset.openTask);
      if (!t) return;
      state.activeSpace = t.projId;
      state.projFilterId = t.projId;
      const routeMap = { image: 'studio-image', video: 'studio-video', doc: 'studio-doc', game3d: 'studio-game3d', space: 'space' };
      const target = routeMap[t.studio] || 'studio-image';
      showToast(`已挂载项目上下文并拉起任务：${t.title}`);
      go({ mode: 'main', route: target });
    });
  });

  // Cycle Frame.io review state & advance Kanban stage live
  stage.querySelectorAll('[data-cycle-review]').forEach((b) => {
    b.addEventListener('click', () => {
      const t = DATA.tasks.find((x) => x.id === b.dataset.cycleReview);
      if (!t) return;
      const order = ['in_review', 'changes_requested', 'approved'];
      t.review = order[(order.indexOf(t.review) + 1) % order.length];
      showToast(`已更新审阅状态：${t.review === 'approved' ? '已通过' : t.review === 'changes_requested' ? '需修改' : 'Frame.io 审阅中'}`);
      render();
    });
  });
  stage.querySelectorAll('[data-advance-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const [tid, nextSt] = b.dataset.advanceTask.split(':');
      const t = DATA.tasks.find((x) => x.id === tid);
      if (t) {
        t.stage = nextSt;
        if (nextSt === 'done') t.review = 'approved';
        showToast(`任务「${t.title}」已推进至下一阶段`);
        render();
      }
    });
  });
  const newTaskBtn = $('kanbanNewTaskBtn');
  if (newTaskBtn) {
    newTaskBtn.addEventListener('click', () => {
      const { openDialog, closeDialog } = window.CS;
      openDialog({
        title: '新建跨模态看板任务',
        body: `
          <div class="field"><label>任务标题</label><input class="input" id="ntTitle" style="width:100%;" placeholder="例如：角色新皮肤三视图与 3D 绑骨" value="新角色皮肤定妆与 4×4 刀光特效"></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="field"><label>所属项目</label><select class="select" id="ntProj" style="width:100%;">${DATA.projects.map((p) => `<option value="${p.id}" ${p.id === state.activeSpace ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>
            <div class="field"><label>目标自由创作台</label><select class="select" id="ntStage" style="width:100%;"><option value="image">🖼️ 图像合成 (待生图)</option><option value="video">🎬 视频剪辑</option><option value="doc">📑 文档与排版</option><option value="game3d">🧊 游戏 3D 与特效</option></select></div>
          </div>`,
        foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button><button class="btn btn-primary btn-sm" id="ntSaveBtn">加入看板</button>`,
      });
      $('ntSaveBtn').addEventListener('click', () => {
        const st = $('ntStage').value;
        DATA.tasks.unshift({
          id: 't_' + Date.now(), projId: $('ntProj').value, title: $('ntTitle').value.trim() || '新建跨模态任务',
          stage: st, priority: 'high', studio: st, ver: 'v1', review: 'in_review',
          notes: '新建任务 · 点击直达对应创作场景', img: st === 'game3d' ? 'assets/pose.png' : 'assets/rain.png', assetId: 'sp_valk_img1',
        });
        closeDialog();
        showToast('已创建新任务并加入跨模态看板');
        render();
      });
    });
  }

  stage.querySelectorAll('[data-inspect-item]').forEach((el) => el.addEventListener('click', () => openMultimodalInspector(el.dataset.inspectItem)));
  const sji = $('specJumpImageBtn');
  if (sji) sji.addEventListener('click', () => go({ mode: 'main', route: 'studio-image' }));
  stage.querySelectorAll('[data-follow-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const pid = state.projFilterId === 'all' ? DATA.projects[0].id : state.projFilterId;
      DATA.tasks.unshift({
        id: 't_rev_' + Date.now(), projId: pid, title: `复盘迭代 · ${b.dataset.followTask}`,
        stage: 'image', priority: 'high', studio: 'image', ver: 'vNext', review: 'in_review',
        notes: '由渠道复盘指标自动回流创建', img: 'assets/rain.png', assetId: 'sp_valk_img1',
      });
      state.projViewTab = 'kanban';
      showToast('已将复盘问题转化为下期看板任务');
      render();
    });
  });
};
