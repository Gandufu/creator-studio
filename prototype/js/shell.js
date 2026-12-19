window.CS = window.CS || {};

(function () {
  var NAV_DOMAINS = [
    {
      id: 'image', label: '图像创作', icon: 'image', defaultRoute: 'img-studio',
      items: [
        { route: 'img-studio', label: 'AI创作台' },
        { route: 'img-chars', label: '人像颜值库' },
        { route: 'img-poses', label: '动作姿势库' },
        { route: 'img-wardrobes', label: '服装穿搭库' },
        { route: 'img-library', label: '成品组图库' }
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
        { route: 'ui-works', label: 'UI 作品', count: function () { return window.CS.state.ui.projects.length; } },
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
    'home': { domain: null, parent: '工作台', title: '概览' },
    'img-library': { domain:'image', parent:'图像创作', title:'成品组图库' },
    'img-works': { domain: 'image', parent: '图像创作', title: 'AI创作台' },
    'img-studio': { domain: 'image', parent: '图像创作', title: 'AI创作台' },
    'img-chars': { domain: 'image', parent: '图像创作', title: '人像颜值库' },
    'img-wardrobes': { domain: 'image', parent: '图像创作', title: '服装穿搭库' },
    'img-wardrobe': { domain: 'image', parent: '图像创作', title: '服装制作' },
    'img-poses': { domain: 'image', parent: '图像创作', title: '动作姿势库' },
    'img-pose': { domain: 'image', parent: '图像创作', title: '白模创作' },
    'img-cast': { domain: 'image', parent: '图像创作', title: '新建角色' },
    'img-card': { domain: 'image', parent: '图像创作', title: '32 格角色卡' },
    'img-refs': { domain: 'image', parent: '图像创作', title: '参考图库' },
    'img-cases': { domain: 'image', parent: '图像创作', title: '图库 · 参考图与提示词' },
    'vid-works': { domain: 'video', parent: '视频创作', title: '我的影片' },
    'vid-assets': { domain: 'video', parent: '视频创作', title: '运镜与配音库' },
    'ppt-works': { domain: 'ppt', parent: 'PPT 演示', title: '我的 PPT' },
    'ppt-templates': { domain: 'ppt', parent: 'PPT 演示', title: '母版模板库' },
    'ui-works': { domain: 'ui', parent: 'UI 风格', title: 'UI 作品' },
    'ui-systems': { domain: 'ui', parent: 'UI 风格', title: '风格包' },
    'ui-skills': { domain: 'ui', parent: 'UI 风格', title: '设计技能' },
    'game-works': { domain: 'game', parent: '游戏资产', title: '我的游戏资产' },
    'game-specs': { domain: 'game', parent: '游戏资产', title: '引擎规范与贴图库' },
    'cms': { domain: null, parent: '内容发布', title: '独立图文与口播' },
    'settings': { domain: null, parent: 'MCP 与设置', title: '接入与存储配置' }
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

    const navRoute = imageRoot(st);
    NAV_DOMAINS.forEach(function (dom) {
      var isOpen = st.expandedDomain === dom.id;
      var hasActive = dom.items.some(function (it) { return it.route === navRoute; });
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
          '<button class="sb-sub-item' + (navRoute === it.route ? ' active' : '') + '" data-route="' + it.route + '">' +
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

  function imageRoot(st) {
    if (st.route === 'img-card' || st.route === 'img-cast') return 'img-chars';
    if (st.route === 'img-wardrobe') return 'img-wardrobes';
    if (st.route === 'img-pose') return 'img-poses';
    if (['img-cases','img-refs'].includes(st.route)) return 'img-library';
    if (st.route === 'img-works') return 'img-studio';
    if (st.route === 'img-studio' && st.toolOrigin === 'library' &&
        st.desk === 'style') return 'img-library';
    return st.route;
  }

  function renderCrumb() {
    const {state:st, desks, series, esc} = window.CS;
    const crumb = document.getElementById('topbarCrumb');
    if (!crumb) return;
    const meta = ROUTE_META[st.route] || {parent:'工作台'};
    const parts = ['<span>'+esc(meta.parent)+'</span>'];
    let title = meta.title;
    if (meta.domain === 'image') {
      const root = imageRoot(st);
      if(series?.returnTitle)parts.push('<button data-up="series" title="'+esc(series.returnTitle)+'">返回组图</button>');
      const leaf = st.route === 'img-studio'
        ? (st.desk === 'series' ? series.pageTitle : desks.names[st.desk])
        : ({'img-works':'选片与定稿','img-cases':'参考图与提示词','img-refs':'参考图库','img-pose':'白模创作','img-wardrobe':'服装制作','img-cast':window.CS.characters?.draftTitle || '新建角色','img-card':st.image.characters.find(c=>c.id===st.image.activeCharId)?.name || '角色详情'})[st.route];
      if (leaf) {
        parts.push('<button data-up="'+root+'">'+ROUTE_META[root].title+'</button>');
        title = leaf;
        if (st.desk === 'board' && series.focus) {
          parts.push('<button data-up="series">组图编排</button>');
        }
      }
    }
    if (title) parts.push('<strong aria-current="page">'+esc(title)+'</strong>');
    crumb.innerHTML = parts.join('<span class="crumb-sep" aria-hidden="true">/</span>');
    crumb.querySelectorAll('[data-up]').forEach(button=>button.onclick=()=>{
      const parent=button.dataset.up;
      if (parent==='series') {
        if(st.desk==='board') return desks.nav('wire');
        return window.CS.navigate('img-studio','series');
      }
      window.CS.navigate(parent, parent==='img-studio'?'recent':null);
    });
  }

  function renderTopbar() {
    var st = window.CS.state;
    var ic = window.CS.ICONS;
    renderCrumb();

    document.getElementById('driveLabel').textContent = 'Drive 预览';
    document.querySelector('.sb-user-sub').textContent = '本机工作区 · 原型';
    // Frame Set sticky recipe indicator when browsing image refs/cases/chars
    var jumpBtn = document.getElementById('recipeJumpBtn');
    if (jumpBtn) {
      var s = st.image.studio;
      var slots = (s.mainId ? 1 : 0) + (s.charId ? 1 : 0) + (s.costumeIds.length ? 1 : 0) + (s.poseIds.length ? 1 : 0);
      var inImageBrowse = st.route === 'img-refs' || st.route === 'img-cases';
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
    var tree = [
      '/CreatorStudio_Workspace/',
      '├── 图库/',
      '│   ├── 角色卡/',
      '│   ├── 参考图/',
      '│   └── 成品/',
      '├── 图像创作/',
      '├── 视频创作/',
      '├── PPT 演示/',
      '├── UI 风格/',
      '└── 游戏资产/'
    ];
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

  function renderCmdList(query) {
    var q = (query || '').trim().toLowerCase();
    var list = document.getElementById('cmdList');
    if (!list) return;
    var items = [];
    Object.keys(ROUTE_META).forEach(function (r) {
      var m = ROUTE_META[r];
      items.push({ label: m.parent + ' · ' + m.title, sub: '页面', action: function () { window.CS.navigate(r); } });
    });
    window.CS.state.image.characters.forEach(function (c) {
      items.push({ label: c.name, sub: '角色卡', action: function () { window.CS.characters.show(c); } });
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
    renderCrumb: renderCrumb,
    renderBulkBar: renderBulkBar,
    renderPager: renderPager,
    renderFacetTree: renderFacetTree,
    renderActiveFilterBar: renderActiveFilterBar,
    openDriveModal: openDriveModal,
    renderCmdList: renderCmdList
  };
})();
