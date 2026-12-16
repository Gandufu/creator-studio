window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.openFolderPickerDialog = function openFolderPickerDialog() {
  const { $, DATA, openDialog, closeDialog, showToast, render } = window.CS;
  const dc = DATA.driveConfig;
  let mode = 'select';
  let pickedId = dc.folderId;

  function draw() {
    let inner = '';
    if (mode === 'select') {
      inner = dc.availableFolders.map((f) => `<button class="folder-row ${f.id === pickedId ? 'picked' : ''}" data-pick-f="${f.id}">
        <span>${f.name}</span><span>${f.id === pickedId ? '✓' : ''}</span>
      </button>`).join('');
    } else if (mode === 'create') {
      inner = `<div class="field"><label>新建云端文件夹名称</label><input class="input" id="newFolderName" style="width:100%;" placeholder="例如：Creator Studio / 2026-Q4"></div>`;
    } else {
      inner = `<div class="field"><label>已有 Google Drive 文件夹编号</label><input class="input mono" id="manualFolderId" style="width:100%;" placeholder="粘贴文件夹 ID"></div>`;
    }

    openDialog({
      title: '选择 Google Drive 交付目录',
      body: `
        <div class="tabs" style="margin-bottom:14px;">
          <button class="tab ${mode === 'select' ? 'active' : ''}" data-fmode="select">可用文件夹</button>
          <button class="tab ${mode === 'create' ? 'active' : ''}" data-fmode="create">新建文件夹</button>
          <button class="tab ${mode === 'manual' ? 'active' : ''}" data-fmode="manual">输入编号</button>
        </div>
        ${inner}`,
      foot: `<div class="modal-foot-right">
        <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
        <button class="btn btn-primary btn-sm" id="confirmFolderBtn">${mode === 'create' ? '在云盘创建并使用' : '确认使用此目录'}</button>
      </div>`,
    });

    $('dialogBody').querySelectorAll('[data-fmode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.fmode; draw(); }));
    $('dialogBody').querySelectorAll('[data-pick-f]').forEach((b) => b.addEventListener('click', () => { pickedId = b.dataset.pickF; draw(); }));
    $('confirmFolderBtn').addEventListener('click', () => {
      if (mode === 'select') {
        const hit = dc.availableFolders.find((f) => f.id === pickedId);
        if (hit) { dc.folderId = hit.id; dc.folderName = hit.name; }
      } else if (mode === 'create') {
        const name = $('newFolderName').value.trim();
        if (!name) return showToast('请输入文件夹名称');
        const id = '1New_' + Date.now();
        dc.availableFolders.unshift({ id, name });
        dc.folderId = id; dc.folderName = name;
      } else {
        const id = $('manualFolderId').value.trim();
        if (!id) return showToast('请输入文件夹编号');
        dc.folderId = id; dc.folderName = `指定目录 (${id})`;
      }
      closeDialog();
      showToast(`已将交付目录切换为「${dc.folderName}」`);
      render();
    });
  }
  draw();
};

window.CS.views.renderSetDrive = function renderSetDrive() {
  const { DATA, state, ICONS, paginate, renderPagination } = window.CS;
  const dc = DATA.driveConfig;
  const filtered = DATA.driveQueue.filter((q) => {
    if (state.driveStatusFilter !== 'all' && q.status !== state.driveStatusFilter) return false;
    if (state.driveQuery && !q.filename.toLowerCase().includes(state.driveQuery.toLowerCase())) return false;
    return true;
  });
  const pg = paginate(filtered, state.drivePage, state.drivePageSize);

  return `<div class="page-medium">
    <span class="spec-tag" style="top:8px;right:30px;">.page-medium 1020px · 3 步连接进度 + OAuth + 3-Tab目录 + 真实分页队列</span>
    <div class="page-head">
      <div><h1 class="page-title">云盘交付 (Google Drive)</h1><p class="page-sub">配置 Google OAuth 应用、绑定目标目录并追踪原件 SHA-256 校验回执。</p></div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-secondary btn-sm" onclick="CS.showToast('已刷新 Google Drive 授权与队列状态')">刷新</button>
        <button class="btn btn-primary btn-sm" data-go-route="assets">去素材库选择原件 →</button>
      </div>
    </div>

    <!-- Visual 3-Step Setup Progress -->
    <div class="stepper">
      <div class="step-item ${dc.configured ? 'done' : ''}"><div class="step-num">${dc.configured ? '✓' : '1'}</div><div><b>Google 应用配置</b><small>${dc.configured ? 'OAuth 凭据已加密保存' : '待填写客户端 ID 与密钥'}</small></div></div>
      <div class="step-item ${dc.authorized ? 'done' : ''}"><div class="step-num">${dc.authorized ? '✓' : '2'}</div><div><b>账号授权 (PKCE)</b><small>${dc.authorized ? dc.email : '待连接个人 Google 账号'}</small></div></div>
      <div class="step-item ${dc.authorized && dc.folderName ? 'done' : ''}"><div class="step-num">${dc.authorized && dc.folderName ? '✓' : '3'}</div><div><b>交付目录就绪</b><small>${dc.authorized ? dc.folderName : '授权后选择目录'}</small></div></div>
    </div>

    <div class="two-col-cards">
      <section class="card">
        <div class="card-title">
          <span>Google 应用配置 (OAuth)</span>
          <span class="badge ${dc.configured ? 'ok' : ''}">${dc.configured ? '已配置' : '未配置'}</span>
        </div>
        <div class="field">
          <label>回调地址</label>
          <div class="field-inline">
            <input class="input mono" readonly value="${dc.callback}" style="font-size:12px;">
            <button class="btn btn-secondary btn-sm" onclick="CS.showToast('已复制 OAuth 回调地址')">复制</button>
          </div>
        </div>
        <div class="field">
          <label>客户端 ID</label>
          <input class="input" id="gClientId" style="width:100%;" value="${dc.clientId}">
        </div>
        <div class="field">
          <label>客户端密钥</label>
          <input class="input" id="gClientSecret" type="password" style="width:100%;" placeholder="${dc.configured ? '已加密，留空保留' : '输入客户端密钥'}">
        </div>
        <label class="check-row">
          <input type="checkbox" id="gReaderLogin" ${dc.readerGoogleLogin ? 'checked' : ''}>
          <span>允许灵感馆读者使用 Google 登录</span>
        </label>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:12px;">
          <a class="link-quiet" href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">Google 控制台 ↗</a>
          <button class="btn btn-secondary btn-sm" id="saveGoogleAppBtn">保存配置</button>
        </div>
      </section>

      <section class="card">
        <div class="card-title">
          <span>Google Drive 连接与目录</span>
          <span class="badge ${dc.authorized ? 'ok' : 'warn'}"><span class="badge-dot"></span>${dc.authorized ? '已保存授权' : '未授权'}</span>
        </div>
        ${dc.authorized ? `
          <div class="setting-row" style="padding-top:4px;">
            <div><b>${dc.email}</b><small>已授权 drive.file · 系统凭据库安全保存</small></div>
            <button class="btn btn-ghost btn-sm btn-danger" id="disconnectDriveBtn">断开连接</button>
          </div>
          <div class="setting-row">
            <div><b>交付目录</b><small>${dc.folderName}</small></div>
            <button class="btn btn-secondary btn-sm" id="openFolderPickerBtn">更换文件夹</button>
          </div>
          <div class="setting-row">
            <div><b>新成图自动同步</b><small>${dc.automatic ? '已开启：回存成图自动上传至上方目录' : '已关闭：仅人工确认后上传'}</small></div>
            <button class="btn btn-secondary btn-sm" id="toggleAutoSyncBtn">${dc.automatic ? '关闭自动同步' : '开启自动同步'}</button>
          </div>
        ` : `
          <div style="padding:26px 0;display:flex;flex-direction:column;gap:12px;">
            <div style="font-size:13px;color:var(--text-muted);">连接个人 Google 账号后，可选择交付目录并将选定素材原件直传至 Google Drive。</div>
            <button class="btn btn-primary" id="connectDriveBtn" ${dc.configured ? '' : 'disabled'}>连接 Google 云盘</button>
          </div>
        `}
      </section>
    </div>

    <div class="toolbar" style="margin-top:8px;">
      <h2 class="section-title" style="margin-right:auto;">交付队列 <span class="page-count">${pg.total}</span></h2>
      <div class="search-wrap" style="width:210px;">${ICONS.search}<input class="input" id="driveSearch" placeholder="按文件名筛选…" value="${state.driveQuery}"></div>
      <select class="select" id="driveStatusSel" aria-label="交付状态" style="height:31px;">
        <option value="all">全部状态</option>
        ${Object.entries(DATA.driveStatusMap).map(([k, [lbl]]) => `<option value="${k}" ${state.driveStatusFilter === k ? 'selected' : ''}>${lbl}</option>`).join('')}
      </select>
    </div>

    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>原件</th><th>目标文件夹</th><th>状态</th><th>尝试</th><th>进度与核验</th><th>登记时间</th><th>操作</th></tr></thead>
      <tbody>
        ${pg.items.length ? pg.items.map((r) => {
          const [stText, stCls] = DATA.driveStatusMap[r.status] || [r.status, ''];
          const actHtml = r.status === 'synced'
            ? `<button class="btn btn-ghost btn-sm" onclick="CS.showToast('正在打开 Google Drive 云端原件')">查看文件 ↗</button>`
            : r.status === 'uploading'
              ? '<span class="muted">上传中</span>'
              : ['queued', 'retry'].includes(r.status)
                ? `<button class="btn btn-ghost btn-sm" data-dq-cancel="${r.id}">取消</button>`
                : `<button class="btn btn-secondary btn-sm" data-dq-retry="${r.id}">重试</button>`;
          return `<tr>
            <td><button class="link-quiet" style="color:var(--text-primary);font-weight:550;" data-open-asset="${r.assetId}">${r.filename}</button></td>
            <td class="sec-text">${r.folder}</td>
            <td><span class="badge ${stCls}">${stText}</span></td>
            <td class="num">${r.attempts}</td>
            <td class="muted" style="font-size:12px;">${r.msg}</td>
            <td class="num muted">${r.created}</td>
            <td>${actHtml}</td>
          </tr>`;
        }).join('') : `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-muted);">暂无匹配的交付记录</td></tr>`}
      </tbody>
    </table></div>

    ${renderPagination({ id: 'driveQ', ...pg, sizes: [6, 12, 24] })}
  </div>`;
};

window.CS.views.bindSetDrive = function bindSetDrive(stage) {
  const { $, DATA, state, render, showToast, openDialog, closeDialog, bindPagination } = window.CS;
  const saveBtn = $('saveGoogleAppBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      DATA.driveConfig.clientId = $('gClientId').value.trim();
      DATA.driveConfig.readerGoogleLogin = $('gReaderLogin').checked;
      DATA.driveConfig.configured = Boolean(DATA.driveConfig.clientId);
      showToast('Google 应用配置已保存');
      render();
    });
  }
  const fpBtn = $('openFolderPickerBtn');
  if (fpBtn) fpBtn.addEventListener('click', window.CS.views.openFolderPickerDialog);
  const autoBtn = $('toggleAutoSyncBtn');
  if (autoBtn) {
    autoBtn.addEventListener('click', () => {
      if (DATA.driveConfig.automatic) {
        DATA.driveConfig.automatic = false;
        showToast('已关闭新成图自动同步');
        render();
      } else {
        openDialog({
          title: '开启新成图自动同步？',
          body: `<p style="font-size:13px;color:var(--text-secondary);">允许将今后回存的生成成图自动上传至「<b>${DATA.driveConfig.folderName}</b>」？随时可关闭。</p>`,
          foot: `<div class="modal-foot-right">
            <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
            <button class="btn btn-primary btn-sm" id="confirmAutoSyncBtn">确认开启</button>
          </div>`,
        });
        $('confirmAutoSyncBtn').addEventListener('click', () => {
          DATA.driveConfig.automatic = true;
          closeDialog();
          showToast('已开启新成图自动同步');
          render();
        });
      }
    });
  }
  const discBtn = $('disconnectDriveBtn');
  if (discBtn) {
    discBtn.addEventListener('click', () => {
      openDialog({
        title: '断开本机 Google 云盘连接？',
        body: '<p style="font-size:13px;color:var(--text-secondary);">将移除本机保存的云盘授权并停止排队任务，已上传云端文件保留。</p>',
        foot: `<div class="modal-foot-right">
          <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
          <button class="btn btn-primary btn-sm" id="confirmDiscDriveBtn">确认断开</button>
        </div>`,
      });
      $('confirmDiscDriveBtn').addEventListener('click', () => {
        DATA.driveConfig.authorized = false;
        DATA.driveConfig.automatic = false;
        closeDialog();
        showToast('已断开本机 Google 云盘连接');
        render();
      });
    });
  }
  const connBtn = $('connectDriveBtn');
  if (connBtn) {
    connBtn.addEventListener('click', () => {
      DATA.driveConfig.authorized = true;
      showToast(`已通过 OAuth PKCE 连接 ${DATA.driveConfig.email}`);
      render();
    });
  }
  const driveSearch = $('driveSearch');
  if (driveSearch) {
    driveSearch.addEventListener('input', (e) => {
      state.driveQuery = e.target.value;
      state.drivePage = 1;
      const pos = e.target.selectionStart;
      render();
      const next = $('driveSearch');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
  const driveStatusSel = $('driveStatusSel');
  if (driveStatusSel) driveStatusSel.addEventListener('change', (e) => { state.driveStatusFilter = e.target.value; state.drivePage = 1; render(); });
  stage.querySelectorAll('[data-dq-cancel]').forEach((b) => {
    b.addEventListener('click', () => {
      const r = DATA.driveQueue.find((x) => x.id === b.dataset.dqCancel);
      if (r) { r.status = 'cancelled'; r.msg = '已手动取消'; showToast('已取消该交付任务'); render(); }
    });
  });
  stage.querySelectorAll('[data-dq-retry]').forEach((b) => {
    b.addEventListener('click', () => {
      const r = DATA.driveQueue.find((x) => x.id === b.dataset.dqRetry);
      if (r) { r.status = 'synced'; r.attempts += 1; r.msg = '云端已校验 · SHA-256 一致'; showToast('重新校验并同步成功'); render(); }
    });
  });
  bindPagination(stage, 'driveQ', {
    onPage: (p) => { state.drivePage = p; render(); },
    onPageSize: (s) => { state.drivePageSize = s; state.drivePage = 1; render(); },
  });
};
