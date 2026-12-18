window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

(function () {
  var esc = function (s) { return window.CS.esc(s); };
  var toast = function (m) { window.CS.shell.toast(m); };

  // ── 1. UI 创作与项目 (ui-works — OpenDesign Home + 快捷示例 + 形态特征树) ──
  window.CS.views['ui-works'] = function (stage) {
    var st = window.CS.state;
    var ui = st.ui;
    var all = ui.projects.filter(window.CS.matchProject);
    var projects = all.filter(function (p) {
      if (ui.worksCat !== 'all' && p.kind !== ui.worksCat) return false;
      if (ui.worksTag !== 'all' && (p.features || []).indexOf(ui.worksTag) < 0) return false;
      return true;
    });
    var kinds = ['官网落地页', 'SaaS 控制台', '组件规范'];
    var tags = [];
    all.forEach(function (p) { (p.features || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
    var chips = [];
    if (ui.worksCat !== 'all') chips.push({ key: 'cat', label: '形态：' + ui.worksCat });
    if (ui.worksTag !== 'all') chips.push({ key: 'tag', label: '特征：#' + ui.worksTag });
    var ic = window.CS.ICONS;

    var starters = [
      { label: 'SaaS 官网 + 三列定价 · Stripe', sys: 'ds-stripe', kind: '官网落地页', text: '生成开发者云服务官网落地页，包含首屏、三列核心能力与三档透明定价区' },
      { label: '高密度控制台 · Linear', sys: 'ds-linear', kind: 'SaaS 控制台', text: '构建低噪点 AI 工作台运营后台，1px 描边表格与快捷键栏' },
      { label: '展览与发布专题 · 瑞士网格', sys: 'ds-swiss', kind: '官网落地页', text: '设计瑞士国际主义网格专题页，粗黑标题配三原色信息块' }
    ];

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="od-hero">' +
          '<h1>按风格规范构建界面原型</h1>' +
          '<div class="od-composer">' +
            '<textarea id="odPrompt" placeholder="描述你想生成的页面、粘贴参考网址提取风格，或直接基于选定 Design System 开做…"></textarea>' +
            '<div class="od-composer-bar">' +
              '<div class="od-composer-left">' +
                '<select class="select" id="odSysSel" style="height:30px;font-size:12.5px;">' +
                  ui.systems.map(function (s) {
                    return '<option value="' + s.id + '"' + (s.id === ui.composerSystemId ? ' selected' : '') + '>风格包：' + esc(s.name) + '</option>';
                  }).join('') +
                '</select>' +
                '<select class="select" id="odKindSel" style="height:30px;font-size:12.5px;">' +
                  kinds.map(function (k) {
                    return '<option' + (k === ui.composerKind ? ' selected' : '') + '>' + k + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<button class="od-send" id="odCreateGo" title="生成界面">' + ic.send + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="pill-row" style="justify-content:center;margin-top:12px;">' +
            starters.map(function (stItem, idx) {
              return '<button class="ftag" data-od-starter="' + idx + '">' + esc(stItem.label) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +

        '<div class="page-head" style="margin-bottom:14px;">' +
          '<h2 style="font-size:16px;font-weight:700;">我的 UI 项目</h2>' +
          '<div class="head-actions">' +
            '<button class="btn btn-secondary btn-sm" id="uiToggleTree">' + (ui.worksTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<button class="btn btn-secondary btn-sm" id="uiGoSystems">浏览风格包 (' + ui.systems.length + ')</button>' +
            '<button class="btn btn-secondary btn-sm" id="uiGoSkills">设计技能 (' + ui.skills.length + ')</button>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({
            visible: ui.worksTreeOpen,
            groups: [{
              title: '页面形态分类',
              nodes: [{ id: 'all', label: '全部项目', count: all.length, active: ui.worksCat === 'all' }].concat(
                kinds.map(function (k) { return { id: k, label: k, count: all.filter(function (p) { return p.kind === k; }).length, active: ui.worksCat === k }; })
              )
            }],
            tagGroups: [{
              title: '界面与风格特征',
              tags: tags.map(function (t) { return { value: t, label: t, active: ui.worksTag === t }; }),
              expandKey: 'ui-tags'
            }]
          }) +

          '<div class="facet-main">' +
            window.CS.shell.renderActiveFilterBar(chips) +
            '<div class="media-grid wide-cards">' +
              projects.map(function (p) {
                var sys = ui.systems.find(function (s) { return s.id === p.systemId; }) || ui.systems[0];
                return '<div class="media-card" data-open-ui="' + p.id + '">' +
                  '<div class="media-thumb">' +
                    '<div style="width:100%;height:100%;background:' + sys.palette[3].hex + ';padding:18px;display:flex;flex-direction:column;justify-content:space-between;">' +
                      '<div style="display:flex;align-items:center;gap:8px;">' +
                        '<span style="width:22px;height:22px;border-radius:6px;background:' + sys.bg + ';color:' + sys.fg + ';display:grid;place-items:center;font-size:11px;font-weight:700;">' + esc(sys.glyph) + '</span>' +
                        '<span style="font-size:12px;font-weight:600;color:#111827;">' + esc(sys.name) + '</span>' +
                      '</div>' +
                      '<div>' +
                        '<div style="font-size:15px;font-weight:700;color:#111827;line-height:1.3;">' + esc(p.headline) + '</div>' +
                        '<div style="font-size:11.5px;color:#4b5563;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(p.subline) + '</div>' +
                      '</div>' +
                      '<div style="display:flex;gap:6px;">' +
                        '<span style="height:20px;padding:0 10px;border-radius:5px;background:' + sys.bg + ';color:' + sys.fg + ';font-size:10.5px;display:inline-flex;align-items:center;">主按钮</span>' +
                        '<span style="height:20px;padding:0 10px;border-radius:5px;border:1px solid #d1d5db;background:#fff;color:#111827;font-size:10.5px;display:inline-flex;align-items:center;">次按钮</span>' +
                      '</div>' +
                    '</div>' +
                    '<span class="thumb-corner">' + esc(p.kind) + '</span>' +
                    '<div class="thumb-hover"><button class="thumb-action primary">进入 Studio</button></div>' +
                  '</div>' +
                  '<div class="media-meta">' +
                    '<div class="media-row-1"><div class="media-title">' + esc(p.title) + '</div></div>' +
                    '<div class="media-sub"><span>' + esc(sys.name) + ' · ' + esc(p.kind) + '</span><span>' + esc(p.updatedAt) + '</span></div>' +
                    '<div class="media-tags">' + (p.features || []).slice(0, 3).map(function (t) { return '<span class="mtag">' + esc(t) + '</span>'; }).join('') + '</div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-od-starter]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = starters[Number(b.getAttribute('data-od-starter'))];
        ui.composerSystemId = it.sys;
        ui.composerKind = it.kind;
        stage.querySelector('#odSysSel').value = it.sys;
        stage.querySelector('#odKindSel').value = it.kind;
        stage.querySelector('#odPrompt').value = it.text;
      });
    });
    stage.querySelector('#uiToggleTree').addEventListener('click', function () { ui.worksTreeOpen = !ui.worksTreeOpen; window.CS.render(); });
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) { b.addEventListener('click', function () { ui.worksCat = b.getAttribute('data-tree-cat'); window.CS.render(); }); });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-tree-tag'); ui.worksTag = ui.worksTag === v ? 'all' : v; window.CS.render(); }); });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-clear-chip') === 'cat') ui.worksCat = 'all'; else ui.worksTag = 'all'; window.CS.render(); }); });
    var ca = stage.querySelector('[data-clear-all-filters]');
    if (ca) ca.addEventListener('click', function () { ui.worksCat = 'all'; ui.worksTag = 'all'; window.CS.render(); });
    stage.querySelector('#odSysSel').addEventListener('change', function (e) { ui.composerSystemId = e.target.value; });
    stage.querySelector('#odKindSel').addEventListener('change', function (e) { ui.composerKind = e.target.value; });
    stage.querySelector('#uiGoSystems').addEventListener('click', function () { window.CS.navigate('ui-systems'); });
    stage.querySelector('#uiGoSkills').addEventListener('click', function () { window.CS.navigate('ui-skills'); });
    stage.querySelector('#odCreateGo').addEventListener('click', function () {
      var text = (stage.querySelector('#odPrompt').value || '').trim() || '新建品牌产品主页';
      var sys = ui.systems.find(function (s) { return s.id === ui.composerSystemId; }) || ui.systems[0];
      var hasPricing = text.indexOf('定价') >= 0;
      var id = 'uip-' + Date.now();
      ui.projects.unshift({
        id: id, title: text.slice(0, 22), projectId: st.projectFilter === 'all' ? 'drafts' : st.projectFilter,
        systemId: sys.id, kind: ui.composerKind, features: [sys.name.split(' ')[0], hasPricing ? '含定价区' : '响应式双端'],
        updatedAt: '刚刚', previewMode: 'preview', device: 'desktop', showPricing: hasPricing, darkPreview: sys.id === 'ds-linear',
        headline: text.slice(0, 28), subline: '基于 ' + sys.name + ' 风格规范实时构建，严格引用 Design Tokens。',
        messages: [
          { role: 'user', text: text },
          { role: 'ai', text: '已载入 ' + sys.name + ' 的色彩、字体与圆角变量' + (hasPricing ? '并生成三档定价区' : '') + '。' }
        ]
      });
      window.CS.openEditor('ui', id);
    });
    stage.querySelectorAll('[data-open-ui]').forEach(function (c) { c.addEventListener('click', function () { window.CS.openEditor('ui', c.getAttribute('data-open-ui')); }); });
  };

  // ── 2. 风格包 (ui-systems — OpenDesign od_ds.png + 实时主色与发布状态切换) ─
  window.CS.views['ui-systems'] = function (stage) {
    var ui = window.CS.state.ui;
    var list = ui.systems.filter(function (s) { return ui.dsTab === 'all' ? true : s.scope === ui.dsTab; });
    var active = list.find(function (s) { return s.id === ui.activeSystemId; }) || list[0] || ui.systems[0];
    if (active) ui.activeSystemId = active.id;

    stage.className = 'stage no-scroll';
    stage.innerHTML =
      '<div class="page-wide" style="overflow:hidden;">' +
        '<div class="page-head">' +
          '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">' +
            '<h1 class="page-title">Design Systems</h1>' +
            '<div class="pill-row">' +
              '<button class="pill' + (ui.dsTab === 'mine' ? ' active' : '') + '" data-dstab="mine">我的风格包 ' + ui.systems.filter(function (s) { return s.scope === 'mine'; }).length + '</button>' +
              '<button class="pill' + (ui.dsTab === 'official' ? ' active' : '') + '" data-dstab="official">官方预设 ' + ui.systems.filter(function (s) { return s.scope === 'official'; }).length + '</button>' +
              '<button class="pill' + (ui.dsTab === 'all' ? ' active' : '') + '" data-dstab="all">全部 ' + ui.systems.length + '</button>' +
            '</div>' +
          '</div>' +
          '<button class="btn btn-dark" id="dsExtractBtn">+ 从网址提取</button>' +
        '</div>' +

        '<div class="char-layout">' +
          '<div class="master-list">' +
            list.map(function (s) {
              return '<button class="master-item' + (s.id === active.id ? ' active' : '') + '" data-sys-id="' + s.id + '">' +
                '<div class="master-ico" style="background:' + s.bg + ';color:' + s.fg + ';">' + esc(s.glyph) + '</div>' +
                '<div class="master-meta">' +
                  '<div class="master-name">' + esc(s.name) + '</div>' +
                  '<div class="master-sub">' + esc(s.tagline) + '</div>' +
                '</div>' +
                '<span class="dot' + (s.published ? '' : ' muted') + '"></span>' +
              '</button>';
            }).join('') +
          '</div>' +

          '<div class="od-detail">' +
            '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;">' +
              '<div style="max-width:560px;">' +
                '<h2 style="font-size:21px;font-weight:700;letter-spacing:-0.02em;">' + esc(active.name) + '</h2>' +
                '<p class="muted" style="margin-top:6px;font-size:13.5px;">' + esc(active.tagline) + '</p>' +
                '<div style="margin-top:6px;font-size:12.5px;color:var(--ink-3);">' + esc(active.url) + ' ↗</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:10px;">' +
                '<button class="btn btn-dark btn-sm" id="dsUseNow">用此风格开做</button>' +
                '<button class="btn btn-secondary btn-sm" id="dsExportMd">导出 DESIGN.md</button>' +
                '<button class="switch" id="dsPubToggle">' +
                  '<span>' + (active.published ? '已发布' : '草稿') + '</span>' +
                  '<span class="switch-track' + (active.published ? ' on' : '') + '"></span>' +
                '</button>' +
              '</div>' +
            '</div>' +

            '<div>' +
              '<div class="od-spec-label">IDENTITY</div>' +
              '<p style="font-size:13.5px;color:var(--ink-2);max-width:740px;">' + esc(active.identity) + '</p>' +
            '</div>' +

            '<div>' +
              '<div class="od-spec-label">LOGO & MARK</div>' +
              '<div class="od-logo-stage">' +
                '<div style="width:68px;height:68px;border-radius:16px;background:' + active.bg + ';color:' + active.fg + ';display:grid;place-items:center;font-size:28px;font-weight:800;box-shadow:var(--shadow-sm);">' + esc(active.glyph) + '</div>' +
              '</div>' +
            '</div>' +

            '<div>' +
              '<div class="od-spec-label">TYPOGRAPHY</div>' +
              '<div class="od-type-grid">' +
                '<div class="od-type-card"><div class="od-type-ag">Ag</div><div style="font-weight:600;font-size:13px;">' + esc(active.fonts.display) + '</div><div class="muted" style="font-size:11px;">DISPLAY · 700</div></div>' +
                '<div class="od-type-card"><div class="od-type-ag" style="font-weight:400;">Ag</div><div style="font-weight:600;font-size:13px;">' + esc(active.fonts.body) + '</div><div class="muted" style="font-size:11px;">BODY · 400/500</div></div>' +
              '</div>' +
            '</div>' +

            '<div>' +
              '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
                '<div class="od-spec-label" style="margin:0;">COLOR PALETTE · RADIUS ' + esc(active.radius) + '</div>' +
                '<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-3);cursor:pointer;">微调主色 <input type="color" id="dsColorPick" value="' + esc(active.bg) + '" style="width:24px;height:20px;border:none;background:none;cursor:pointer;"></label>' +
              '</div>' +
              '<div class="od-swatch-row">' +
                active.palette.map(function (c) {
                  return '<div class="od-swatch">' +
                    '<div class="od-swatch-color" style="background:' + c.hex + ';"></div>' +
                    '<div class="od-swatch-meta"><div style="font-weight:600;">' + esc(c.name) + '</div><div class="mono muted" style="font-size:11px;">' + esc(c.hex) + '</div></div>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">' +
              '<div><div class="od-spec-label">DESIGN.md</div><div class="code-box">' + esc(active.designMd) + '</div></div>' +
              '<div><div class="od-spec-label">tokens.css</div><div class="code-box">' + esc(active.tokensCss) + '</div></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-dstab]').forEach(function (b) { b.addEventListener('click', function () { ui.dsTab = b.getAttribute('data-dstab'); window.CS.render(); }); });
    stage.querySelectorAll('[data-sys-id]').forEach(function (b) { b.addEventListener('click', function () { ui.activeSystemId = b.getAttribute('data-sys-id'); window.CS.render(); }); });
    stage.querySelector('#dsPubToggle').addEventListener('click', function () {
      active.published = !active.published;
      window.CS.render();
      toast(active.published ? '风格包已对外共享给 MCP Agent' : '已切换为草稿');
    });
    stage.querySelector('#dsColorPick').addEventListener('input', function (e) {
      var hex = e.target.value.toUpperCase();
      active.bg = hex;
      if (active.palette[0]) active.palette[0].hex = hex;
      active.tokensCss = active.tokensCss.replace(/--brand:\s*#[0-9A-Fa-f]{6}/, '--brand: ' + hex);
      window.CS.render();
    });
    stage.querySelector('#dsUseNow').addEventListener('click', function () {
      ui.composerSystemId = active.id;
      window.CS.navigate('ui-works');
      toast('已选定「' + active.name + '」风格包');
    });
    stage.querySelector('#dsExportMd').addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(active.designMd).catch(function () {});
      toast('已复制 DESIGN.md 并准备下载 tokens.css');
    });
    stage.querySelector('#dsExtractBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '从网址提取风格包',
        body:
          '<div class="field" style="margin-bottom:12px;"><label>目标网站 URL</label><input class="input" id="exUrl" placeholder="https://vercel.com"></div>' +
          '<div class="field"><label>风格包名称</label><input class="input" id="exName" placeholder="例如：Vercel Minimal"></div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-dark" id="exGo">提取 DESIGN.md</button>',
        onMount: function (body, foot) {
          foot.querySelector('#exGo').addEventListener('click', function () {
            var url = (body.querySelector('#exUrl').value || 'vercel.com').replace(/^https?:\/\//, '');
            var name = (body.querySelector('#exName').value || '').trim() || url.split('.')[0].toUpperCase() + ' Style';
            var id = 'ds-' + Date.now();
            ui.systems.unshift({
              id: id, scope: 'mine', name: name, url: url, tagline: '从 ' + url + ' 自动反推的色彩、字阶与圆角体系',
              identity: '高对比黑白极简界面规范，强调 1px 边框与清晰排版层次。',
              glyph: name.slice(0, 1).toUpperCase(), bg: '#111827', fg: '#FFFFFF', published: false,
              fonts: { display: 'Geist / Inter', body: 'Inter' }, radius: '8px',
              palette: [{ name: 'Primary', hex: '#111827' }, { name: 'Accent', hex: '#0070F3' }, { name: 'Muted', hex: '#666666' }, { name: 'Surface', hex: '#FAFAFA' }, { name: 'Border', hex: '#EAEAEA' }],
              designMd: '# DESIGN.md · ' + name + '\n- Source: ' + url + '\n- Primary: #111827, Accent: #0070F3',
              tokensCss: ':root {\n  --brand: #111827;\n  --accent: #0070F3;\n}'
            });
            ui.dsTab = 'mine'; ui.activeSystemId = id;
            window.CS.shell.closeDialog();
            window.CS.render();
            toast('已提取并保存风格包「' + name + '」');
          });
        }
      });
    });
  };

  // ── 3. 设计技能 (ui-skills) ──────────────────────────────────────────────
  window.CS.views['ui-skills'] = function (stage) {
    var ui = window.CS.state.ui;
    var cats = ['全部', '风格提取', '网页排版', '后台界面', '交互规范', '界面文案'];
    var list = ui.skills.filter(function (s) { return ui.skillCat === '全部' ? true : s.cat === ui.skillCat; });

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="page-head">' +
          '<h1 class="page-title">设计技能 (Skills)</h1>' +
          '<button class="btn btn-dark btn-sm" id="skInstallAll">复制全套安装命令</button>' +
        '</div>' +

        '<div class="pill-row" style="margin-bottom:18px;">' +
          cats.map(function (c) { return '<button class="pill' + (ui.skillCat === c ? ' active' : '') + '" data-skcat="' + c + '">' + c + '</button>'; }).join('') +
        '</div>' +

        '<div class="skill-grid">' +
          list.map(function (s) {
            return '<div class="skill-card">' +
              '<div class="skill-badge">' + esc(s.code) + '</div>' +
              '<div class="skill-body">' +
                '<div class="skill-name">' + esc(s.name) + '</div>' +
                '<div class="skill-desc">' + esc(s.desc) + '</div>' +
              '</div>' +
              '<button class="btn btn-secondary btn-sm" data-sk-copy="' + s.id + '">安装命令</button>' +
              '<button class="btn btn-secondary btn-sm" data-sk-try="' + s.id + '">试用</button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-skcat]').forEach(function (b) { b.addEventListener('click', function () { ui.skillCat = b.getAttribute('data-skcat'); window.CS.render(); }); });
    stage.querySelector('#skInstallAll').addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText('npx @creator-studio/skills install ui-all').catch(function () {});
      toast('已复制安装命令：npx @creator-studio/skills install ui-all');
    });
    stage.querySelectorAll('[data-sk-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = ui.skills.find(function (x) { return x.id === b.getAttribute('data-sk-copy'); });
        if (s && navigator.clipboard) navigator.clipboard.writeText(s.cmd).catch(function () {});
        toast('已复制：' + s.cmd);
      });
    });
    stage.querySelectorAll('[data-sk-try]').forEach(function (b) {
      b.addEventListener('click', function () { window.CS.navigate('ui-works'); toast('已挂载该技能，可直接输入需求生成'); });
    });
  };

  // ── 4. FULL-SCREEN OPENDESIGN STUDIO (对话真实驱动画布与代码) ─────────────
  window.CS.views['ui-editor'] = function (stage, projId) {
    var ui = window.CS.state.ui;
    var proj = ui.projects.find(function (p) { return p.id === projId; }) || ui.projects[0];
    var sys = ui.systems.find(function (s) { return s.id === proj.systemId; }) || ui.systems[0];
    var ic = window.CS.ICONS;

    stage.className = 'stage no-scroll';
    stage.innerHTML =
      '<div class="editor-shell">' +
        '<header class="editor-bar">' +
          '<div class="editor-bar-left">' +
            '<button class="btn btn-ghost btn-sm" id="ueBack">' + ic.back + '<span>UI 项目</span></button>' +
            '<span class="muted">/</span>' +
            '<strong style="font-size:14px;">' + esc(proj.title) + '</strong>' +
            '<span class="muted" style="font-size:12px;">' + esc(sys.name) + '</span>' +
          '</div>' +
          '<div class="editor-bar-center">' +
            '<div class="seg-switch">' +
              '<button class="seg-btn' + (proj.previewMode === 'preview' ? ' active' : '') + '" data-umode="preview">Preview</button>' +
              '<button class="seg-btn' + (proj.previewMode === 'code' ? ' active' : '') + '" data-umode="code">Code</button>' +
            '</div>' +
            '<div class="seg-switch">' +
              '<button class="seg-btn' + (proj.device === 'desktop' ? ' active' : '') + '" data-udev="desktop">Desktop</button>' +
              '<button class="seg-btn' + (proj.device === 'mobile' ? ' active' : '') + '" data-udev="mobile">Mobile</button>' +
            '</div>' +
          '</div>' +
          '<div class="editor-bar-right">' +
            '<button class="btn btn-secondary btn-sm" id="ueMd">导出 DESIGN.md</button>' +
            '<button class="btn btn-dark btn-sm" id="ueExport">导出源码</button>' +
          '</div>' +
        '</header>' +

        '<div class="od-studio-grid">' +
          '<div class="od-chat-col">' +
            '<div class="od-chat-log">' +
              proj.messages.map(function (m) { return '<div class="od-msg ' + m.role + '">' + esc(m.text) + '</div>'; }).join('') +
            '</div>' +
            '<div style="padding:10px 14px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--border);background:var(--bg-surface);">' +
              '<div class="pill-row">' +
                '<button class="btn btn-secondary btn-xs" data-uquick="增加三列定价区">' + (proj.showPricing ? '隐藏定价区' : '加定价区') + '</button>' +
                '<button class="btn btn-secondary btn-xs" data-uquick="切换深浅预览">' + (proj.darkPreview ? '切浅色画布' : '切深色画布') + '</button>' +
                '<button class="btn btn-secondary btn-xs" data-uquick="切换为瑞士网格风格">切瑞士网格</button>' +
              '</div>' +
              '<div style="display:flex;gap:8px;">' +
                '<input class="input" id="ueInput" style="flex:1;" placeholder="输入微调指令，如“把标题改成…”或“加定价区”">' +
                '<button class="btn btn-dark btn-sm" id="ueSend">发送</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="od-preview-col">' +
            '<div class="od-preview-frame">' +
              (proj.previewMode === 'code' ? renderGeneratedCode(proj, sys) : renderLiveUiPreview(proj, sys)) +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelector('#ueBack').addEventListener('click', function () { window.CS.closeEditor('ui-works'); });
    stage.querySelectorAll('[data-umode]').forEach(function (b) { b.addEventListener('click', function () { proj.previewMode = b.getAttribute('data-umode'); window.CS.render(); }); });
    stage.querySelectorAll('[data-udev]').forEach(function (b) { b.addEventListener('click', function () { proj.device = b.getAttribute('data-udev'); window.CS.render(); }); });
    stage.querySelector('#ueMd').addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(sys.designMd).catch(function () {});
      toast('已导出 DESIGN.md');
    });
    stage.querySelector('#ueExport').addEventListener('click', function () { toast('已导出 React + tokens.css 压缩包'); });

    function sendMsg(text) {
      if (!text) return;
      proj.messages.push({ role: 'user', text: text });
      var reply = '已按指令更新画布并同步 tokens.css。';
      if (text.indexOf('定价') >= 0) {
        proj.showPricing = !proj.showPricing;
        reply = proj.showPricing ? '已在页面底部追加三档透明定价区（严格遵循当前主色与圆角）。' : '已收起定价区。';
      } else if (text.indexOf('深浅') >= 0 || text.indexOf('暗色') >= 0 || text.indexOf('浅色') >= 0) {
        proj.darkPreview = !proj.darkPreview;
        reply = proj.darkPreview ? '已切换预览画布为深色高对比模式。' : '已切回纯白清透模式。';
      } else if (text.indexOf('瑞士') >= 0) {
        proj.systemId = 'ds-swiss'; proj.darkPreview = false;
        reply = '已切换至 Swiss International 风格包并重排网格。';
      } else if (text.indexOf('Linear') >= 0) {
        proj.systemId = 'ds-linear'; proj.darkPreview = true;
        reply = '已切换至 Linear Precision 风格包。';
      } else {
        proj.headline = text.slice(0, 32);
        reply = '已将主标题更新为「' + proj.headline + '」并保持规范字阶。';
      }
      proj.messages.push({ role: 'ai', text: reply });
      window.CS.render();
    }
    var inp = stage.querySelector('#ueInput');
    stage.querySelector('#ueSend').addEventListener('click', function () { sendMsg((inp.value || '').trim()); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') sendMsg((inp.value || '').trim()); });
    stage.querySelectorAll('[data-uquick]').forEach(function (b) { b.addEventListener('click', function () { sendMsg(b.getAttribute('data-uquick')); }); });
  };

  function renderGeneratedCode(proj, sys) {
    var htmlSnippet =
      '<section class="hero" data-system="' + sys.id + '">\n' +
      '  <h1>' + proj.headline + '</h1>\n' +
      '  <p>' + proj.subline + '</p>\n' +
      '  <div class="actions"><button class="btn-primary">立即开始</button></div>\n' +
      (proj.showPricing ? '  <div class="pricing-grid"><!-- Free / Pro / Studio 3-Tier Cards --></div>\n' : '') +
      '</section>';
    return '<div style="width:100%;max-width:960px;display:flex;flex-direction:column;gap:14px;">' +
      '<div><div class="od-spec-label">Generated Component</div><div class="code-box">' + esc(htmlSnippet) + '</div></div>' +
      '<div><div class="od-spec-label">DESIGN.md</div><div class="code-box">' + esc(sys.designMd) + '</div></div>' +
      '<div><div class="od-spec-label">tokens.css</div><div class="code-box">' + esc(sys.tokensCss) + '</div></div>' +
    '</div>';
  }

  function renderLiveUiPreview(proj, sys) {
    var dark = proj.darkPreview != null ? proj.darkPreview : (sys.id === 'ds-linear');
    var bg = dark ? '#0F1116' : (sys.id === 'ds-swiss' ? '#F3F2EE' : '#FFFFFF');
    var ink = dark ? '#F3F4F6' : '#0A2540';
    var sub = dark ? '#9CA3AF' : '#425466';
    var cardBg = dark ? '#171A22' : '#F8FAFC';
    var bd = dark ? '#262B38' : '#E3E8EE';
    var w = proj.device === 'mobile' ? '390px' : '100%';
    var cols = proj.device === 'mobile' ? '1fr' : 'repeat(3,1fr)';

    return '<div style="width:' + w + ';max-width:1280px;background:' + bg + ';color:' + ink + ';border:1px solid ' + bd + ';border-radius:12px;overflow:hidden;box-shadow:var(--shadow-lg);align-self:flex-start;">' +
      '<div style="height:54px;padding:0 24px;border-bottom:1px solid ' + bd + ';display:flex;align-items:center;justify-content:space-between;">' +
        '<div style="display:flex;align-items:center;gap:9px;font-weight:700;">' +
          '<span style="width:24px;height:24px;border-radius:6px;background:' + sys.bg + ';color:' + sys.fg + ';display:grid;place-items:center;font-size:12px;">' + esc(sys.glyph) + '</span>' +
          '<span>' + esc(sys.name) + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:14px;font-size:12.5px;color:' + sub + ';"><span>产品</span><span>规范</span><span>定价</span></div>' +
      '</div>' +
      '<div style="padding:' + (proj.device === 'mobile' ? '28px 20px' : '52px 48px') + ';">' +
        '<div style="max-width:640px;">' +
          '<h1 style="font-size:' + (proj.device === 'mobile' ? '26px' : '40px') + ';font-weight:800;line-height:1.15;letter-spacing:-0.03em;">' + esc(proj.headline) + '</h1>' +
          '<p style="margin-top:14px;font-size:15px;color:' + sub + ';line-height:1.6;">' + esc(proj.subline) + '</p>' +
          '<div style="display:flex;gap:10px;margin-top:22px;">' +
            '<span style="padding:10px 18px;border-radius:8px;background:' + sys.bg + ';color:' + sys.fg + ';font-size:13.5px;font-weight:600;">立即开始</span>' +
            '<span style="padding:10px 18px;border-radius:8px;border:1px solid ' + bd + ';font-size:13.5px;font-weight:500;">查看 DESIGN.md</span>' +
          '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:' + cols + ';gap:16px;margin-top:40px;">' +
          ['Design Tokens 锁定', '零偏移组件栅格', '一键同步代码仓库'].map(function (t, i) {
            return '<div style="padding:20px;border-radius:10px;background:' + cardBg + ';border:1px solid ' + bd + ';">' +
              '<div style="width:28px;height:4px;border-radius:2px;background:' + sys.palette[i % sys.palette.length].hex + ';margin-bottom:12px;"></div>' +
              '<div style="font-size:14.5px;font-weight:700;">' + t + '</div>' +
              '<div style="font-size:12.5px;color:' + sub + ';margin-top:6px;">严格读取 ' + esc(sys.fonts.display) + ' 与圆角 ' + esc(sys.radius) + '。</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        (proj.showPricing ? (
          '<div style="margin-top:36px;padding-top:32px;border-top:1px solid ' + bd + ';">' +
            '<div style="font-size:18px;font-weight:700;margin-bottom:16px;">透明定价方案</div>' +
            '<div style="display:grid;grid-template-columns:' + cols + ';gap:16px;">' +
              [{ n: 'Starter', p: '¥0', d: '个人工作区与基础风格包' }, { n: 'Pro', p: '¥149/月', d: '无限网址反推 + MCP 同步', hi: true }, { n: 'Team', p: '¥499/月', d: '多项目权限与团队规范库' }].map(function (tier) {
                return '<div style="padding:20px;border-radius:10px;background:' + cardBg + ';border:' + (tier.hi ? '2px solid ' + sys.bg : '1px solid ' + bd) + ';">' +
                  '<div style="font-size:13px;font-weight:600;color:' + sub + ';">' + tier.n + '</div>' +
                  '<div style="font-size:26px;font-weight:800;margin:8px 0;">' + tier.p + '</div>' +
                  '<div style="font-size:12.5px;color:' + sub + ';">' + tier.d + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>'
        ) : '') +
      '</div>' +
    '</div>';
  }
})();
