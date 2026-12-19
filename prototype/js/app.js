window.CS = window.CS || {};

(function () {
  function navigate(route, desk) {
    var st = window.CS.state;
    if (route === 'img-studio' && desk === 'wardrobe') { route='img-wardrobe'; desk=null; }
    if (route === 'img-studio' && desk === 'pose') { route='img-pose'; desk=null; }
    if (route === 'img-studio' && desk === 'character') {
      route = 'img-card';
      desk = null;
    }
    if ((st.route === 'img-card' || st.route === 'img-cast') && route !== st.route &&
        window.CS.characters.pendingExit(()=>navigate(route,desk))) return;
    if (st.route.startsWith('img-')) window.CS.imageTools.persist();
    window.CS.series?.beforeNavigate(route,desk);
    st.toolOrigin = route === 'img-studio' && st.route === 'img-library' &&
      desk === 'style' ? 'library' : null;
    st.activeEditor = null;
    st.selectedIds = [];
    if (route !== 'img-studio' || st.route !== route) st.desk = 'generate';
    if (desk) st.desk = desk;
    else if (route === 'img-studio') st.desk = 'recent';
    st.route = route;
    var meta = window.CS.shell.ROUTE_META[route];
    st.expandedDomain = (meta && meta.domain) ? meta.domain : null;
    render();
  }

  function openEditor(type, id) {
    var st = window.CS.state;
    st.selectedIds = [];
    st.activeEditor = { type: type, id: id };
    render();
  }

  function closeEditor(fallbackRoute) {
    window.CS.state.activeEditor = null;
    if (fallbackRoute) window.CS.state.route = fallbackRoute;
    render();
  }

  function syncStudioUrl(st) {
    if (location.protocol === 'file:' || st.activeEditor) return;
    const url = new URL(location.href);
    const params = url.searchParams;
    if (!['img-studio','img-library'].includes(st.route) && !['img-studio','img-library'].includes(params.get('route'))) return;
    if (params.get('route') !== st.route || st.route==='img-studio' && params.get('work') !== st.desk) {
      for (const key of ['work', 'editor', 'sample', 'view', 'album', 'character']) params.delete(key);
    }
    params.set('route', st.route);
    if (st.route === 'img-studio') params.set('work', st.desk);
    params.set('theme', st.theme);
    const quickReview = st.desk === 'review' && st.wireReview === null;
    if (url.href !== location.href || quickReview !== !!history.state?.quickReview) {
      history.replaceState({ ...history.state, quickReview }, '', url);
    }
  }

  function render() {
    var st = window.CS.state;
    window.CS.disposeBoard?.();
    window.CS.disposeWire?.();
    if(st.route==='img-studio'&&st.desk==='board')window.CS.light.ensure();
    window.CS.imageSession.syncReview();
    var app = document.getElementById('app');
    var stage = document.getElementById('stage');

    document.documentElement.setAttribute('data-theme', st.theme);
    app.classList.toggle('fullscreen-mode', !!st.activeEditor);
    if (st.route !== 'img-studio' || st.activeEditor) st.selection = null;

    if (st.activeEditor) {
      var viewMap = { video: 'vid-editor', ppt: 'ppt-editor', ui: 'ui-editor', game: 'game-editor' };
      var fn = window.CS.views[viewMap[st.activeEditor.type]];
      if (fn) fn(stage, st.activeEditor.id);
    } else {
      window.CS.shell.renderSidebar();
      window.CS.shell.renderTopbar();
      var viewFn = window.CS.views[st.route] || window.CS.views['home'];
      if (viewFn) viewFn(stage);
    }

    window.CS.shell.renderBulkBar();
    syncStudioUrl(st);
    bindShellDynamicEvents();
  }

  function bindShellDynamicEvents() {
    var st = window.CS.state;

    // Sidebar domain accordion toggle
    document.querySelectorAll('[data-domain-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        var domId = btn.getAttribute('data-domain-toggle');
        var dom = window.CS.shell.NAV_DOMAINS.find(function (d) { return d.id === domId; });
        if (st.expandedDomain === domId) {
          st.expandedDomain = null;
          window.CS.shell.renderSidebar();
          bindShellDynamicEvents();
        } else {
          st.expandedDomain = domId;
          if (dom) navigate(dom.defaultRoute, dom.id === 'image' ? 'recent' : null);
        }
      };
    });

    // Sidebar route buttons
    document.querySelectorAll('[data-route]').forEach(function (btn) {
      btn.onclick = function () {
        if (btn.dataset.route === 'img-library') window.CS.hub.viewState('gallery',{albums:true}).albumId = '';
        navigate(btn.dataset.route, btn.dataset.route === 'img-studio' ? 'recent' : null);
      };
    });

    // Facet controls
    document.querySelectorAll('[data-tag-expand]').forEach(function (btn) {
      btn.onclick = function () {
        var k = btn.getAttribute('data-tag-expand');
        st.tagExpandMap[k] = !st.tagExpandMap[k];
        render();
      };
    });
    document.querySelectorAll('[data-tree-fold]').forEach(function (el) {
      el.onclick = function (e) {
        e.stopPropagation();
        var k = el.getAttribute('data-tree-fold');
        st.treeFoldMap[k] = !st.treeFoldMap[k];
        render();
      };
    });

  }

  function boot() {
    document.getElementById('toggleSidebar').addEventListener('click', function () {
      document.getElementById('app').classList.toggle('sidebar-collapsed');
    });

    document.getElementById('driveBtn').addEventListener('click', window.CS.shell.openDriveModal);
    document.getElementById('recipeJumpBtn').addEventListener('click', function () { navigate('img-studio'); });

    document.getElementById('themeBtn').addEventListener('click', function () {
      window.CS.state.theme = window.CS.state.theme === 'light' ? 'dark' : 'light';
      render();
    });

    // Dialog close handlers
    document.getElementById('closeDialog').addEventListener('click', window.CS.shell.closeDialog);
    document.getElementById('dialogBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'dialogBackdrop' || e.target.hasAttribute('data-close-dialog')) {
        window.CS.shell.closeDialog();
      }
    });

    // Command palette (⌘K)
    var cmdBd = document.getElementById('cmdBackdrop');
    var cmdInp = document.getElementById('cmdInput');
    function openCmd() {
      cmdBd.classList.add('open');
      cmdInp.value = '';
      window.CS.shell.renderCmdList('');
      setTimeout(function () { cmdInp.focus(); }, 20);
    }
    document.getElementById('cmdBtn').addEventListener('click', openCmd);
    cmdInp.addEventListener('input', function () { window.CS.shell.renderCmdList(cmdInp.value); });
    cmdBd.addEventListener('click', function (e) { if (e.target === cmdBd) cmdBd.classList.remove('open'); });
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); }
      if (e.key === 'Escape') { cmdBd.classList.remove('open'); window.CS.shell.closeDialog(); }
    });

    // Bulk bar
    document.querySelectorAll('[data-bulk]').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-bulk');
        var st = window.CS.state;
        if (act === 'clear') { st.selectedIds = []; render(); return; }
        window.CS.imageTools.bulk(act);
      });
    });

    // Support URL hash / query for easy QA screenshots (e.g. ?route=ui-systems&theme=dark)
    var params = new URLSearchParams(window.location.search);
    window.CS.state.desk=params.get('work') || 'recent';
    if (params.get('route') === 'img-studio') {
      if (params.get('work')==='ai') window.CS.state.desk='recent';
      if (params.has('sample') && window.CS.state.desk==='recent' || params.get('work')==='generate') window.CS.state.desk='create';
    }
    if (window.CS.state.desk === 'review' && history.state?.quickReview) window.CS.state.wireReview = null;
    if (params.get('theme')) window.CS.state.theme = params.get('theme');
    if (params.get('editor')) {
      var ep = params.get('editor').split(':');
      openEditor(ep[0], ep[1]);
      return;
    }
    if (params.get('route') === 'img-card' && params.has('character')) {
      const card = window.CS.state.image.characters.find(c=>c.id===params.get('character'));
      if(card) window.CS.state.image.activeCharId=card.id;
    }
    if (params.get('route') && window.CS.shell.ROUTE_META[params.get('route')]) {
      navigate(params.get('route'),params.get('route')==='img-studio'?window.CS.state.desk:null);
      return;
    }

    render();
  }

  window.CS.navigate = navigate;
  window.CS.openEditor = openEditor;
  window.CS.closeEditor = closeEditor;
  window.CS.render = render;

  document.addEventListener('DOMContentLoaded', async ()=>{await window.CS.imageReady;window.CS.series.seed();window.CS.atlas.seed();window.CS.albums.seed();window.CS.series.loadDemo();await window.CS.creator.init();boot();});
})();
