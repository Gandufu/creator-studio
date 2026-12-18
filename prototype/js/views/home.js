window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views['home'] = function (stage) {
  var st = window.CS.state;
  var esc = window.CS.esc;
  var ic = window.CS.ICONS;
  var matchP = window.CS.matchProject;

  var quickEntries = [
    { id: 'img-studio', icon: 'image', title: '图像合成', sub: '32格角色 + 白模换装与成组套图', action: function () { window.CS.navigate('img-studio'); } },
    { id: 'vid-works', icon: 'video', title: '视频创作', sub: '分镜多 Take 择优 + 多轨时间轴', action: function () { window.CS.navigate('vid-works'); } },
    { id: 'ppt-works', icon: 'ppt', title: 'PPT 演示', sub: '真实母版约束 + 原生 PPTX 导出', action: function () { window.CS.navigate('ppt-works'); } },
    { id: 'ui-works', icon: 'ui', title: 'UI 风格', sub: 'Design System 规范包 + 页面生成', action: function () { window.CS.navigate('ui-works'); } },
    { id: 'game-works', icon: 'game', title: '游戏资产', sub: '3D 拓扑绑骨 + VFX 序列帧 + 像素', action: function () { window.CS.navigate('game-works'); } }
  ];

  // Collect recent works across the 5 domains (read-only launcher; each opens its own domain)
  var recents = [];
  st.image.works.filter(matchP).slice(0, 3).forEach(function (w) {
    recents.push({
      title: w.title, domain: '图像', sub: w.model + ' · ' + w.updatedAt, status: w.status,
      thumb: w.cover, corner: w.kind === 'set' ? w.count + ' 张' : '',
      open: function () { window.CS.openImageWork(w); }
    });
  });
  st.video.films.filter(matchP).slice(0, 2).forEach(function (f) {
    recents.push({
      title: f.title, domain: '视频', sub: f.duration + ' · ' + f.updatedAt, status: f.status,
      thumb: f.cover, corner: f.duration,
      open: function () { window.CS.openEditor('video', f.id); }
    });
  });
  st.ppt.decks.filter(matchP).slice(0, 2).forEach(function (d) {
    var m = st.ppt.masters.find(function (x) { return x.id === d.masterId; }) || st.ppt.masters[0];
    recents.push({
      title: d.title, domain: 'PPT', sub: d.slides.length + ' 页 · ' + d.updatedAt, status: d.status,
      customThumb: '<div style="width:100%;height:100%;background:' + m.bg + ';color:' + m.ink + ';padding:18px;display:flex;flex-direction:column;justify-content:center;gap:6px;">' +
        '<div style="width:28px;height:4px;border-radius:2px;background:' + m.accent + ';"></div>' +
        '<div style="font-size:14px;font-weight:700;line-height:1.3;">' + esc(d.slides[0].title) + '</div>' +
        '<div style="font-size:11px;opacity:0.65;">' + esc(m.name) + '</div>' +
      '</div>',
      corner: d.slides.length + ' 页',
      open: function () { window.CS.openEditor('ppt', d.id); }
    });
  });
  st.ui.projects.filter(matchP).slice(0, 2).forEach(function (p) {
    var sys = st.ui.systems.find(function (s) { return s.id === p.systemId; }) || st.ui.systems[0];
    recents.push({
      title: p.title, domain: 'UI', sub: sys.name + ' · ' + p.updatedAt, status: '就绪',
      customThumb: '<div style="width:100%;height:100%;background:' + sys.palette[3].hex + ';padding:14px;display:flex;flex-direction:column;justify-content:space-between;">' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
          '<span style="width:18px;height:18px;border-radius:5px;background:' + sys.bg + ';color:' + sys.fg + ';display:grid;place-items:center;font-size:10px;font-weight:700;">' + esc(sys.glyph) + '</span>' +
          '<span style="font-size:11px;font-weight:600;color:#111827;">' + esc(sys.name) + '</span>' +
        '</div>' +
        '<div style="font-size:13px;font-weight:700;color:#111827;line-height:1.35;">' + esc(p.headline) + '</div>' +
        '<div style="height:6px;width:42%;border-radius:3px;background:' + sys.bg + ';"></div>' +
      '</div>',
      corner: p.kind,
      open: function () { window.CS.openEditor('ui', p.id); }
    });
  });
  st.game.assets.filter(matchP).slice(0, 2).forEach(function (a) {
    recents.push({
      title: a.title, domain: '游戏', sub: a.engine + ' · ' + a.updatedAt, status: a.status,
      thumb: a.cover, corner: a.kind.toUpperCase(),
      open: function () { window.CS.openEditor('game', a.id); }
    });
  });

  stage.className = 'stage';
  stage.innerHTML =
    '<div class="page-wide">' +
      '<div class="page-head">' +
        '<h1 class="page-title">工作台</h1>' +
        '<div class="head-actions">' +
          '<button class="btn btn-secondary" id="homeNewProj">+ 新建归档项目</button>' +
          '<button class="btn btn-primary" id="homeGoStudio">打开图像合成台</button>' +
        '</div>' +
      '</div>' +

      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-bottom:28px;">' +
        quickEntries.map(function (q, idx) {
          return '<button class="panel" data-quick="' + idx + '" style="text-align:left;display:flex;align-items:flex-start;gap:12px;transition:border-color .14s;">' +
            '<div style="width:34px;height:34px;border-radius:8px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;flex-shrink:0;">' + ic[q.icon] + '</div>' +
            '<div style="min-width:0;">' +
              '<div style="font-size:14px;font-weight:600;color:var(--ink-1);">' + esc(q.title) + '</div>' +
              '<div style="font-size:12px;color:var(--ink-3);margin-top:2px;">' + esc(q.sub) + '</div>' +
            '</div>' +
          '</button>';
        }).join('') +
      '</div>' +

      '<div class="page-head" style="margin-bottom:14px;">' +
        '<h2 style="font-size:15.5px;font-weight:700;">最近作品</h2>' +
        '<span class="muted" style="font-size:12.5px;">共 ' + recents.length + ' 项</span>' +
      '</div>' +

      '<div class="media-grid">' +
        recents.map(function (r, idx) {
          var statusCls = (r.status === '草稿' || r.status === '编辑中' || r.status === '分镜中') ? ' draft' : '';
          return '<div class="media-card" data-recent="' + idx + '">' +
            '<div class="media-thumb">' +
              (r.customThumb ? r.customThumb : '<img src="' + r.thumb + '" alt="' + esc(r.title) + '">') +
              (r.corner ? '<span class="thumb-corner">' + esc(r.corner) + '</span>' : '') +
              '<div class="thumb-hover"><span class="thumb-action primary">打开</span></div>' +
            '</div>' +
            '<div class="media-meta">' +
              '<div class="media-row-1">' +
                '<div class="media-title">' + esc(r.title) + '</div>' +
                '<span class="status-chip' + statusCls + '">• ' + esc(r.status) + '</span>' +
              '</div>' +
              '<div class="media-sub"><span>' + esc(r.domain) + ' · ' + esc(r.sub) + '</span></div>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

  stage.querySelector('#homeNewProj').addEventListener('click', window.CS.shell.openNewProjectModal);
  stage.querySelector('#homeGoStudio').addEventListener('click', function () { window.CS.navigate('img-studio'); });
  stage.querySelectorAll('[data-quick]').forEach(function (el) {
    el.addEventListener('click', function () {
      quickEntries[Number(el.getAttribute('data-quick'))].action();
    });
  });
  stage.querySelectorAll('[data-recent]').forEach(function (el) {
    el.addEventListener('click', function () {
      recents[Number(el.getAttribute('data-recent'))].open();
    });
  });
};
