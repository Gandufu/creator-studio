window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views['settings'] = function (stage) {
  var st = window.CS.state;
  var cfg = st.settings;
  var esc = window.CS.esc;
  var toast = window.CS.shell.toast;

  var mcpJson = JSON.stringify({
    mcpServers: {
      'creator-studio': {
        url: 'http://127.0.0.1:8000/mcp',
        headers: { Authorization: 'Bearer ${CREATOR_STUDIO_TOKEN}' }
      }
    }
  }, null, 2);

  var mcpTools = [
    { name: 'image_search_refs', tier: 'Tier 0 · 只读', desc: '按分类树与特征检索姿势白模、服装、32格角色与案例' },
    { name: 'image_tryon_compose', tier: 'Tier 2 · 待审提案', desc: '按确定性参考顺序生成单图或连贯套图提案' },
    { name: 'video_timeline_render', tier: 'Tier 1 · 本地渲染', desc: '按 JSON 轨道与已采纳分镜本地渲染 MP4' },
    { name: 'ppt_compile_deck', tier: 'Tier 1 · 本地编译', desc: '绑定 .pptx 母版编译可编辑演示文稿' },
    { name: 'ui_read_design_system', tier: 'Tier 0 · 只读', desc: '读取 DESIGN.md、tokens.css 与页面原型规范' },
    { name: 'game3d_download_local', tier: 'Tier 1 · 白名单拉取', desc: '将通过引擎质检的 3D/VFX/像素包拉取至本地工程目录' }
  ];

  stage.className = 'stage';
  stage.innerHTML =
    '<div class="page-medium">' +
      '<div class="page-head" style="margin-bottom:4px;">' +
        '<h1 class="page-title">MCP 与设置</h1>' +
      '</div>' +

      '<div class="tab-bar">' +
        '<div class="tabs">' +
          '<button class="tab' + (cfg.tab === 'mcp' ? ' active' : '') + '" data-stab="mcp">MCP 接入与令牌</button>' +
          '<button class="tab' + (cfg.tab === 'models' ? ' active' : '') + '" data-stab="models">模型与 API</button>' +
          '<button class="tab' + (cfg.tab === 'drive' ? ' active' : '') + '" data-stab="drive">Google Drive 同步</button>' +
          '<button class="tab' + (cfg.tab === 'dicts' ? ' active' : '') + '" data-stab="dicts">参考字典规范</button>' +
        '</div>' +
      '</div>' +

      (cfg.tab === 'mcp' ? (
        '<div class="panel" style="display:flex;flex-direction:column;gap:14px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<div><div style="font-size:15px;font-weight:700;">Streamable HTTP /mcp 端点</div><div class="muted" style="font-size:12.5px;">供 Antigravity、Claude Code、Cursor 直接调用五大业务域工具</div></div>' +
            '<button class="btn btn-secondary btn-sm" id="copyMcpCfg">复制配置</button>' +
          '</div>' +
          '<div class="code-box">' + esc(mcpJson) + '</div>' +
        '</div>' +

        '<div class="panel" style="display:flex;flex-direction:column;gap:12px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<div style="font-size:15px;font-weight:700;">访问令牌</div>' +
            '<button class="btn btn-primary btn-sm" id="issueTok">+ 签发令牌</button>' +
          '</div>' +
          cfg.tokens.map(function (t) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--border-subtle);">' +
              '<div><div style="font-weight:600;font-size:13.5px;">' + esc(t.name) + '</div><div class="muted" style="font-size:12px;">' + esc(t.scope) + ' · 最近使用 ' + esc(t.lastUsed) + '</div></div>' +
              '<button class="btn btn-danger btn-xs" data-revoke="' + t.id + '">撤销</button>' +
            '</div>';
          }).join('') +
        '</div>' +

        '<div class="panel" style="display:flex;flex-direction:column;gap:8px;">' +
          '<div style="font-size:15px;font-weight:700;margin-bottom:4px;">已暴露 MCP 工具清单</div>' +
          mcpTools.map(function (mt) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--border-subtle);">' +
              '<div><span class="mono" style="font-weight:600;font-size:12.5px;">' + esc(mt.name) + '</span><div class="muted" style="font-size:12px;">' + esc(mt.desc) + '</div></div>' +
              '<span class="mtag" style="max-width:none;">' + esc(mt.tier) + '</span>' +
            '</div>';
          }).join('') +
        '</div>'
      ) : cfg.tab === 'models' ? (
        '<div class="panel" style="display:flex;flex-direction:column;gap:10px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">' +
            '<div style="font-size:15px;font-weight:700;">已连接模型与本地引擎</div>' +
            '<button class="btn btn-primary btn-sm" id="addModelBtn">+ 添加配置</button>' +
          '</div>' +
          cfg.models.map(function (m) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--border-subtle);">' +
              '<div><div style="font-weight:600;">' + esc(m.domain) + ' · ' + esc(m.provider) + '</div><div class="muted" style="font-size:12px;">' + esc(m.modelId) + ' · ' + esc(m.mode) + '</div></div>' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
                '<span class="status-chip' + (m.status === '已连接' ? '' : ' draft') + '">• ' + esc(m.status) + '</span>' +
                '<button class="btn btn-ghost btn-xs" data-test-mod="' + m.id + '">测试连通</button>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>'
      ) : cfg.tab === 'drive' ? (
        '<div class="panel" style="display:flex;flex-direction:column;gap:14px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<div><div style="font-size:15px;font-weight:700;">Google Drive 权威镜像目录</div><div class="muted" style="font-size:12.5px;">/CreatorStudio_Workspace · 8 MiB 分片断点续传</div></div>' +
            '<span class="status-chip">• 已连接</span>' +
          '</div>' +
          '<label style="display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer;">' +
            '<input type="checkbox" id="driveAutoChk"' + (cfg.driveAutoSync ? ' checked' : '') + '>' +
            '<span>新定稿产物自动镜像到对应业务与项目目录</span>' +
          '</label>' +
          '<div><button class="btn btn-secondary btn-sm" id="viewDriveTree">查看目录树</button></div>' +
        '</div>'
      ) : (
        '<div class="panel" style="display:flex;flex-direction:column;gap:12px;">' +
          '<div style="font-size:15px;font-weight:700;">各业务域标准分类与特征字典</div>' +
          '<div style="font-size:13px;color:var(--ink-2);"><strong>图像作品 / 案例</strong>：人像摄影（赛博科幻/现代都市）· 服装穿搭（中国历代·唐/宋/明/汉 · 机能户外）· 角色设定（三视图）· 材质与光影</div>' +
          '<div style="font-size:13px;color:var(--ink-2);"><strong>图像参考三库</strong>：动作姿势（全身/半身 × 6视角 × 白模/深度/参考）· 服装穿搭（风格 × 朝代 × 单品 × 色系）· 人像场景</div>' +
          '<div style="font-size:13px;color:var(--ink-2);"><strong>视频 / PPT / UI / 游戏</strong>：各自独立维护影片类型与画幅、PPT 场景与母版、UI 形态与风格包、游戏引擎与工业特征字典。</div>' +
        '</div>'
      )) +
    '</div>';

  stage.querySelectorAll('[data-stab]').forEach(function (b) { b.addEventListener('click', function () { cfg.tab = b.getAttribute('data-stab'); window.CS.render(); }); });
  var cp = stage.querySelector('#copyMcpCfg');
  if (cp) cp.addEventListener('click', function () {
    if (navigator.clipboard) navigator.clipboard.writeText(mcpJson).catch(function () {});
    toast('已复制 MCP 配置 JSON');
  });
  var iss = stage.querySelector('#issueTok');
  if (iss) iss.addEventListener('click', function () {
    var fake = 'cs_live_' + Math.random().toString(36).slice(2, 14);
    cfg.tokens.unshift({ id: 'tok-' + Date.now(), name: '新签发 Agent 令牌', scope: '只读 + 本地工具 + 提案', lastUsed: '刚刚', active: true });
    window.CS.shell.openDialog({
      title: '令牌已签发',
      body: '<p style="margin-bottom:10px;font-size:13px;">此令牌仅显示一次，关闭后无法再次查看。</p><div class="code-box">' + fake + '</div>',
      foot: '<button class="btn btn-primary" data-close-dialog>我已保存</button>'
    });
    window.CS.render();
  });
  stage.querySelectorAll('[data-revoke]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-revoke');
      cfg.tokens = cfg.tokens.filter(function (t) { return t.id !== id; });
      window.CS.render();
      toast('已撤销该访问令牌');
    });
  });
  stage.querySelectorAll('[data-test-mod]').forEach(function (b) {
    b.addEventListener('click', function () {
      var m = cfg.models.find(function (x) { return x.id === b.getAttribute('data-test-mod'); });
      if (m) { m.status = '已连接'; window.CS.render(); toast(m.provider + ' 连通性测试通过'); }
    });
  });
  var da = stage.querySelector('#driveAutoChk');
  if (da) da.addEventListener('change', function (e) { cfg.driveAutoSync = e.target.checked; toast(cfg.driveAutoSync ? '已开启新定稿自动同步' : '已暂停自动同步'); });
  var vt = stage.querySelector('#viewDriveTree');
  if (vt) vt.addEventListener('click', window.CS.shell.openDriveModal);
  var am = stage.querySelector('#addModelBtn');
  if (am) am.addEventListener('click', function () {
    window.CS.shell.openDialog({
      title: '添加模型服务商',
      body:
        '<div class="fs-form-grid" style="margin-bottom:10px;">' +
          '<div class="field"><label>所属业务</label><select class="select" id="nmDom"><option>图像合成</option><option>视频生成</option><option>3D 建模</option></select></div>' +
          '<div class="field"><label>服务商</label><input class="input" id="nmProv" placeholder="例如：火山方舟豆包 / Kling"></div>' +
        '</div>' +
        '<div class="field" style="margin-bottom:10px;"><label>模型 ID</label><input class="input" id="nmId" placeholder="例如：doubao-seedream-3.0"></div>' +
        '<div class="field"><label>API Key（留空则保留当前密钥）</label><input class="input" type="password" id="nmKey" placeholder="sk-..."></div>',
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="nmGo">保存配置</button>',
      onMount: function (body, foot) {
        foot.querySelector('#nmGo').addEventListener('click', function () {
          var prov = (body.querySelector('#nmProv').value || '').trim();
          var mid = (body.querySelector('#nmId').value || '').trim();
          if (!prov || !mid) { toast('请填写服务商与模型 ID'); return; }
          cfg.models.push({ id: 'mod-' + Date.now(), domain: body.querySelector('#nmDom').value, provider: prov, modelId: mid, mode: '个人密钥', status: '已连接' });
          window.CS.shell.closeDialog();
          window.CS.render();
          toast('已保存并加密存储模型密钥');
        });
      }
    });
  });
};
