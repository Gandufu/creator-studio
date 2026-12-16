window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.openCreateGrantV5Dialog = function openCreateGrantV5Dialog() {
  const { $, DATA, openDialog, render, showToast } = window.CS;
  openDialog({
    title: '签发 MCP v3 分级授权令牌',
    body: `
      <div class="field"><label>外部 Agent 用途</label><input class="input" id="ngName" style="width:100%;" value="Cursor / Claude Code 游戏资产编排"></div>
      <div style="display:grid;grid-template-columns:1fr 110px;gap:10px;">
        <div class="field"><label>绑定项目空间</label><select class="select" id="ngProj" style="width:100%;">${DATA.projects.map((p) => `<option value="${p.name}">${p.name}</option>`).join('')}</select></div>
        <div class="field"><label>有效天数</label><input class="input num" id="ngDays" type="number" min="1" max="90" value="14" style="width:100%;"></div>
      </div>
      <div class="field"><label>空间访问范围</label>
        <select class="select" id="ngScope" style="width:100%;">
          <option value="全局只读 + 项目写入">全局公共库只读 + 当前项目读写（推荐）</option>
          <option value="单项目 + 白名单下载">单项目读写 + 本地白名单目录直下</option>
          <option value="单项目最小权限">仅单项目只读与提案</option>
        </select>
      </div>
      <div style="padding:10px 12px;border-radius:9px;background:var(--bg-subtle);border:1px solid var(--border-default);display:grid;gap:6px;margin-bottom:8px;">
        <b style="font-size:12px;">分级执行与防烧钱闸门</b>
        <label class="check-row" style="margin:0;"><input type="checkbox" id="ngLocal" checked><span><b>Tier 1 · 允许本地确定性零费用工具</b>（6端编译/FFmpeg/Blender/白名单下载）</span></label>
        <label class="check-row" style="margin:0;"><input type="checkbox" id="ngPaid"><span><b>Tier 2 · 允许在日预算内自动调用付费云模型</b>（不勾则默认强制走人工待审提案）</span></label>
        <div style="display:flex;align-items:center;gap:8px;padding-left:22px;">
          <span style="font-size:12px;color:var(--text-muted);">每日预算硬顶 (USD)：</span>
          <input class="input num" id="ngBudget" type="number" min="0" max="200" value="10" style="width:88px;height:28px;">
        </div>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);">Tier 3（版权升级 / 公开入馆 / 平台发布 / 断开云盘）永久锁定为网页人工确认，不向 MCP 开放。</div>`,
    foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
      <button class="btn btn-primary btn-sm" id="submitGrantV5Btn">创建并展示一次性令牌</button>`,
  });

  $('submitGrantV5Btn').addEventListener('click', () => {
    const name = $('ngName').value.trim() || '外部 Agent';
    const project = $('ngProj').value;
    const paid = $('ngPaid').checked;
    const budget = paid ? `$${Number($('ngBudget').value || 10).toFixed(2)}` : '$0 (仅提案)';
    const exp = new Date(Date.now() + Number($('ngDays').value || 14) * 86400000).toISOString().slice(0, 10);
    DATA.mcpGrants.unshift({
      id: 'g_' + Date.now(), name, project, scopeMode: $('ngScope').value,
      caseText: true, previews: true, sourceText: true, propose: true, ingest: true,
      localExec: $('ngLocal').checked, paidExec: paid, dailyBudget: budget, usedToday: '$0.00',
      expires: exp, lastUsed: '刚刚签发', revoked: false,
    });
    render();
    const token = 'cs_v3_9f2a8c4d1e7b0356a81c49d20f3e6a1b9c7d5e8f';
    const envRaw = `CREATOR_STUDIO_PROJECT_TOKEN=${token}\nSTUDIO_HTTP_PORT=4391\n`;
    let shown = false;
    openDialog({
      title: `一次性保存令牌 · ${name}`,
      body: `
        <p style="font-size:12.5px;color:var(--status-warn);margin-bottom:10px;">此令牌仅展示一次，关闭弹窗后永不再明文显示。</p>
        <div class="field-inline" style="margin-bottom:12px;">
          <input class="input mono" id="tkRevealInp" type="password" readonly value="${token}">
          <button class="btn btn-secondary btn-sm" id="tkRevealToggle">显示</button>
          <button class="btn btn-secondary btn-sm" onclick="CS.showToast('已复制令牌')">复制</button>
        </div>
        <pre class="code-block" id="tkEnvBox">CREATOR_STUDIO_PROJECT_TOKEN=cs_v3_••••••••••••••••••••••••••••\nSTUDIO_HTTP_PORT=4391</pre>`,
      foot: `<button class="btn btn-secondary btn-sm" id="tkDlEnvBtn">⬇️ 下载 mcp.env</button>
        <button class="btn btn-primary btn-sm" onclick="CS.showToast('已安全保存并关闭');CS.closeDialog()">完成并关闭</button>`,
    });
    $('tkRevealToggle').addEventListener('click', (e) => {
      shown = !shown;
      $('tkRevealInp').type = shown ? 'text' : 'password';
      e.currentTarget.textContent = shown ? '隐藏' : '显示';
      $('tkEnvBox').textContent = shown ? envRaw.trim() : 'CREATOR_STUDIO_PROJECT_TOKEN=cs_v3_••••••••••••••••••••••••••••\nSTUDIO_HTTP_PORT=4391';
    });
    $('tkDlEnvBtn').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([envRaw], { type: 'text/plain;charset=utf-8' }));
      a.download = 'mcp.env';
      a.click();
      showToast('已下载 mcp.env，请存放于 ~/.config/creator-studio/mcp.env');
    });
  });
};

window.CS.views.renderMcpHub = function renderMcpHub() {
  const { DATA, state, getActiveSpaceMeta, paginate, renderPagination } = window.CS;
  const sp = getActiveSpaceMeta();
  const pendingCnt = DATA.mcpProposals.filter((p) => p.status === 'pending').length;
  const tab = state.mcpTab || 'config';

  const stdioConfig = JSON.stringify({
    mcpServers: {
      'creator-studio': {
        command: 'node',
        args: ['/path/to/creator-studio/apps/mcp/server.mjs', '--stdio'],
        env: { STUDIO_HTTP_PORT: '4391' },
      },
    },
  }, null, 2);

  const httpConfig = JSON.stringify({
    mcpServers: {
      'creator-studio-http': {
        transport: 'streamable-http',
        url: 'http://127.0.0.1:4391/mcp',
        headers: { Authorization: 'Bearer ${CREATOR_STUDIO_PROJECT_TOKEN}' },
      },
    },
  }, null, 2);

  let bodyHtml = '';
  if (tab === 'config') {
    bodyHtml = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
        <section class="card">
          <div class="card-title"><span>Stdio 本地接入（Antigravity / Claude Code / Codex）</span><button class="btn btn-secondary btn-sm" style="height:26px;" onclick="CS.showToast('已复制 Stdio MCP 配置 JSON')">复制 JSON</button></div>
          <pre class="code-block" style="font-size:11.5px;">${stdioConfig}</pre>
        </section>
        <section class="card">
          <div class="card-title"><span>Streamable HTTP / SSE（Cursor / 多 Agent 并发）</span><button class="btn btn-secondary btn-sm" style="height:26px;" onclick="CS.showToast('已复制 HTTP/SSE MCP 配置 JSON')">复制 JSON</button></div>
          <pre class="code-block" style="font-size:11.5px;">${httpConfig}</pre>
        </section>
      </div>

      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>外部 Agent 用途</th><th>绑定项目</th><th>空间与分层权限</th><th>日预算 / 已用</th><th>最后活跃</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          ${DATA.mcpGrants.map((g) => `<tr>
            <td style="font-weight:600;">${g.name}</td>
            <td>${g.project}</td>
            <td>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <span class="badge">${g.scopeMode}</span>
                ${g.localExec ? '<span class="badge accent">Tier 1 本地执行</span>' : ''}
                ${g.paidExec ? '<span class="badge warn">Tier 2 预算执行</span>' : ''}
              </div>
            </td>
            <td class="mono" style="font-size:11.5px;">${g.usedToday} / ${g.dailyBudget}</td>
            <td class="num muted">${g.lastUsed}</td>
            <td>${g.revoked ? '<span class="badge">已撤销</span>' : '<span class="badge ok"><span class="badge-dot"></span>有效</span>'}</td>
            <td>${g.revoked ? '—' : `<button class="btn btn-ghost btn-sm btn-danger" data-revoke-g="${g.id}">撤销</button>`}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;
  } else if (tab === 'tools') {
    const curTool = DATA.mcpTools.find((t) => t.name === state.mcpSelectedTool) || DATA.mcpTools[0];
    bodyHtml = `
      <div class="mcp-debug-grid">
        <div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">已暴露 10 个核心全链路读写 Tools（均默认回写 CAS + Google Drive）：</div>
          ${DATA.mcpTools.map((t) => `
            <button class="mcp-tool-item ${t.name === curTool.name ? 'active' : ''}" data-pick-tool="${t.name}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span class="mono" style="font-size:12px;font-weight:700;color:var(--text-primary);">${t.name}</span>
                <span class="badge ${t.badge}" style="font-size:10px;">${t.tier.split(' ')[0]} ${t.tier.split(' ')[1]}</span>
              </div>
              <span style="font-size:11px;color:var(--text-muted);line-height:1.35;">${t.desc.slice(0, 44)}…</span>
            </button>`).join('')}
        </div>

        <section class="card" style="gap:12px;">
          <div class="card-title">
            <span class="mono" style="font-size:15px;">${curTool.name}</span>
            <span class="badge ${curTool.badge}">${curTool.tier}</span>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);line-height:1.55;">${curTool.desc}</p>
          <div class="field" style="margin-bottom:0;">
            <label>请求参数 JSON（可自由修改并执行真实原型数据联调）</label>
            <textarea class="textarea mono" id="mcpArgsInput" rows="6" style="width:100%;font-size:12px;">${JSON.stringify(curTool.sampleArgs, null, 2)}</textarea>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-primary btn-sm" id="runMcpToolBtn">▶ 执行模拟调用</button>
            <button class="btn btn-secondary btn-sm" onclick="CS.showToast('已复制该 Tool JSON Schema')">复制 Schema</button>
          </div>
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:6px;">返回结果 (Live Response)</div>
            <pre class="code-block" id="mcpToolResult" style="min-height:140px;font-size:11.5px;">${state.mcpLastOutput ? JSON.stringify(state.mcpLastOutput, null, 2) : '// 点击上方「▶ 执行模拟调用」实时查看平台返回 JSON'}</pre>
          </div>
        </section>
      </div>`;
  } else if (tab === 'selection') {
    const selJson = JSON.stringify({
      resource: 'studio://canvas/selection',
      transport: 'live-bridge-150ms',
      ...state.liveSelection,
    }, null, 2);

    const activeProj = sp.proj || DATA.projects[0];
    const specJson = JSON.stringify({
      resource: `studio://projects/${activeProj.id}/spec`,
      name: activeProj.name,
      driveRoot: activeProj.driveRoot,
      lockedRefs: activeProj.lockedRefs,
      brandKit: { colors: activeProj.brandColors, font: activeProj.brandFont },
      game3dBudget: activeProj.polyBudget,
    }, null, 2);

    const spaceResJson = JSON.stringify({
      resource: `studio://space/assets?space=${sp.id}`,
      totalInSpace: DATA.spaceItems.length,
      driveSynced: DATA.spaceItems.filter((x) => x.driveSynced).length,
      recentAssets: DATA.spaceItems.slice(0, 4).map((x) => ({
        id: x.id, title: x.title, category: x.category, ver: x.ver, driveSubfolder: x.driveSubfolder, sha256: x.sha.slice(0, 16) + '…',
      })),
    }, null, 2);

    bodyHtml = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <section class="card">
          <div class="card-title">
            <span>🎯 画布实时选中态 (data-studio-node-id)</span>
            <span class="badge ok"><span class="badge-dot"></span>Live</span>
          </div>
          <p style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">在任意 4 大创作台点选图层、片段、文档块或 3D 网格，此 Resource 实时更新供外部 Agent 接管：</p>
          <pre class="code-block" style="font-size:11.5px;margin-bottom:10px;">${selJson}</pre>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-secondary btn-sm" onclick="CS.go({mode:'main',route:'studio-image'})">去图像合成选节点</button>
            <button class="btn btn-secondary btn-sm" onclick="CS.go({mode:'main',route:'studio-doc'})">去文档编辑器选块</button>
            <button class="btn btn-secondary btn-sm" onclick="CS.go({mode:'main',route:'studio-game3d'})">去 3D 视口选网格</button>
          </div>
        </section>

        <div style="display:flex;flex-direction:column;gap:14px;">
          <section class="card">
            <div class="card-title"><span>📋 项目设定锁 Resource</span><span class="mono" style="font-size:11px;color:var(--accent);">studio://projects/{id}/spec</span></div>
            <pre class="code-block" style="font-size:11px;">${specJson}</pre>
          </section>
          <section class="card">
            <div class="card-title"><span>📦 资料空间同步账本 Resource</span><span class="mono" style="font-size:11px;color:var(--status-ok);">studio://space/assets</span></div>
            <pre class="code-block" style="font-size:11px;">${spaceResJson}</pre>
          </section>
        </div>
      </div>`;
  } else if (tab === 'proposals') {
    const pg = paginate(DATA.mcpActivity, state.mcpActPage, state.mcpActPageSize);
    bodyHtml = `
      <div style="display:grid;gap:12px;margin-bottom:18px;">
        ${DATA.mcpProposals.map((p) => {
          const st = p.status === 'pending' ? ['待人工审批', 'warn'] : p.status === 'accepted' ? ['已采纳', 'ok'] : ['已退回', ''];
          return `<article class="prop-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <h3 style="font-size:14.5px;">${p.title}</h3>
              <span class="badge ${st[1]}">${st[0]}</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin:4px 0 8px;">${p.project} · ${p.created} · <span style="color:var(--accent);">${p.study}</span></div>
            <div class="prop-chips">${p.locked.map((l) => `<span class="badge accent">🔒 ${l}</span>`).join('')}<span class="badge">${p.ratio}</span><span class="badge">${p.style}</span></div>
            <p style="font-size:12.5px;margin:8px 0 4px;">${p.brief}</p>
            <p style="font-size:12px;color:var(--text-muted);">${p.method}</p>
            <div class="prop-refs">${p.refs.map((r) => `<button class="prop-ref" data-open-inspector="${r.assetId}"><img src="${r.img}" alt=""><span>${r.role}</span></button>`).join('')}</div>
            <div class="prop-foot">
              ${p.status === 'pending' ? `
                <button class="btn btn-secondary btn-sm" data-prop-act="rejected:${p.id}">退回</button>
                <button class="btn btn-secondary btn-sm" data-prop-compose="${p.id}">送入图像合成确认 →</button>
                <button class="btn btn-primary btn-sm" data-prop-act="accepted:${p.id}">采纳并入库草稿</button>`
              : `<button class="btn btn-secondary btn-sm" data-prop-compose="${p.id}">在图像合成查看 →</button>`}
            </div>
          </article>`;
        }).join('')}
      </div>

      <h3 style="font-size:14px;margin-bottom:8px;">实时访问与预算扣减审计日志</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>时间</th><th>外部 Agent</th><th>目标空间</th><th>MCP 操作记录</th></tr></thead>
        <tbody>${pg.items.map((a) => `<tr><td class="num">${a.time}</td><td>${a.tool}</td><td>${a.project}</td><td class="mono" style="font-size:11.5px;">${a.op}</td></tr>`).join('')}</tbody>
      </table></div>
      ${renderPagination({ id: 'mcpAct', ...pg, sizes: [6, 12] })}`;
  } else {
    const curSkill = DATA.officialSkills.find((s) => s.id === state.mcpSelectedSkill) || DATA.officialSkills[0];
    bodyHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:11px;border:1px solid var(--border-default);background:var(--bg-subtle);margin-bottom:14px;gap:12px;flex-wrap:wrap;">
        <div>
          <b style="font-size:13px;display:block;">一键安装全部 4 套官方标准化 SKILL.md 技能包</b>
          <span class="mono" style="font-size:12px;color:var(--accent);">npx @creator-studio/skills install all</span>
        </div>
        <button class="btn btn-primary btn-sm" onclick="CS.showToast('已复制命令：npx @creator-studio/skills install all')">📋 复制全部安装命令</button>
      </div>

      <div class="skill-grid" style="margin-bottom:16px;">
        ${DATA.officialSkills.map((sk) => `
          <article class="skill-card" style="cursor:pointer;${sk.id === curSkill.id ? 'border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-soft);' : ''}" data-pick-skill="${sk.id}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="mono" style="font-size:12.5px;font-weight:700;color:var(--accent);">${sk.name}</span>
              <span class="badge accent">${sk.badge}</span>
            </div>
            <b style="font-size:14px;">${sk.title}</b>
            <p style="font-size:12px;color:var(--text-secondary);line-height:1.5;">${sk.summary}</p>
            <div style="display:flex;gap:6px;margin-top:auto;" onclick="event.stopPropagation()">
              <button class="btn btn-secondary btn-sm" style="height:26px;" data-copy-skill-cmd="${sk.cmd}">复制 CLI</button>
              <button class="btn btn-secondary btn-sm" style="height:26px;" data-dl-skill="${sk.id}">⬇ 下载 SKILL.md</button>
            </div>
          </article>`).join('')}
      </div>

      <section class="card">
        <div class="card-title">
          <span>📄 ${curSkill.name}/SKILL.md 完整规范预览</span>
          <button class="btn btn-secondary btn-sm" style="height:26px;" data-dl-skill="${curSkill.id}">⬇ 下载本 SKILL.md</button>
        </div>
        <pre class="code-block" style="font-size:12px;line-height:1.6;">${curSkill.markdown}</pre>
      </section>`;
  }

  return `<div class="page-medium">
    <div class="page-head">
      <div>
        <h1 class="page-title">⚡ MCP & Skills 中心 (Agent Hub)</h1>
        <p class="page-sub">对标 OpenDesign × Figma Dev Mode · 暴露实时画布选中态、资料空间检索与 4 大场景分级能力，并内置 4 套官方 SKILL.md 技能包。</p>
      </div>
      <div style="display:flex;gap:8px;">
        <span class="badge ok" style="height:32px;padding:0 12px;"><span class="badge-dot"></span>2 Agents 在线 · 127.0.0.1:4391</span>
        <button class="btn btn-primary btn-sm" id="mcpNewGrantBtn">+ 新建授权令牌</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab ${tab === 'config' ? 'active' : ''}" data-mtab="config">接入配置与分级令牌 <span class="tab-cnt">${DATA.mcpGrants.length}</span></button>
      <button class="tab ${tab === 'tools' ? 'active' : ''}" data-mtab="tools">Tools 实时调试台 <span class="tab-cnt">${DATA.mcpTools.length}</span></button>
      <button class="tab ${tab === 'selection' ? 'active' : ''}" data-mtab="selection">画布选中态 & Resources <span class="tab-cnt">Live</span></button>
      <button class="tab ${tab === 'proposals' ? 'active' : ''}" data-mtab="proposals">AI 提案与审计 <span class="tab-cnt">${pendingCnt ? `${pendingCnt} 待审` : DATA.mcpProposals.length}</span></button>
      <button class="tab ${tab === 'skills' ? 'active' : ''}" data-mtab="skills">官方 Skills 生态 <span class="tab-cnt">4</span></button>
    </div>

    ${bodyHtml}
  </div>`;
};

window.CS.views.bindMcpHub = function bindMcpHub(stage) {
  const { $, DATA, state, render, go, showToast, openDialog, closeDialog, openMultimodalInspector, saveArtifactToSpace, bindPagination } = window.CS;

  stage.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => { state.mcpTab = b.dataset.mtab; render(); }));
  const nb = $('mcpNewGrantBtn');
  if (nb) nb.addEventListener('click', window.CS.views.openCreateGrantV5Dialog);

  stage.querySelectorAll('[data-revoke-g]').forEach((b) => b.addEventListener('click', () => {
    const g = DATA.mcpGrants.find((x) => x.id === b.dataset.revokeG);
    if (!g) return;
    openDialog({
      title: `撤销令牌「${g.name}」？`,
      body: '<p style="font-size:13px;color:var(--text-secondary);">撤销后该 Agent 将立即失去回环访问权限，历史产物与审计日志保留。</p>',
      foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button><button class="btn btn-primary btn-sm" id="cfmRevokeV5">确认撤销</button>`,
    });
    $('cfmRevokeV5').addEventListener('click', () => { g.revoked = true; closeDialog(); showToast('已撤销令牌'); render(); });
  }));

  stage.querySelectorAll('[data-pick-tool]').forEach((b) => b.addEventListener('click', () => { state.mcpSelectedTool = b.dataset.pickTool; state.mcpLastOutput = null; render(); }));

  const runBtn = $('runMcpToolBtn');
  if (runBtn) runBtn.addEventListener('click', () => {
    let args = {};
    try { args = JSON.parse($('mcpArgsInput').value); } catch { showToast('参数 JSON 格式有误'); return; }
    const name = state.mcpSelectedTool;
    let out = {};
    if (name === 'space_search_assets') {
      const hits = DATA.spaceItems.filter((it) => (!args.category || it.category === args.category) && (!args.q || it.title.includes(args.q)));
      out = { ok: true, count: hits.length, items: hits.map((h) => ({ id: h.id, title: h.title, space: h.spaceName, drivePath: `${h.spaceName}/${h.driveSubfolder}`, sha256: h.sha.slice(0, 16) })) };
    } else if (name === 'space_download_local') {
      out = { ok: true, status: 'stream_ready', targetDirAllowed: true, writtenPath: `${args.target_dir || '~/Downloads/'}${args.asset_id}_${args.format || 'raw'}.zip`, sha256Verified: true };
    } else if (name === 'doc_compile_multiformat') {
      out = { ok: true, tier: 'Tier 1 (Local $0)', compiledFormats: args.targets || ['docx', 'pptx', 'xlsx', 'wechat_html', 'xhs_cards'], driveSubfolder: 'Docs_Publish/', durationMs: 640 };
    } else if (args.mode === 'propose') {
      out = { ok: true, executionMode: 'propose (human confirmation required)', proposalId: 'p_' + Date.now(), reviewUrl: 'http://127.0.0.1:4391/mcp?tab=proposals', estimatedCostUsd: 0.18 };
    } else {
      out = { ok: true, executionMode: 'budget_execute', ledgerStatus: 'settled', costDeductedUsd: 0.14, remainingDailyBudgetUsd: 12.46, savedToDrive: '/CreatorStudio_Workspace/Projects/赛博女武神新游宣发/' };
      if (name === 'game_vfx_generate' || name === 'image_ortho_multiview') {
        saveArtifactToSpace({ title: `MCP 产出 · ${name}`, category: name.includes('vfx') ? 'vfx' : 'image', catLabel: name.includes('vfx') ? 'VFX 特效' : '图像', modality: name.includes('vfx') ? 'vfx' : 'image', driveSubfolder: name.includes('vfx') ? 'Game_3D_VFX' : 'Images', img: name.includes('vfx') ? 'assets/mark.png' : 'assets/rain.png' });
      }
    }
    state.mcpLastOutput = out;
    DATA.mcpActivity.unshift({ time: '刚刚', tool: 'MCP 中心调试台', project: '赛博女武神新游宣发', op: `${name} · 调用成功` });
    showToast(`MCP Tool ${name} 调试执行成功`);
    render();
  });

  stage.querySelectorAll('[data-prop-act]').forEach((b) => b.addEventListener('click', () => {
    const [act, pid] = b.dataset.propAct.split(':');
    const p = DATA.mcpProposals.find((x) => x.id === pid);
    if (p) { p.status = act; showToast(act === 'accepted' ? '已采纳提案并生成草稿' : '已退回提案'); render(); }
  }));
  stage.querySelectorAll('[data-prop-compose]').forEach((b) => b.addEventListener('click', () => {
    const p = DATA.mcpProposals.find((x) => x.id === b.dataset.propCompose);
    if (p) {
      state.activeProposalBanner = `${p.title} (#${p.id})`;
      state.imgPrompt = p.brief;
      go({ mode: 'main', route: 'studio-image' });
    }
  }));
  stage.querySelectorAll('[data-open-inspector]').forEach((b) => b.addEventListener('click', () => openMultimodalInspector(b.dataset.openInspector)));

  stage.querySelectorAll('[data-pick-skill]').forEach((el) => el.addEventListener('click', () => { state.mcpSelectedSkill = el.dataset.pickSkill; render(); }));
  stage.querySelectorAll('[data-copy-skill-cmd]').forEach((b) => b.addEventListener('click', () => showToast(`已复制命令：${b.dataset.copySkillCmd}`)));
  stage.querySelectorAll('[data-dl-skill]').forEach((b) => b.addEventListener('click', () => {
    const sk = DATA.officialSkills.find((x) => x.id === b.dataset.dlSkill);
    if (!sk) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([sk.markdown], { type: 'text/markdown;charset=utf-8' }));
    a.download = `${sk.name}-SKILL.md`;
    a.click();
    showToast(`已下载标准技能包：${sk.name}/SKILL.md`);
  }));

  bindPagination(stage, 'mcpAct', (p) => { state.mcpActPage = p; render(); }, (s) => { state.mcpActPageSize = s; state.mcpActPage = 1; render(); });
};
