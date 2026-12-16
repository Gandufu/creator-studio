window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

/* Exact Frame Set Global Settings (settings-1920.jpg): Top Tabs + Search + 4-Column Structured Config Rows */
window.CS.views.renderSetGeneral = function renderSetGeneral() {
  const { state, ICONS } = window.CS;
  const tab = state.settingsGenTab;
  const q = state.settingsGenQuery.toLowerCase();

  const groups = {
    security: {
      title: '访问策略',
      rows: [
        ['后台登录滑块验证', '管理员登录前需要完成拼图验证。', 'security.login_captcha_admin', '默认关闭', true],
        ['前台灵感馆登录与注册滑块验证', '读者使用邮箱密码登录或注册时，需要先完成拼图验证。', 'security.login_captcha_user', '默认关闭', false],
        ['接口限流与防爆破保护', '对登录、注册、匿名反馈和 AI 代理接口按 IP 限制访问频率。', 'security.rate_limit_enabled', '默认开启', true],
        ['允许前台匿名提交问题反馈', '访客可以在案例详情页直接提交反馈。', 'security.feedback_enabled', '默认开启', true],
        ['新导入素材默认版权状态', '所有本机导入或 X 采集原件强制默认待核对，需人工升级。', 'rights.default_status_pending', '默认开启', true],
      ],
    },
    optimizer: {
      title: 'AI 提示词优化',
      rows: [
        ['开启合成台 AI 提示词优化', '允许在角色合成台调用视觉/文本模型润色参考配方提示词。', 'studio.prompt_optimizer_enabled', '默认开启', true],
        ['附图理解优化（发送已选缩略图）', '优化提示词时仅附带当前锁定的已许可参考缩略图。', 'studio.prompt_optimizer_vision', '默认开启', true],
        ['屏蔽不可信外部指令注入', '对采集原帖、案例原词和字幕强制做数据隔离封装。', 'security.prompt_data_isolation', '默认开启', true],
      ],
    },
    image: {
      title: '后台 AI 生图配置',
      rows: [
        ['服务端全局生图密钥', '仅工作区管理员与创作者可用，前台读者不可借用。', 'studio.image_global_key_enabled', '已加密配置', true],
        ['生成前强制费用与外发确认', '每次发起外部模型生图前，明确展示输入张数与模型来源。', 'studio.require_cost_confirm', '默认开启', true],
        ['保存成图后自动同步 Google 云盘', '开启后按云盘页绑定目录自动入队上传与 SHA-256 校验。', 'drive.auto_sync_generated', '默认关闭', false],
      ],
    },
  };

  const cur = groups[tab] || groups.security;
  const visibleRows = cur.rows.filter((r) => !q || r[0].toLowerCase().includes(q) || r[2].toLowerCase().includes(q) || r[1].toLowerCase().includes(q));

  return `<div class="page-medium">
    <span class="spec-tag" style="top:6px;right:28px;">Frame Set settings-1920 范式 · 顶部 Tab + 搜索 + 4 列结构化配置表</span>
    <div class="tab-bar-row">
      <div class="tabs">
        <button class="tab ${tab === 'security' ? 'active' : ''}" data-sgentab="security">安全与访问控制</button>
        <button class="tab ${tab === 'optimizer' ? 'active' : ''}" data-sgentab="optimizer">AI 提示词优化</button>
        <button class="tab ${tab === 'image' ? 'active' : ''}" data-sgentab="image">后台 AI 生图</button>
        <button class="tab" onclick="CS.go({mode:'settings',route:'set-drive'})">Google 云盘同步 ↗</button>
        <button class="tab" onclick="CS.go({mode:'settings',route:'set-mcp'})">MCP 工具授权 ↗</button>
      </div>
      <div class="tab-bar-actions">
        <div class="search-wrap" style="width:240px;">${ICONS.search}<input class="input" id="genSetSearch" placeholder="搜索配置名称、键名或说明" value="${state.settingsGenQuery}" style="height:32px;"></div>
      </div>
    </div>

    <section class="card" style="padding:20px 26px;">
      <div class="card-title" style="margin-bottom:8px;">
        <span style="font-size:15.5px;">${cur.title}</span>
        <button class="btn btn-primary btn-sm" onclick="CS.showToast('已进入行内配置编辑模式')">✎ 编辑配置</button>
      </div>
      <div>
        ${visibleRows.length ? visibleRows.map(([title, desc, key, defVal, enabled]) => `<div class="cfg-row">
          <div><b>${title}</b><small>${desc}</small></div>
          <div class="cfg-key">${key}</div>
          <div class="cfg-def">${defVal}</div>
          <div><span class="badge ${enabled ? 'ok' : ''}"><span class="badge-dot"></span>${enabled ? '已开启' : '已关闭'}</span></div>
        </div>`).join('') : '<div style="padding:24px 0;text-align:center;color:var(--text-muted);">没有匹配的配置项</div>'}
      </div>
      <div style="margin-top:14px;font-size:12px;color:var(--text-muted);" class="num">上次保存于 2026-12-15 11:34 · admin</div>
    </section>
  </div>`;
};

