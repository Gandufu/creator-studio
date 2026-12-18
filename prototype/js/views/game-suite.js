window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

(function () {
  var esc = function (s) { return window.CS.esc(s); };
  var toast = function (m) { window.CS.shell.toast(m); };
  var animTimer = null;

  function stopAnim() {
    if (animTimer) { clearInterval(animTimer); animTimer = null; }
  }

  // ── 1. 我的游戏资产 (game-works — Tripo Studio + 左侧分类与引擎特征树) ───
  window.CS.views['game-works'] = function (stage) {
    stopAnim();
    var st = window.CS.state;
    var gm = st.game;
    var all = gm.assets.filter(window.CS.matchProject);
    var list = all.filter(function (a) {
      if (gm.worksFilter !== 'all' && a.kind !== gm.worksFilter) return false;
      if (gm.worksCat !== 'all') {
        if (gm.worksCat.indexOf('eng:') === 0 && a.engine !== gm.worksCat.slice(4)) return false;
        if (gm.worksCat.indexOf('eng:') !== 0 && a.category !== gm.worksCat) return false;
      }
      if (gm.worksTag !== 'all' && (a.features || []).indexOf(gm.worksTag) < 0) return false;
      return true;
    });

    var cats = ['3D 角色', '3D 道具', 'VFX 特效', '2D 像素'];
    var engines = ['Unity URP', 'UE5 Nanite', 'Godot 4'];
    var tags = [];
    all.forEach(function (a) { (a.features || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
    var chips = [];
    if (gm.worksCat !== 'all') chips.push({ key: 'cat', label: '分类：' + gm.worksCat.replace('eng:', '') });
    if (gm.worksTag !== 'all') chips.push({ key: 'tag', label: '特征：#' + gm.worksTag });

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('all', '全部', all.length, gm.worksFilter) +
            tabBtn('3d', '3D 角色与道具', all.filter(function (a) { return a.kind === '3d'; }).length, gm.worksFilter) +
            tabBtn('vfx', 'VFX 序列帧', all.filter(function (a) { return a.kind === 'vfx'; }).length, gm.worksFilter) +
            tabBtn('pixel', '2D 像素图集', all.filter(function (a) { return a.kind === 'pixel'; }).length, gm.worksFilter) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-secondary btn-sm" id="gmToggleTree">' + (gm.worksTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<button class="btn btn-secondary btn-sm" id="gmToSpecs">引擎规范库</button>' +
            '<button class="btn btn-primary btn-sm" id="gmNewBtn">+ 新建资产</button>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({
            visible: gm.worksTreeOpen,
            groups: [
              {
                title: '资产分类',
                nodes: [{ id: 'all', label: '全部资产', count: all.length, active: gm.worksCat === 'all' }].concat(
                  cats.map(function (c) { return { id: c, label: c, count: all.filter(function (a) { return a.category === c; }).length, active: gm.worksCat === c }; })
                )
              },
              {
                title: '目标引擎',
                nodes: engines.map(function (e) { return { id: 'eng:' + e, label: e, count: all.filter(function (a) { return a.engine === e; }).length, active: gm.worksCat === 'eng:' + e }; })
              }
            ],
            tagGroups: [{
              title: '工业特征标签',
              tags: tags.map(function (t) { return { value: t, label: t, active: gm.worksTag === t }; }),
              expandKey: 'gm-tags'
            }]
          }) +

          '<div class="facet-main">' +
            window.CS.shell.renderActiveFilterBar(chips) +
            '<div class="media-grid wide-cards">' +
              list.map(function (a) {
                var specTxt = a.kind === '3d' ? (a.polyCount.toLocaleString() + ' 面 · ' + a.pbr) : (a.vfxGrid || a.pixelSize);
                return '<div class="media-card" data-open-gm="' + a.id + '">' +
                  '<div class="media-thumb">' +
                    '<img src="' + a.cover + '" alt="' + esc(a.title) + '">' +
                    '<span class="thumb-corner">' + esc(a.category || a.kind.toUpperCase()) + ' · ' + esc(a.engine) + '</span>' +
                    '<div class="thumb-hover">' +
                      '<button class="thumb-action" data-dl-gm="' + a.id + '">下载引擎包</button>' +
                      '<button class="thumb-action primary">打开视口</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="media-meta">' +
                    '<div class="media-row-1">' +
                      '<div class="media-title">' + esc(a.title) + '</div>' +
                      '<span class="status-chip' + (a.status === '草稿' ? ' draft' : '') + '">• ' + esc(a.status) + '</span>' +
                    '</div>' +
                    '<div class="media-sub"><span>' + esc(specTxt) + '</span><span>' + esc(a.updatedAt) + '</span></div>' +
                    '<div class="media-tags">' + (a.features || []).slice(0, 3).map(function (t) { return '<span class="mtag">' + esc(t) + '</span>'; }).join('') + '</div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { gm.worksFilter = b.getAttribute('data-tab'); window.CS.render(); }); });
    stage.querySelector('#gmToggleTree').addEventListener('click', function () { gm.worksTreeOpen = !gm.worksTreeOpen; window.CS.render(); });
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) { b.addEventListener('click', function () { gm.worksCat = b.getAttribute('data-tree-cat'); window.CS.render(); }); });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-tree-tag'); gm.worksTag = gm.worksTag === v ? 'all' : v; window.CS.render(); }); });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-clear-chip') === 'cat') gm.worksCat = 'all'; else gm.worksTag = 'all'; window.CS.render(); }); });
    var ca = stage.querySelector('[data-clear-all-filters]');
    if (ca) ca.addEventListener('click', function () { gm.worksCat = 'all'; gm.worksTag = 'all'; window.CS.render(); });
    stage.querySelector('#gmToSpecs').addEventListener('click', function () { window.CS.navigate('game-specs'); });
    stage.querySelector('#gmNewBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '新建游戏资产',
        body:
          '<div class="field" style="margin-bottom:12px;"><label>资产名称</label><input class="input" id="ngName" placeholder="例如：机甲长剑道具 / 火焰冲击波 VFX"></div>' +
          '<div class="fs-form-grid">' +
            '<div class="field"><label>资产分类</label><select class="select" id="ngKind"><option value="3d">3D 角色 / 道具</option><option value="vfx">VFX 透明序列帧</option><option value="pixel">2D 像素动画</option></select></div>' +
            '<div class="field"><label>目标引擎规范</label><select class="select" id="ngEng"><option>Unity URP</option><option>UE5 Nanite</option><option>Godot 4</option></select></div>' +
          '</div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="ngGo">创建并打开视口</button>',
        onMount: function (body, foot) {
          foot.querySelector('#ngGo').addEventListener('click', function () {
            var name = (body.querySelector('#ngName').value || '').trim() || '新建游戏资产';
            var kind = body.querySelector('#ngKind').value;
            var eng = body.querySelector('#ngEng').value;
            var cat = kind === '3d' ? '3D 道具' : kind === 'vfx' ? 'VFX 特效' : '2D 像素';
            var id = 'gm-' + Date.now();
            gm.assets.unshift({
              id: id, kind: kind, category: cat, features: [cat, eng], title: name, projectId: st.projectFilter === 'all' ? 'drafts' : st.projectFilter,
              cover: kind === 'vfx' ? window.CS.IMG.rain : window.CS.IMG.pose, engine: eng, polyCount: kind === '3d' ? 18500 : 0, maxPoly: 35000,
              rigged: kind === '3d', pbr: kind === '3d' ? '2K PBR' : 'Alpha PNG', viewMode: kind === '3d' ? 'pbr' : kind,
              yaw: 15, status: '草稿', updatedAt: '刚刚', vfxGrid: '4×4 (16 帧 · 24fps)', pixelSize: '64×64px · 8 Frames',
              checks: ['基础拓扑检查通过', '导出目录规范已匹配 ' + eng]
            });
            window.CS.shell.closeDialog();
            window.CS.openEditor('game', id);
          });
        }
      });
    });
    stage.querySelectorAll('[data-dl-gm]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); toast('已下载 Unity/UE5 完整引擎资产包 (.zip)'); }); });
    stage.querySelectorAll('[data-open-gm]').forEach(function (c) { c.addEventListener('click', function () { window.CS.openEditor('game', c.getAttribute('data-open-gm')); }); });
  };

  // ── 2. 引擎规范与贴图库 (game-specs) ─────────────────────────────────────
  window.CS.views['game-specs'] = function (stage) {
    stopAnim();
    var gm = window.CS.state.game;
    var tab = gm.specsTab;

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('engines', '引擎 TA 规范', gm.specs.engines.length, tab) +
            tabBtn('materials', 'PBR 材质球', gm.specs.materials.length, tab) +
            tabBtn('vfx', '噪声与像素色板', gm.specs.vfx.length, tab) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-primary btn-sm" id="gsAddBtn">+ 新增规范/贴图</button>' +
          '</div>' +
        '</div>' +

        (tab === 'engines' ? (
          '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px;">' +
            gm.specs.engines.map(function (e) {
              return '<div class="panel" style="display:flex;flex-direction:column;gap:8px;">' +
                '<div style="font-size:15px;font-weight:700;">' + esc(e.name) + '</div>' +
                '<div style="font-size:13px;color:var(--ink-2);">面数预算：' + esc(e.budget) + '</div>' +
                '<div style="font-size:13px;color:var(--ink-2);">骨骼与坐标：' + esc(e.rig) + '</div>' +
                '<div style="font-size:13px;color:var(--ink-3);">贴图通道：' + esc(e.textures) + '</div>' +
              '</div>';
            }).join('') +
          '</div>'
        ) : (
          '<div class="media-grid">' +
            (gm.specs[tab] || []).map(function (m) {
              return '<div class="media-card">' +
                '<div class="media-thumb square"><img src="' + m.thumb + '" alt="' + esc(m.name) + '"></div>' +
                '<div class="media-meta"><div class="media-title">' + esc(m.name) + '</div><div class="media-sub"><span>' + esc(m.meta) + '</span></div></div>' +
              '</div>';
            }).join('') +
          '</div>'
        )) +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { gm.specsTab = b.getAttribute('data-tab'); window.CS.render(); }); });
    stage.querySelector('#gsAddBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '新增引擎规范 / 贴图',
        body:
          '<div class="field" style="margin-bottom:10px;"><label>名称</label><input class="input" id="ngsName" placeholder="例如：风格化赛璐璐材质 / 移动端低面数规范"></div>' +
          '<div class="field"><label>规格参数</label><input class="input" id="ngsMeta" placeholder="例如：角色 ≤ 12k 面 · 2K ORM 贴图"></div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="ngsGo">保存</button>',
        onMount: function (body, foot) {
          foot.querySelector('#ngsGo').addEventListener('click', function () {
            var n = (body.querySelector('#ngsName').value || '').trim();
            if (!n) return;
            var meta = (body.querySelector('#ngsMeta').value || '').trim() || '自定义规范';
            if (tab === 'engines') gm.specs.engines.push({ id: 'eng-' + Date.now(), name: n, budget: meta, rig: 'Humanoid 标准', textures: '2K PBR' });
            else gm.specs[tab].unshift({ id: tab + '-' + Date.now(), name: n, meta: meta, thumb: window.CS.IMG.fabric });
            window.CS.shell.closeDialog();
            window.CS.render();
            toast('已入库引擎规范与贴图库');
          });
        }
      });
    });
  };

  // ── 3. FULL-SCREEN TRIPO VIEWPORT (真 3D / VFX 透明棋盘格 / 2D 像素分态) ───
  window.CS.views['game-editor'] = function (stage, assetId) {
    stopAnim();
    var gm = window.CS.state.game;
    var asset = gm.assets.find(function (a) { return a.id === assetId; }) || gm.assets[0];
    var ic = window.CS.ICONS;
    if (asset.frameIdx == null) asset.frameIdx = 0;
    if (asset.fps == null) asset.fps = asset.kind === 'pixel' ? 12 : 24;

    var budgetExceeded = asset.kind === '3d' && asset.maxPoly && asset.polyCount > asset.maxPoly;

    stage.className = 'stage no-scroll';
    stage.innerHTML =
      '<div class="editor-shell">' +
        '<header class="editor-bar">' +
          '<div class="editor-bar-left">' +
            '<button class="btn btn-ghost btn-sm" id="geBack">' + ic.back + '<span>游戏资产</span></button>' +
            '<span class="muted">/</span>' +
            '<strong style="font-size:14px;">' + esc(asset.title) + '</strong>' +
            '<span class="muted" style="font-size:12px;">' + esc(asset.category) + ' · ' + esc(asset.engine) + '</span>' +
          '</div>' +
          '<div class="editor-bar-right">' +
            (asset.kind === '3d' ? '<button class="btn btn-secondary btn-sm" id="gePushPose">推送至图像白模库</button>' : '') +
            '<button class="btn btn-primary btn-sm" id="geExport">导出引擎包</button>' +
          '</div>' +
        '</header>' +

        '<div class="game-editor-grid">' +
          renderViewportBody(asset) +

          '<div class="nle-pane" style="border-left:1px solid var(--border);border-right:none;">' +
            '<div class="nle-pane-head"><span>' + (asset.kind === '3d' ? '拓扑与引擎质检' : asset.kind === 'vfx' ? '序列帧与 Shader 参数' : '像素网格与调色板') + '</span>' +
              '<span style="color:' + (budgetExceeded ? 'var(--warn)' : 'var(--ok)') + ';">' + (budgetExceeded ? '超面数预算' : '通过') + '</span>' +
            '</div>' +
            '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:14px;">' +
              '<div class="field"><label>目标引擎规范</label><select class="select" id="geEng">' +
                ['Unity URP', 'UE5 Nanite', 'Godot 4'].map(function (e) { return '<option' + (e === asset.engine ? ' selected' : '') + '>' + e + '</option>'; }).join('') +
              '</select></div>' +

              (asset.kind === '3d' ? (
                '<div class="field"><label>四边面重拓扑预算：<strong>' + asset.polyCount.toLocaleString() + ' 面</strong>（上限 ' + (asset.maxPoly || 35000).toLocaleString() + '）</label>' +
                  '<input type="range" id="gePoly" min="5000" max="50000" step="500" value="' + asset.polyCount + '">' +
                '</div>' +
                '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">' +
                  '<input type="checkbox" id="geRig"' + (asset.rigged ? ' checked' : '') + '><span>Humanoid 标准自动绑骨</span>' +
                '</label>'
              ) : (
                '<div class="field"><label>播放帧率</label><select class="select" id="geFps">' +
                  [8, 12, 24, 30].map(function (f) { return '<option value="' + f + '"' + (f === asset.fps ? ' selected' : '') + '>' + f + ' fps</option>'; }).join('') +
                '</select></div>'
              )) +

              '<div class="divider"></div>' +
              '<div>' +
                '<div class="od-spec-label">入引擎自动检查</div>' +
                '<div style="display:flex;flex-direction:column;gap:7px;">' +
                  asset.checks.map(function (ck) {
                    return '<div style="font-size:12.5px;display:flex;align-items:center;gap:7px;"><span class="dot"></span><span>' + esc(ck) + '</span></div>';
                  }).join('') +
                '</div>' +
              '</div>' +

              '<div class="divider"></div>' +
              '<div>' +
                '<div class="od-spec-label">本地工程直拉 (MCP)</div>' +
                '<div class="code-box" style="font-size:11.5px;">space_download_local(\n  asset_id="' + esc(asset.id) + '",\n  target="Assets/' + (asset.kind === '3d' ? 'Models' : asset.kind === 'vfx' ? 'VFX' : 'Sprites') + '/"\n)</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelector('#geBack').addEventListener('click', function () { stopAnim(); window.CS.closeEditor('game-works'); });
    stage.querySelector('#geExport').addEventListener('click', function () { asset.status = '可入引擎'; toast('已打包导出 ' + asset.engine + ' 引擎资源包 (.zip)'); });
    var pushPose = stage.querySelector('#gePushPose');
    if (pushPose) pushPose.addEventListener('click', function () {
      window.CS.state.image.refs.pose.unshift({
        id: 'ref-p-' + Date.now(), name: asset.title + ' · ' + (asset.yaw || 0) + '° 白模',
        body: '全身', action: '自定义', views: ['斜前', '正面', '侧面'], variants: ['素体白模', '深度图'],
        thumb: asset.cover, prompt: '3D viewport captured mannequin pose at yaw ' + (asset.yaw || 0) + ' deg'
      });
      toast('已推送为素体白模至「图像 → 参考图库」');
    });
    stage.querySelectorAll('[data-gview]').forEach(function (b) { b.addEventListener('click', function () { asset.viewMode = b.getAttribute('data-gview'); window.CS.render(); }); });
    var yawEl = stage.querySelector('#geYaw');
    if (yawEl) yawEl.addEventListener('input', function (e) { asset.yaw = Number(e.target.value); window.CS.render(); });
    var spinBtn = stage.querySelector('#geAutoSpin');
    if (spinBtn) spinBtn.addEventListener('click', function () {
      if (animTimer) { stopAnim(); spinBtn.textContent = '自动旋转'; return; }
      spinBtn.textContent = '停止旋转';
      animTimer = setInterval(function () {
        asset.yaw = ((asset.yaw || 0) + 4) > 45 ? -45 : (asset.yaw || 0) + 4;
        var card = stage.querySelector('#ge3dCard');
        var lbl = stage.querySelector('#geYawLbl');
        if (card) card.style.transform = 'perspective(900px) rotateY(' + asset.yaw + 'deg)';
        if (lbl) lbl.textContent = asset.yaw + '°';
      }, 90);
    });
    var framePlay = stage.querySelector('#geFramePlay');
    if (framePlay) framePlay.addEventListener('click', function () {
      if (animTimer) { stopAnim(); framePlay.textContent = '播放序列帧'; return; }
      framePlay.textContent = '暂停播放';
      var total = asset.kind === 'vfx' ? 16 : 8;
      animTimer = setInterval(function () {
        asset.frameIdx = (asset.frameIdx + 1) % total;
        stage.querySelectorAll('[data-sframe]').forEach(function (cell) {
          var on = Number(cell.getAttribute('data-sframe')) === asset.frameIdx;
          cell.style.borderColor = on ? '#5b86ff' : 'rgba(255,255,255,0.14)';
          cell.style.opacity = on ? '1' : '0.45';
        });
        var fl = stage.querySelector('#geFrameLbl');
        if (fl) fl.textContent = '第 ' + (asset.frameIdx + 1) + ' / ' + total + ' 帧';
      }, Math.round(1000 / Math.max(4, asset.fps)));
    });
    stage.querySelector('#geEng').addEventListener('change', function (e) { asset.engine = e.target.value; window.CS.render(); });
    var poly = stage.querySelector('#gePoly');
    if (poly) poly.addEventListener('input', function (e) { asset.polyCount = Number(e.target.value); window.CS.render(); });
    var rig = stage.querySelector('#geRig');
    if (rig) rig.addEventListener('change', function (e) { asset.rigged = e.target.checked; toast(asset.rigged ? '已启用自动绑骨' : '已关闭绑骨'); });
    var fpsEl = stage.querySelector('#geFps');
    if (fpsEl) fpsEl.addEventListener('change', function (e) { asset.fps = Number(e.target.value); window.CS.render(); });
  };

  function renderViewportBody(asset) {
    if (asset.kind === 'vfx') {
      var cells = [];
      for (var i = 0; i < 16; i++) {
        cells.push('<div data-sframe="' + i + '" style="aspect-ratio:1/1;border-radius:6px;overflow:hidden;border:2px solid ' + (i === asset.frameIdx ? '#5b86ff' : 'rgba(255,255,255,0.14)') + ';opacity:' + (i === asset.frameIdx ? '1' : '0.48') + ';position:relative;">' +
          '<img src="' + asset.cover + '" style="width:100%;height:100%;object-fit:cover;filter:hue-rotate(' + (i * 18) + 'deg) saturate(1.3);">' +
          '<span style="position:absolute;bottom:3px;right:5px;font-size:10px;color:#fff;font-family:var(--font-mono);">' + (i + 1) + '</span>' +
        '</div>');
      }
      return '<div class="game-viewport checker-bg">' +
        '<div class="game-hud-top"><span style="color:#f3f4f6;font-size:12.5px;font-weight:600;">Alpha 透明通道棋盘格 · ' + esc(asset.vfxGrid) + '</span><span id="geFrameLbl" class="mono" style="color:#9ca3af;font-size:12px;">第 ' + (asset.frameIdx + 1) + ' / 16 帧</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(4,120px);gap:10px;padding:18px;border-radius:14px;background:rgba(12,15,22,0.55);border:1px solid rgba(255,255,255,0.12);">' + cells.join('') + '</div>' +
        '<div class="game-hud-bot"><button class="btn btn-primary btn-xs" id="geFramePlay">播放序列帧</button><span class="mono">' + asset.fps + ' fps</span></div>' +
      '</div>';
    }

    if (asset.kind === 'pixel') {
      var frames = [];
      for (var j = 0; j < 8; j++) {
        frames.push('<div data-sframe="' + j + '" style="width:86px;height:86px;border-radius:6px;overflow:hidden;border:2px solid ' + (j === asset.frameIdx ? '#5b86ff' : 'rgba(255,255,255,0.16)') + ';opacity:' + (j === asset.frameIdx ? '1' : '0.5') + ';">' +
          '<img src="' + asset.cover + '" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;filter:contrast(1.25);">' +
        '</div>');
      }
      return '<div class="game-viewport checker-bg">' +
        '<div class="game-hud-top"><span style="color:#f3f4f6;font-size:12.5px;font-weight:600;">整数像素网格 · ' + esc(asset.pixelSize) + '</span><span id="geFrameLbl" class="mono" style="color:#9ca3af;font-size:12px;">第 ' + (asset.frameIdx + 1) + ' / 8 帧</span></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:18px;">' +
          '<div style="width:260px;height:260px;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,0.2);"><img src="' + asset.cover + '" style="width:100%;height:100%;object-fit:cover;image-rendering:pixelated;filter:contrast(1.2);"></div>' +
          '<div style="display:flex;gap:8px;">' + frames.join('') + '</div>' +
        '</div>' +
        '<div class="game-hud-bot"><button class="btn btn-primary btn-xs" id="geFramePlay">播放序列帧</button><span class="mono">' + asset.fps + ' fps · 16色索引</span></div>' +
      '</div>';
    }

    var filterStyle = asset.viewMode === 'clay' ? 'grayscale(1) contrast(1.08) brightness(1.06)' :
                      asset.viewMode === 'wire' ? 'grayscale(1) contrast(1.5) invert(0.08)' :
                      asset.viewMode === 'rig' ? 'brightness(0.75) contrast(1.1)' : 'none';
    return '<div class="game-viewport">' +
      '<div class="game-hud-top">' +
        '<div class="seg-switch" style="background:rgba(17,24,39,.72);border-color:rgba(255,255,255,.12);">' +
          ['pbr:PBR 材质', 'clay:素体白模', 'wire:四边线框', 'rig:Humanoid 骨骼'].map(function (kv) {
            var p = kv.split(':');
            return '<button class="seg-btn' + (asset.viewMode === p[0] ? ' active' : '') + '" data-gview="' + p[0] + '" style="' + (asset.viewMode === p[0] ? '' : 'color:#d1d5db;') + '">' + p[1] + '</button>';
          }).join('') +
        '</div>' +
        '<span style="color:#9ca3af;font-size:12px;" class="mono">' + asset.polyCount.toLocaleString() + ' Tris · ' + asset.pbr + '</span>' +
      '</div>' +
      '<div id="ge3dCard" style="position:relative;width:440px;max-width:72%;aspect-ratio:4/5;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.14);box-shadow:0 30px 80px rgba(0,0,0,.55);transform:perspective(900px) rotateY(' + (asset.yaw || 0) + 'deg);transition:transform .12s;">' +
        '<img src="' + asset.cover + '" style="width:100%;height:100%;object-fit:cover;filter:' + filterStyle + ';">' +
        (asset.viewMode === 'rig' ? '<svg viewBox="0 0 200 250" style="position:absolute;inset:0;width:100%;height:100%;"><g stroke="#38bdf8" stroke-width="2.5" fill="#fff"><line x1="100" y1="35" x2="100" y2="128"/><line x1="55" y1="68" x2="145" y2="68"/><line x1="55" y1="68" x2="40" y2="120"/><line x1="145" y1="68" x2="160" y2="120"/><line x1="100" y1="128" x2="78" y2="225"/><line x1="100" y1="128" x2="122" y2="225"/><circle cx="100" cy="35" r="4"/><circle cx="100" cy="68" r="4"/><circle cx="100" cy="128" r="4"/><circle cx="55" cy="68" r="3.5"/><circle cx="145" cy="68" r="3.5"/></g></svg>' : '') +
      '</div>' +
      '<div class="game-hud-bot">' +
        '<button class="btn btn-secondary btn-xs" id="geAutoSpin" style="background:rgba(255,255,255,.1);border:none;color:#fff;">自动旋转</button>' +
        '<input type="range" id="geYaw" min="-45" max="45" value="' + (asset.yaw || 0) + '" style="width:160px;">' +
        '<span id="geYawLbl" class="mono">' + (asset.yaw || 0) + '°</span>' +
      '</div>' +
    '</div>';
  }

  function tabBtn(id, label, count, active) {
    return '<button class="tab' + (id === active ? ' active' : '') + '" data-tab="' + id + '"><span>' + label + '</span><span class="cnt">' + count + '</span></button>';
  }
})();
