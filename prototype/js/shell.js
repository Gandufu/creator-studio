window.CS = window.CS || {};

(function () {
  var NAV_DOMAINS = [
    {
      id: 'image', label: '图像创作', icon: 'image', defaultRoute: 'img-studio',
      items: [
        { route: 'img-works', label: '我的作品与套图', count: function () { return window.CS.state.image.works.length; } },
        { route: 'img-studio', label: '图像生成台' },
        { route: 'img-chars', label: '角色库 (32格)', count: function () { return window.CS.state.image.characters.length; } },
        { route: 'img-refs', label: '参考图库', count: function () {
          var r = window.CS.state.image.refs;
          return r.pose.length + r.costume.length + r.portrait.length;
        } },
        { route: 'img-cases', label: '案例与提示词', count: function () { return window.CS.state.image.cases.length; } }
      ]
    },
    {
      id: 'video', label: '视频创作', icon: 'video', defaultRoute: 'vid-works',
      items: [
        { route: 'vid-works', label: '我的影片', count: function () { return window.CS.state.video.films.length; } },
        { route: 'vid-assets', label: '运镜与配音库' }
      ]
    },
    {
      id: 'ppt', label: 'PPT 演示', icon: 'ppt', defaultRoute: 'ppt-works',
      items: [
        { route: 'ppt-works', label: '我的 PPT', count: function () { return window.CS.state.ppt.decks.length; } },
        { route: 'ppt-templates', label: '母版模板库', count: function () { return window.CS.state.ppt.masters.length; } }
      ]
    },
    {
      id: 'ui', label: 'UI 风格', icon: 'ui', defaultRoute: 'ui-works',
      items: [
        { route: 'ui-works', label: 'UI 创作与项目', count: function () { return window.CS.state.ui.projects.length; } },
        { route: 'ui-systems', label: '风格包', count: function () { return window.CS.state.ui.systems.length; } },
        { route: 'ui-skills', label: '设计技能', count: function () { return window.CS.state.ui.skills.length; } }
      ]
    },
    {
      id: 'game', label: '游戏资产', icon: 'game', defaultRoute: 'game-works',
      items: [
        { route: 'game-works', label: '我的游戏资产', count: function () { return window.CS.state.game.assets.length; } },
        { route: 'game-specs', label: '引擎规范与贴图库' }
      ]
    }
  ];

  var ROUTE_META = {
    'home': { domain: null, parent: '工作台', title: '概览', scope: 'filter' },
    'img-works': { domain: 'image', parent: '图像创作', title: '我的作品与套图', scope: 'filter' },
    'img-studio': { domain: 'image', parent: '图像创作', title: '图像生成台', scope: 'save' },
    'img-chars': { domain: 'image', parent: '图像创作', title: '角色库 (32格)', scope: 'global' },
    'img-refs': { domain: 'image', parent: '图像创作', title: '参考图库', scope: 'global' },
    'img-cases': { domain: 'image', parent: '图像创作', title: '案例与提示词', scope: 'global' },
    'vid-works': { domain: 'video', parent: '视频创作', title: '我的影片', scope: 'filter' },
    'vid-assets': { domain: 'video', parent: '视频创作', title: '运镜与配音库', scope: 'global' },
    'ppt-works': { domain: 'ppt', parent: 'PPT 演示', title: '我的 PPT', scope: 'filter' },
    'ppt-templates': { domain: 'ppt', parent: 'PPT 演示', title: '母版模板库', scope: 'global' },
    'ui-works': { domain: 'ui', parent: 'UI 风格', title: 'UI 创作与项目', scope: 'filter' },
    'ui-systems': { domain: 'ui', parent: 'UI 风格', title: '风格包', scope: 'global' },
    'ui-skills': { domain: 'ui', parent: 'UI 风格', title: '设计技能', scope: 'global' },
    'game-works': { domain: 'game', parent: '游戏资产', title: '我的游戏资产', scope: 'filter' },
    'game-specs': { domain: 'game', parent: '游戏资产', title: '引擎规范与贴图库', scope: 'global' },
    'cms': { domain: null, parent: '内容发布', title: '独立图文与口播', scope: 'standalone' },
    'settings': { domain: null, parent: 'MCP 与设置', title: '接入与存储配置', scope: 'global' }
  };

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function openDialog(opts) {
    var bd = document.getElementById('dialogBackdrop');
    var box = document.getElementById('dialogBox');
    document.getElementById('dialogTitle').textContent = opts.title || '详情';
    document.getElementById('dialogBody').innerHTML = opts.body || '';
    document.getElementById('dialogFoot').innerHTML = opts.foot || '<button class="btn btn-secondary" data-close-dialog>关闭</button>';
    box.className = 'dialog' + (opts.wide ? ' wide' : '');
    bd.classList.add('open');
    if (opts.onMount) opts.onMount(document.getElementById('dialogBody'), document.getElementById('dialogFoot'));
  }

  function closeDialog() {
    document.getElementById('dialogBackdrop').classList.remove('open');
  }

  function renderSidebar() {
    var st = window.CS.state;
    var ic = window.CS.ICONS;
    var nav = document.getElementById('sbNav');
    if (!nav) return;

    var html = [];
    html.push(
      '<button class="sb-item' + (st.route === 'home' ? ' active' : '') + '" data-route="home">' +
        ic.home + '<span class="sb-label">工作台</span>' +
      '</button>'
    );

    html.push('<div class="sb-section">业务创作</div>');

    NAV_DOMAINS.forEach(function (dom) {
      var isOpen = st.expandedDomain === dom.id;
      var hasActive = dom.items.some(function (it) { return it.route === st.route; });
      html.push('<div class="sb-group' + (isOpen ? ' open' : '') + '">');
      html.push(
        '<button class="sb-item' + (hasActive && !isOpen ? ' active' : '') + '" data-domain-toggle="' + dom.id + '">' +
          ic[dom.icon] +
          '<span class="sb-label">' + dom.label + '</span>' +
          ic.chevRight +
        '</button>'
      );
      html.push('<div class="sb-sub">');
      dom.items.forEach(function (it) {
        var c = it.count ? it.count() : null;
        html.push(
          '<button class="sb-sub-item' + (st.route === it.route ? ' active' : '') + '" data-route="' + it.route + '">' +
            '<span>' + it.label + '</span>' +
            (c != null ? '<span class="sb-count">' + c + '</span>' : '') +
          '</button>'
        );
      });
      html.push('</div></div>');
    });

    html.push('<div class="sb-section">独立发布与接入</div>');
    html.push(
      '<button class="sb-item' + (st.route === 'cms' ? ' active' : '') + '" data-route="cms">' +
        ic.cms + '<span class="sb-label">内容发布 (CMS)</span>' +
        '<span class="sb-count">' + st.cms.posts.length + '</span>' +
      '</button>'
    );
    html.push(
      '<button class="sb-item' + (st.route === 'settings' ? ' active' : '') + '" data-route="settings">' +
        ic.settings + '<span class="sb-label">MCP 与设置</span>' +
      '</button>'
    );

    nav.innerHTML = html.join('');
  }

  function renderTopbar() {
    var st = window.CS.state;
    var ic = window.CS.ICONS;
    var meta = ROUTE_META[st.route] || { parent: '工作台', title: '' };
    var crumb = document.getElementById('topbarCrumb');
    if (crumb) {
      crumb.innerHTML = '<span>' + meta.parent + '</span>' +
        (meta.title ? '<span class="crumb-sep">/</span><strong>' + meta.title + '</strong>' : '');
    }

    const imageArea = meta.domain === 'image';
    document.getElementById('driveLabel').textContent = imageArea ? 'Drive 预览' : 'Drive 已同步';
    document.querySelector('.sb-user-sub').textContent = imageArea ? '本机工作区 · 原型' : '本机工作区 · Drive 已连';
    var curProj = st.projects.find(function (p) { return p.id === st.projectFilter; }) || st.projects[0];
    var ctxWrap = document.getElementById('ctxBtn') ? document.getElementById('ctxBtn').parentElement : null;
    var ctxBtn = document.getElementById('ctxBtn');
    if (ctxBtn && ctxWrap) {
      if (meta.scope === 'global' || meta.scope === 'standalone') {
        ctxBtn.style.display = 'none';
      } else {
        ctxBtn.style.display = 'inline-flex';
        var prefix = meta.scope === 'save' ? '' : '';
        var displayName = (meta.scope === 'save' && curProj.id === 'all') ? '自由草稿箱' : curProj.name;
        ctxBtn.innerHTML = ic.folder + '<span>' + prefix + window.CS.esc(displayName) + '</span>' + ic.chevDown;
      }
    }

    var ctxPop = document.getElementById('ctxPop');
    if (ctxPop) {
      ctxPop.innerHTML = st.projects.map(function (p) {
        return '<button class="pop-item' + (p.id === st.projectFilter ? ' active' : '') + '" data-set-project="' + p.id + '">' +
          '<span>' + window.CS.esc(p.name) + '</span>' +
          (p.id === st.projectFilter ? '<span style="font-size:11px;">当前</span>' : '') +
        '</button>';
      }).join('') +
      '<div class="divider"></div>' +
      '<button class="pop-item" id="newProjectBtn" style="color:var(--accent);font-weight:600;">+ 新建归档项目</button>';
    }

    // Frame Set sticky recipe indicator when browsing image refs/cases/chars
    var jumpBtn = document.getElementById('recipeJumpBtn');
    if (jumpBtn) {
      var s = st.image.studio;
      var slots = (s.mainId ? 1 : 0) + (s.charId ? 1 : 0) + (s.costumeIds.length ? 1 : 0) + (s.poseIds.length ? 1 : 0);
      var inImageBrowse = st.route === 'img-refs' || st.route === 'img-cases' || st.route === 'img-chars';
      if (inImageBrowse && slots > 0) {
        jumpBtn.style.display = 'inline-flex';
        jumpBtn.textContent = '生成台 (' + slots + '/4)';
      } else {
        jumpBtn.style.display = 'none';
      }
    }
  }

  function renderBulkBar() {
    var bar = document.getElementById('floatBar');
    var ids = window.CS.state.selectedIds;
    if (!bar) return;
    if (ids.length > 0 && !window.CS.state.activeEditor) {
      document.getElementById('floatCount').textContent = '已选 ' + ids.length + ' 项';
      bar.classList.add('show');
    } else {
      bar.classList.remove('show');
    }
  }

  function renderPager(opts) {
    var total = opts.total;
    var pageSize = opts.pageSize || 12;
    var page = opts.page || 1;
    var pages = Math.max(1, Math.ceil(total / pageSize));
    var start = total === 0 ? 0 : (page - 1) * pageSize + 1;
    var end = Math.min(total, page * pageSize);

    var nums = [];
    for (var i = 1; i <= pages; i++) {
      nums.push('<button class="pg-btn' + (i === page ? ' active' : '') + '" data-pg="' + i + '">' + i + '</button>');
    }
    return '<div class="pager-bar">' +
      '<div class="pager-left">显示 ' + start + '–' + end + ' / 共 ' + total + ' 条</div>' +
      '<div class="pager-right">' +
        '<button class="pg-btn" data-pg="' + Math.max(1, page - 1) + '">‹</button>' +
        nums.join('') +
        '<button class="pg-btn" data-pg="' + Math.min(pages, page + 1) + '">›</button>' +
      '</div>' +
    '</div>';
  }

  function openDriveModal() {
    var st = window.CS.state;
    var tree = [
      '/CreatorStudio_Workspace/',
      '├── 00_Global_Assets/',
      '│   ├── Image_Characters_32/',
      '│   ├── Image_Refs/{Pose,Costume,Scene}/',
      '│   ├── Video_Motion_Voices/',
      '│   ├── PPT_Masters/',
      '│   ├── UI_Design_Systems/',
      '│   └── Game_Engine_Specs/',
      '├── 01_Quick_Drafts/',
      '└── Projects/'
    ];
    st.projects.filter(function (p) { return p.id !== 'all' && p.id !== 'drafts'; }).forEach(function (p) {
      tree.push('    ├── ' + p.name + '/');
      tree.push('    │   ├── Images/  Videos/  PPT/  UI/  Game/');
    });

    openDialog({
      title: 'Google Drive 同步目录',
      body:
        '<div class="code-box">' + window.CS.esc(tree.join('\n')) + '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;">' +
          '<span style="font-size:13px;">状态：<strong style="color:var(--ok);">示例目录</strong></span>' +
          '<button class="btn btn-secondary btn-sm" id="goDriveSet">同步设置</button>' +
        '</div>',
      foot: '<button class="btn btn-primary" data-close-dialog>完成</button>',
      onMount: function (body) {
        var btn = body.querySelector('#goDriveSet');
        if (btn) btn.addEventListener('click', function () {
          closeDialog();
          window.CS.state.settings.tab = 'drive';
          window.CS.navigate('settings');
        });
      }
    });
  }

  function openNewProjectModal() {
    openDialog({
      title: '新建归档项目',
      body:
        '<div class="field">' +
          '<label>项目名称</label>' +
          '<input class="input" id="npName" placeholder="例如：秋季新品视觉企划" autofocus>' +
        '</div>',
      foot:
        '<button class="btn btn-secondary" data-close-dialog>取消</button>' +
        '<button class="btn btn-primary" id="npSubmit">创建项目</button>',
      onMount: function (body, foot) {
        foot.querySelector('#npSubmit').addEventListener('click', function () {
          var val = (body.querySelector('#npName').value || '').trim();
          if (!val) { toast('请输入项目名称'); return; }
          var id = 'proj-' + Date.now();
          window.CS.state.projects.push({ id: id, name: val, path: '/CreatorStudio_Workspace/Projects/' + val });
          window.CS.state.projectFilter = id;
          closeDialog();
          toast('已创建项目');
          window.CS.render();
        });
      }
    });
  }

  function renderCmdList(query) {
    var q = (query || '').trim().toLowerCase();
    var list = document.getElementById('cmdList');
    if (!list) return;
    var items = [];
    Object.keys(ROUTE_META).forEach(function (r) {
      var m = ROUTE_META[r];
      items.push({ label: m.parent + ' · ' + m.title, sub: '页面', action: function () { window.CS.navigate(r); } });
    });
    window.CS.state.image.works.forEach(function (w) {
      items.push({ label: w.title, sub: '图像作品', action: function () { window.CS.openImageWork(w); } });
    });
    window.CS.state.video.films.forEach(function (f) {
      items.push({ label: f.title, sub: '影片 · 打开剪辑器', action: function () { window.CS.openEditor('video', f.id); } });
    });
    window.CS.state.ppt.decks.forEach(function (d) {
      items.push({ label: d.title, sub: 'PPT · 打开编辑器', action: function () { window.CS.openEditor('ppt', d.id); } });
    });
    window.CS.state.ui.projects.forEach(function (p) {
      items.push({ label: p.title, sub: 'UI · 打开预览', action: function () { window.CS.openEditor('ui', p.id); } });
    });
    window.CS.state.game.assets.forEach(function (a) {
      items.push({ label: a.title, sub: '游戏资产 · 打开视口', action: function () { window.CS.openEditor('game', a.id); } });
    });

    var filtered = q ? items.filter(function (it) { return (it.label + it.sub).toLowerCase().indexOf(q) >= 0; }) : items.slice(0, 10);
    list.innerHTML = filtered.map(function (it, idx) {
      return '<button class="pop-item" data-cmd-idx="' + idx + '">' +
        '<span>' + window.CS.esc(it.label) + '</span>' +
        '<span class="muted" style="font-size:11.5px;">' + window.CS.esc(it.sub) + '</span>' +
      '</button>';
    }).join('') || '<div class="muted" style="padding:16px;text-align:center;">无匹配项</div>';

    list.querySelectorAll('[data-cmd-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-cmd-idx'));
        document.getElementById('cmdBackdrop').classList.remove('open');
        filtered[idx].action();
      });
    });
  }

  function renderFacetTree(opts) {
    // opts: { visible, groups: [{ title, nodes: [{ id, label, count, child, active }] }], tagGroups: [{ title, tags: [{ value, label, active }], expanded, expandKey }] }
    var esc = window.CS.esc;
    var parts = ['<aside class="facet-tree' + (opts.visible === false ? ' hidden' : '') + '">'];
    (opts.groups || []).forEach(function (g) {
      parts.push('<div class="facet-group">');
      parts.push('<div class="facet-head"><span>' + esc(g.title) + '</span></div>');
      g.nodes.forEach(function (n) {
        if (n.hidden) return;
        var foldBtn = n.hasChildren
          ? '<span class="tree-fold" data-tree-fold="' + esc(n.id) + '" title="折叠/展开">' + (n.folded ? '▸' : '▾') + '</span>'
          : '';
        parts.push(
          '<button class="tree-node' + (n.child ? ' child' : '') + (n.active ? ' active' : '') + '" data-tree-cat="' + esc(n.id) + '">' +
            '<span style="display:inline-flex;align-items:center;gap:4px;min-width:0;overflow:hidden;">' +
              foldBtn +
              '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(n.label) + '</span>' +
            '</span>' +
            (n.count != null ? '<span class="tree-cnt">' + n.count + '</span>' : '') +
          '</button>'
        );
      });
      parts.push('</div>');
    });
    (opts.tagGroups || []).forEach(function (tg) {
      var key = tg.expandKey || tg.title;
      var isExp = window.CS.state.tagExpandMap[key] != null ? !!window.CS.state.tagExpandMap[key] : (tg.expanded === true && tg.tags.length <= 8);
      var limit = isExp ? tg.tags.length : 8;
      var shown = tg.tags.slice(0, limit);
      parts.push('<div class="facet-group">');
      parts.push('<div class="facet-head"><span>' + esc(tg.title) + '</span>' +
        (tg.tags.length > 8 ? '<button class="btn-ghost" style="font-size:11px;color:var(--accent);" data-tag-expand="' + esc(key) + '">' + (isExp ? '收起' : '展开全部 (' + tg.tags.length + ')') + '</button>' : '') +
      '</div>');
      parts.push('<div class="tag-cloud">');
      shown.forEach(function (t) {
        parts.push('<button class="ftag' + (t.active ? ' active' : '') + '" data-tree-tag="' + esc(t.value) + '">' + esc(t.label) + '</button>');
      });
      parts.push('</div></div>');
    });
    parts.push('</aside>');
    return parts.join('');
  }

  function renderActiveFilterBar(chips) {
    if (!chips || !chips.length) return '';
    var esc = window.CS.esc;
    return '<div class="active-filters">' +
      chips.map(function (c) {
        return '<button class="af-chip" data-clear-chip="' + esc(c.key) + '"><span>' + esc(c.label) + '</span><span>×</span></button>';
      }).join('') +
      '<button class="btn btn-ghost btn-xs" data-clear-all-filters>清空筛选</button>' +
    '</div>';
  }

  window.CS.shell = {
    NAV_DOMAINS: NAV_DOMAINS,
    ROUTE_META: ROUTE_META,
    toast: toast,
    openDialog: openDialog,
    closeDialog: closeDialog,
    renderSidebar: renderSidebar,
    renderTopbar: renderTopbar,
    renderBulkBar: renderBulkBar,
    renderPager: renderPager,
    renderFacetTree: renderFacetTree,
    renderActiveFilterBar: renderActiveFilterBar,
    openDriveModal: openDriveModal,
    openNewProjectModal: openNewProjectModal,
    renderCmdList: renderCmdList
  };
})();