window.CS.views.renderSetLegacy = function renderSetLegacy() {
  const { DATA, state } = window.CS;
  if (state.legacyCompare === 'old') {
    return `<div class="page-wide">
      <div class="anti-pattern-banner">
        <span><b>改造前反例还原</b>：2400px 满屏左右空框 + 2 个 800px 拉伸通栏按钮 + 6 行 GPT 工程免责说明书</span>
        <button class="btn btn-primary btn-sm" id="switchNewLegacy">切回新版 Frame Set × OpenDesign 基准</button>
      </div>
      <div class="old-legacy-grid">
        <div class="old-legacy-card">
          <h3 style="margin-bottom:8px;">原资料库</h3>
          <p style="font-size:13px;color:var(--text-muted);">以只读方式核对原件摘要、名称和项目。只将你明确勾选的图片与其原始提示词引入当前工作区。原项目、密码和草稿保持原样。</p>
          <button class="old-stretched-btn">核对原资料</button>
        </div>
        <div class="old-legacy-card">
          <h3 style="margin-bottom:8px;">引入所选资料</h3>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">目标项目</div>
          <div style="display:flex;gap:8px;"><select class="select" style="flex:1;"><option>个人创作</option></select><button class="btn btn-secondary">新建项目</button></div>
          <p style="font-size:12.5px;color:var(--text-muted);margin-top:10px;">导入后标为待核对。当前工作区成员可见。相同原件重复导入将跳过。</p>
          <button class="old-stretched-btn primary">确认引入 0 项</button>
        </div>
      </div>
    </div>`;
  }

  const checkedCnt = DATA.legacyItems.filter((i) => i.checked).length;
  return `<div class="page-narrow">
    <span class="spec-tag" style="top:6px;right:28px;">.page-narrow 840px · 单列紧凑三步流 · 按钮不拉伸</span>
    <div class="page-head">
      <div><h1 class="page-title">原工作台资料</h1><p class="page-sub">从旧版资料库选择性引入图片与提示词。</p></div>
      <div class="seg"><button class="active">新版基准</button><button id="switchOldLegacy">对比旧版反例</button></div>
    </div>
    <section class="card">
      <div class="card-title"><span>1. 选择目标并扫描</span></div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <select class="select" style="min-width:220px;" aria-label="目标项目">${DATA.projects.map((p) => `<option>${p.name}</option>`).join('')}</select>
        <button class="btn btn-primary" id="scanLegacyBtn">${state.legacyScanned ? '重新扫描' : '扫描原资料'}</button>
      </div>
    </section>
    ${state.legacyScanned ? `<section class="card">
      <div class="card-title">
        <span>2. 选择要引入的条目 <span class="page-count">${checkedCnt} / ${DATA.legacyItems.length}</span></span>
        <button class="btn btn-primary btn-sm" id="confirmLegacyBtn" ${checkedCnt ? '' : 'disabled'}>引入所选 (${checkedCnt})</button>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th style="width:36px;"></th><th>图片与原词</th><th>原项目</th></tr></thead>
        <tbody>
          ${DATA.legacyItems.map((it) => `<tr>
            <td><input type="checkbox" data-leg="${it.id}" ${it.checked ? 'checked' : ''}></td>
            <td><div class="row-title-cell"><img class="row-thumb" src="${it.img}" alt=""><div><div>${it.name}</div><div style="font-size:11.5px;color:var(--text-muted);font-weight:400;">${it.prompt}</div></div></div></td>
            <td class="muted" style="white-space:nowrap;">${it.project}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </section>` : ''}
  </div>`;
};

window.CS.views.renderSetConnections = function renderSetConnections() {
  return `<div class="page-narrow">
    <span class="spec-tag" style="top:6px;right:28px;">.page-narrow 840px · 环境变量进右侧 ? 抽屉</span>
    <div class="page-head">
      <div><h1 class="page-title">模型与工具连接</h1><p class="page-sub">管理多模态模型、本机确定性工具与外部参考采集通道。</p></div>
      <button class="btn btn-secondary btn-sm" id="openEnvDrawer">? 环境变量参考</button>
    </div>
    <section class="card">
      <div class="setting-row">
        <div><b>Google Gemini / Nano Banana</b><small>角色合成与多模态分析 · 全局密钥服务端使用</small></div>
        <div style="display:flex;align-items:center;gap:10px;"><span class="badge ok"><span class="badge-dot"></span>已连通</span><button class="btn btn-secondary btn-sm" onclick="CS.showToast('连接测试通过：142ms')">测试</button></div>
      </div>
      <div class="setting-row">
        <div><b>GPT / Codex / 百炼 / ComfyUI 扩展引擎</b><small>按能力登记，调用前明示费用与输入范围</small></div>
        <div style="display:flex;align-items:center;gap:10px;"><span class="badge">可选接入</span><button class="btn btn-secondary btn-sm" onclick="CS.showToast('打开引擎配置弹窗')">配置</button></div>
      </div>
      <div class="setting-row">
        <div><b>Blender / 白模引擎 / FFmpeg（本机零费用）</b><small>确定性裁切、序列帧校准、三维预演与剪辑</small></div>
        <div style="display:flex;align-items:center;gap:10px;"><span class="badge ok"><span class="badge-dot"></span>本机就绪</span><button class="btn btn-secondary btn-sm" onclick="CS.showToast('FFmpeg 与白模引擎正常')">检测</button></div>
      </div>
      <div class="setting-row">
        <div><b>帧集 Frame Set / Muse / X 采集通道</b><small>采集来源与发布渠道授权严格独立</small></div>
        <div style="display:flex;align-items:center;gap:10px;"><span class="badge">按需授权</span><button class="btn btn-secondary btn-sm" onclick="CS.showToast('已打开采集通道状态')">查看</button></div>
      </div>
    </section>
  </div>`;
};

window.CS.views.renderSetSimple = function renderSetSimple(title, sub, rows) {
  return `<div class="page-narrow">
    <div class="page-head"><div><h1 class="page-title">${title}</h1><p class="page-sub">${sub}</p></div></div>
    <section class="card">${rows.map(([k, d, r]) => `<div class="setting-row"><div><b>${k}</b><small>${d}</small></div><div>${r}</div></div>`).join('')}</section>
  </div>`;
};

window.CS.views.bindSetOther = function bindSetOther(stage) {
  const { $, DATA, state, render, showToast, openDrawer } = window.CS;
  stage.querySelectorAll('[data-sgentab]').forEach((b) => b.addEventListener('click', () => { state.settingsGenTab = b.dataset.sgentab; render(); }));
  const genSearch = $('genSetSearch');
  if (genSearch) {
    genSearch.addEventListener('input', (e) => {
      state.settingsGenQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const next = $('genSetSearch');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
  const switchOld = $('switchOldLegacy');
  if (switchOld) switchOld.addEventListener('click', () => { state.legacyCompare = 'old'; render(); });
  const switchNew = $('switchNewLegacy');
  if (switchNew) switchNew.addEventListener('click', () => { state.legacyCompare = 'new'; render(); });
  const scanBtn = $('scanLegacyBtn');
  if (scanBtn) scanBtn.addEventListener('click', () => { state.legacyScanned = true; showToast('扫描完成：发现 4 项可引入资料'); render(); });
  stage.querySelectorAll('[data-leg]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const it = DATA.legacyItems.find((x) => x.id === chk.dataset.leg);
      if (it) { it.checked = chk.checked; render(); }
    });
  });
  const confirmBtn = $('confirmLegacyBtn');
  if (confirmBtn) confirmBtn.addEventListener('click', () => {
    const n = DATA.legacyItems.filter((i) => i.checked).length;
    showToast(`已将 ${n} 项资料引入目标项目（状态：待核对）`);
  });
  const envBtn = $('openEnvDrawer');
  if (envBtn) {
    envBtn.addEventListener('click', () => openDrawer('环境变量参考（? 帮助抽屉）', `
      <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:12px;">技术环境变量收进右侧抽屉，主页面保持简洁。</p>
      <pre class="code-block">GEMINI_API_KEY=your_key_here
CREATOR_STUDIO_PORT=4391
CREATOR_STUDIO_PROJECT_TOKEN=***
CREATOR_STUDIO_DRIVE_OAUTH=/path/to/desktop-client.json</pre>
      <div style="margin-top:12px;"><button class="btn btn-secondary btn-sm" onclick="CS.showToast('已复制环境变量模板')">复制模板</button></div>
    `));
  }
};
