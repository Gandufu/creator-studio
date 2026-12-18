window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

(function () {
  var esc = function (s) { return window.CS.esc(s); };
  var toast = function (m) { window.CS.shell.toast(m); };
  var playTimer = null;

  function stopPlayback() {
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
  }

  // ── 1. 我的影片 (vid-works — OpenCut /projects + 左侧分类特征树) ─────────
  window.CS.views['vid-works'] = function (stage) {
    stopPlayback();
    var st = window.CS.state;
    var va = st.video;
    var all = va.films.filter(window.CS.matchProject);
    var filtered = all.filter(function (f) {
      if (va.worksCat !== 'all') {
        if (va.worksCat.indexOf('ratio:') === 0 && f.ratio !== va.worksCat.slice(6)) return false;
        if (va.worksCat.indexOf('ratio:') !== 0 && f.category !== va.worksCat) return false;
      }
      if (va.worksTag !== 'all' && (f.features || []).indexOf(va.worksTag) < 0) return false;
      return true;
    });

    var cats = ['宣发预告', '穿搭短片', '产品演示'];
    var ratios = ['16:9 横屏', '9:16 竖屏'];
    var tagList = [];
    all.forEach(function (f) { (f.features || []).forEach(function (t) { if (tagList.indexOf(t) < 0) tagList.push(t); }); });
    var chips = [];
    if (va.worksCat !== 'all') chips.push({ key: 'cat', label: '分类：' + va.worksCat.replace('ratio:', '') });
    if (va.worksTag !== 'all') chips.push({ key: 'tag', label: '特征：#' + va.worksTag });

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="page-head">' +
          '<h1 class="page-title">我的影片</h1>' +
          '<div class="head-actions">' +
            '<button class="btn btn-secondary btn-sm" id="vidToggleTree">' + (va.worksTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<button class="btn btn-secondary btn-sm" id="vidToAssets">运镜与配音库</button>' +
            '<button class="btn btn-primary btn-sm" id="vidNewBtn">+ 新建影片</button>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({
            visible: va.worksTreeOpen,
            groups: [
              {
                title: '影片类型',
                nodes: [{ id: 'all', label: '全部影片', count: all.length, active: va.worksCat === 'all' }].concat(
                  cats.map(function (c) { return { id: c, label: c, count: all.filter(function (f) { return f.category === c; }).length, active: va.worksCat === c }; })
                )
              },
              {
                title: '画幅规格',
                nodes: ratios.map(function (r) { return { id: 'ratio:' + r, label: r, count: all.filter(function (f) { return f.ratio === r; }).length, active: va.worksCat === 'ratio:' + r }; })
              }
            ],
            tagGroups: [{
              title: '镜头与剪辑特征',
              tags: tagList.map(function (t) { return { value: t, label: t, active: va.worksTag === t }; }),
              expandKey: 'vid-tags'
            }]
          }) +

          '<div class="facet-main">' +
            window.CS.shell.renderActiveFilterBar(chips) +
            '<div class="media-grid wide-cards">' +
              filtered.map(function (f) {
                var cls = f.status === '已成片' ? '' : ' draft';
                return '<div class="media-card" data-open-film="' + f.id + '">' +
                  '<div class="media-thumb">' +
                    '<img src="' + f.cover + '" alt="' + esc(f.title) + '">' +
                    '<span class="thumb-corner">' + esc(f.duration) + ' · ' + f.shots.length + ' 镜</span>' +
                    '<div class="thumb-hover">' +
                      '<button class="thumb-action" data-dl-film="' + f.id + '">导出 MP4</button>' +
                      '<button class="thumb-action primary">打开剪辑</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="media-meta">' +
                    '<div class="media-row-1">' +
                      '<div class="media-title">' + esc(f.title) + '</div>' +
                      '<span class="status-chip' + cls + '">• ' + esc(f.status) + '</span>' +
                    '</div>' +
                    '<div class="media-sub"><span>' + esc(f.category || '影片') + ' · ' + esc(f.resolution) + ' · ' + f.fps + 'fps</span><span>' + esc(f.updatedAt) + '</span></div>' +
                    '<div class="media-tags">' + (f.features || []).slice(0, 3).map(function (t) { return '<span class="mtag">' + esc(t) + '</span>'; }).join('') + '</div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelector('#vidToggleTree').addEventListener('click', function () { va.worksTreeOpen = !va.worksTreeOpen; window.CS.render(); });
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) { b.addEventListener('click', function () { va.worksCat = b.getAttribute('data-tree-cat'); window.CS.render(); }); });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-tree-tag'); va.worksTag = va.worksTag === v ? 'all' : v; window.CS.render(); }); });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-clear-chip') === 'cat') va.worksCat = 'all'; else va.worksTag = 'all'; window.CS.render(); }); });
    var ca = stage.querySelector('[data-clear-all-filters]');
    if (ca) ca.addEventListener('click', function () { va.worksCat = 'all'; va.worksTag = 'all'; window.CS.render(); });
    stage.querySelector('#vidToAssets').addEventListener('click', function () { window.CS.navigate('vid-assets'); });
    stage.querySelector('#vidNewBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '新建影片工程',
        body:
          '<div class="field" style="margin-bottom:12px;"><label>影片名称</label><input class="input" id="nfName" placeholder="例如：春季新品 15 秒竖屏短片"></div>' +
          '<div class="fs-form-grid">' +
            '<div class="field"><label>影片类型</label><select class="select" id="nfCat"><option>宣发预告</option><option>穿搭短片</option><option>产品演示</option></select></div>' +
            '<div class="field"><label>画幅与帧率</label><select class="select" id="nfSpec"><option value="1920×1080">横屏 16:9 · 1080p</option><option value="1080×1920">竖屏 9:16 · 1080p</option></select></div>' +
          '</div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="nfGo">进入编辑</button>',
        onMount: function (body, foot) {
          foot.querySelector('#nfGo').addEventListener('click', function () {
            var name = (body.querySelector('#nfName').value || '').trim() || '未命名影片';
            var cat = body.querySelector('#nfCat').value;
            var res = body.querySelector('#nfSpec').value;
            var id = 'vid-' + Date.now();
            st.video.films.unshift({
              id: id, title: name, category: cat, ratio: res === '1080×1920' ? '9:16 竖屏' : '16:9 横屏',
              features: [cat, '首尾帧衔接'],
              projectId: st.projectFilter === 'all' ? 'drafts' : st.projectFilter,
              cover: window.CS.IMG.dawn, duration: '00:08', resolution: res, fps: 24,
              status: '分镜中', updatedAt: '刚刚', mode: 'storyboard', activeShotId: 'sh-n1', activeClipId: 'clip-0', playhead: 0,
              shots: [{
                id: 'sh-n1', index: 1, title: '开场入画', duration: '4.0s',
                startFrame: window.CS.IMG.dawn, chainPrev: false, camera: '缓慢推进 Dolly In',
                voice: '林晚 · 冷冽旁白', line: '输入本镜旁白或动作指令', adoptedTake: 0,
                takes: [
                  { id: 't1', label: 'Take A', img: window.CS.IMG.dawn, score: '角色一致 97%' },
                  { id: 't2', label: 'Take B', img: window.CS.IMG.ridge, score: '角色一致 93%' },
                  { id: 't3', label: 'Take C', img: window.CS.IMG.rain, score: '角色一致 89%' }
                ]
              }]
            });
            window.CS.shell.closeDialog();
            window.CS.openEditor('video', id);
          });
        }
      });
    });

    stage.querySelectorAll('[data-dl-film]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); toast('已导出 MP4 成片到本地'); }); });
    stage.querySelectorAll('[data-open-film]').forEach(function (c) { c.addEventListener('click', function () { window.CS.openEditor('video', c.getAttribute('data-open-film')); }); });
  };

  // ── 2. 运镜与配音库 (vid-assets — 支持真实添加运镜/声线/LUT) ─────────────
  window.CS.views['vid-assets'] = function (stage) {
    stopPlayback();
    var va = window.CS.state.video;
    var tab = va.assetsTab;
    var list = va.assets[tab] || [];

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('camera', '运镜模板', va.assets.camera.length, tab) +
            tabBtn('voice', '角色声线', va.assets.voice.length, tab) +
            tabBtn('audio', 'LUT 与音效', va.assets.audio.length, tab) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-primary btn-sm" id="vaAddBtn">+ 新增视频素材</button>' +
          '</div>' +
        '</div>' +

        '<div class="skill-grid">' +
          list.map(function (item) {
            return '<div class="skill-card">' +
              '<div class="skill-badge">' + (tab === 'camera' ? 'CAM' : tab === 'voice' ? 'VOX' : 'SFX') + '</div>' +
              '<div class="skill-body">' +
                '<div class="skill-name">' + esc(item.name) + '</div>' +
                '<div class="skill-desc">' + esc(item.spec) + ' · ' + esc(item.motion) + '</div>' +
              '</div>' +
              '<button class="btn btn-secondary btn-sm" data-va-test="' + esc(item.name) + '">' + (tab === 'camera' ? '预览轨迹' : '试听') + '</button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { va.assetsTab = b.getAttribute('data-tab'); window.CS.render(); }); });
    stage.querySelector('#vaAddBtn').addEventListener('click', function () {
      var label = tab === 'camera' ? '运镜模板' : tab === 'voice' ? '克隆声线' : 'LUT / 音效';
      window.CS.shell.openDialog({
        title: '新增' + label,
        body:
          '<div class="field" style="margin-bottom:10px;"><label>名称</label><input class="input" id="nvaName" placeholder="例如：低机位希区柯克变焦 / 霓虹赛博 LUT"></div>' +
          '<div class="field" style="margin-bottom:10px;"><label>参数规格</label><input class="input" id="nvaSpec" placeholder="例如：焦段 35mm · 缓推 20% 或 128BPM"></div>' +
          '<div class="field"><label>适用场景说明</label><input class="input" id="nvaDesc" placeholder="简述适用镜头类型"></div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="nvaGo">保存</button>',
        onMount: function (body, foot) {
          foot.querySelector('#nvaGo').addEventListener('click', function () {
            var n = (body.querySelector('#nvaName').value || '').trim();
            if (!n) { toast('请输入名称'); return; }
            va.assets[tab].unshift({
              id: tab + '-' + Date.now(), name: n,
              spec: (body.querySelector('#nvaSpec').value || '').trim() || '自定义参数',
              motion: (body.querySelector('#nvaDesc').value || '').trim() || '已就绪'
            });
            window.CS.shell.closeDialog();
            window.CS.render();
            toast('已加入' + label + '库，影片编辑器可直接选用');
          });
        }
      });
    });
    stage.querySelectorAll('[data-va-test]').forEach(function (b) { b.addEventListener('click', function () { toast('正在预览：' + b.getAttribute('data-va-test')); }); });
  };

  function calcTotalSec(film) {
    return film.shots.reduce(function (sum, s) { return sum + (parseFloat(s.duration) || 4); }, 0);
  }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ── 3. FULL-SCREEN OPENCUT EDITOR (Storyboard <-> Timeline NLE) ──────────
  window.CS.views['vid-editor'] = function (stage, filmId) {
    var st = window.CS.state;
    var film = st.video.films.find(function (f) { return f.id === filmId; }) || st.video.films[0];
    var ic = window.CS.ICONS;
    var activeShotIdx = Math.max(0, film.shots.findIndex(function (s) { return s.id === film.activeShotId; }));
    var activeShot = film.shots[activeShotIdx] || film.shots[0];
    var activeTake = activeShot.takes[activeShot.adoptedTake] || activeShot.takes[0];
    var totalSec = calcTotalSec(film);
    film.duration = fmtTime(totalSec);

    stage.className = 'stage no-scroll';
    stage.innerHTML =
      '<div class="editor-shell">' +
        '<header class="editor-bar">' +
          '<div class="editor-bar-left">' +
            '<button class="btn btn-ghost btn-sm" id="veBack">' + ic.back + '<span>我的影片</span></button>' +
            '<span class="muted">/</span>' +
            '<strong style="font-size:14px;">' + esc(film.title) + '</strong>' +
            '<span class="muted" style="font-size:12px;">' + esc(film.resolution) + ' · ' + film.fps + 'fps · ' + esc(film.duration) + '</span>' +
          '</div>' +
          '<div class="editor-bar-center">' +
            '<div class="seg-switch">' +
              '<button class="seg-btn' + (film.mode === 'storyboard' ? ' active' : '') + '" data-vmode="storyboard">分镜拍片</button>' +
              '<button class="seg-btn' + (film.mode === 'timeline' ? ' active' : '') + '" data-vmode="timeline">剪辑时间轴</button>' +
            '</div>' +
          '</div>' +
          '<div class="editor-bar-right">' +
            '<button class="btn btn-secondary btn-sm" id="veSave">保存工程</button>' +
            '<button class="btn btn-primary btn-sm" id="veExport">导出 MP4</button>' +
          '</div>' +
        '</header>' +

        (film.mode === 'storyboard' ? renderStoryboard(film, st.video.assets) : renderTimeline(film, activeShot, activeTake, st.video.assets, totalSec)) +
      '</div>';

    stage.querySelector('#veBack').addEventListener('click', function () { stopPlayback(); window.CS.closeEditor('vid-works'); });
    stage.querySelectorAll('[data-vmode]').forEach(function (b) {
      b.addEventListener('click', function () { stopPlayback(); film.mode = b.getAttribute('data-vmode'); window.CS.render(); });
    });
    stage.querySelector('#veSave').addEventListener('click', function () { film.updatedAt = '刚刚'; toast('影片工程已保存并同步 Drive'); });
    stage.querySelector('#veExport').addEventListener('click', function () {
      stopPlayback();
      film.status = '已成片';
      toast('已渲染并导出 ' + film.title + '.mp4');
    });

    // Storyboard interactions (inline edit + frame picker from Image Works + real reshoot + delete)
    stage.querySelectorAll('[data-pick-take]').forEach(function (el) {
      el.addEventListener('click', function () {
        var parts = el.getAttribute('data-pick-take').split(':');
        var shot = film.shots.find(function (s) { return s.id === parts[0]; });
        if (shot) { shot.adoptedTake = Number(parts[1]); window.CS.render(); toast('已采纳该候选进时间轴'); }
      });
    });
    stage.querySelectorAll('[data-chain-shot]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var shot = film.shots.find(function (s) { return s.id === chk.getAttribute('data-chain-shot'); });
        if (shot) { shot.chainPrev = chk.checked; toast(shot.chainPrev ? '已锁死上一镜尾帧衔接' : '已解除首尾帧衔接'); }
      });
    });
    stage.querySelectorAll('[data-sb-cam]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var shot = film.shots.find(function (s) { return s.id === sel.getAttribute('data-sb-cam'); });
        if (shot) shot.camera = sel.value;
      });
    });
    stage.querySelectorAll('[data-sb-voice]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var shot = film.shots.find(function (s) { return s.id === sel.getAttribute('data-sb-voice'); });
        if (shot) shot.voice = sel.value;
      });
    });
    stage.querySelectorAll('[data-sb-line]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var shot = film.shots.find(function (s) { return s.id === inp.getAttribute('data-sb-line'); });
        if (shot) shot.line = inp.value;
      });
    });
    stage.querySelectorAll('[data-pick-frame]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var shot = film.shots.find(function (s) { return s.id === btn.getAttribute('data-pick-frame'); });
        if (!shot) return;
        var works = st.image.works;
        window.CS.shell.openDialog({
          title: '从图像作品选择首帧',
          wide: true,
          body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;">' +
            works.map(function (w) {
              return '<div class="media-card" data-use-wframe="' + w.cover + '">' +
                '<div class="media-thumb"><img src="' + w.cover + '"></div>' +
                '<div class="media-meta"><div class="media-title" style="font-size:12.5px;">' + esc(w.title) + '</div></div>' +
              '</div>';
            }).join('') +
          '</div>',
          foot: '<button class="btn btn-secondary" data-close-dialog>取消</button>',
          onMount: function (body) {
            body.querySelectorAll('[data-use-wframe]').forEach(function (c) {
              c.addEventListener('click', function () {
                var img = c.getAttribute('data-use-wframe');
                shot.startFrame = img;
                shot.takes[shot.adoptedTake].img = img;
                window.CS.shell.closeDialog();
                window.CS.render();
                toast('已更新本镜首帧');
              });
            });
          }
        });
      });
    });
    stage.querySelectorAll('[data-reshoot]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var shot = film.shots.find(function (s) { return s.id === btn.getAttribute('data-reshoot'); });
        if (!shot) return;
        var pool = [window.CS.IMG.rain, window.CS.IMG.ridge, window.CS.IMG.dawn, window.CS.IMG.light, window.CS.IMG.fabric];
        var shift = Math.floor(Math.random() * pool.length);
        shot.takes.forEach(function (tk, i) {
          tk.img = pool[(shift + i) % pool.length];
          tk.score = '角色一致 ' + (94 + ((shift + i) % 5)) + '%';
        });
        window.CS.render();
        toast('已重新生成 3 条候选片段（角色锁保持）');
      });
    });
    stage.querySelectorAll('[data-del-shot]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (film.shots.length <= 1) { toast('影片至少保留 1 个镜头'); return; }
        var id = btn.getAttribute('data-del-shot');
        film.shots = film.shots.filter(function (s) { return s.id !== id; });
        film.activeShotId = film.shots[0].id;
        window.CS.render();
      });
    });
    var addShot = stage.querySelector('#veAddShot');
    if (addShot) addShot.addEventListener('click', function () {
      var n = film.shots.length + 1;
      film.shots.push({
        id: 'sh-' + Date.now(), index: n, title: '延展过渡镜头', duration: '4.0s',
        startFrame: window.CS.IMG.ridge, chainPrev: true, camera: '缓慢推进 Dolly In',
        voice: '林晚 · 冷冽旁白', line: '新增分镜台词', adoptedTake: 0,
        takes: [
          { id: 't1', label: 'Take A', img: window.CS.IMG.ridge, score: '角色一致 97%' },
          { id: 't2', label: 'Take B', img: window.CS.IMG.dawn, score: '角色一致 94%' },
          { id: 't3', label: 'Take C', img: window.CS.IMG.rain, score: '角色一致 90%' }
        ]
      });
      window.CS.render();
      toast('已新增镜头 0' + n);
    });

    // Timeline interactions (live animated playhead + extend clip)
    stage.querySelectorAll('[data-tl-shot]').forEach(function (el) {
      el.addEventListener('click', function () {
        stopPlayback();
        film.activeShotId = el.getAttribute('data-tl-shot');
        var idx = film.shots.findIndex(function (s) { return s.id === film.activeShotId; });
        film.playhead = Math.round((idx / Math.max(1, film.shots.length)) * 100);
        window.CS.render();
      });
    });
    var extBtn = stage.querySelector('#nleExtend');
    if (extBtn) extBtn.addEventListener('click', function () {
      var cur = parseFloat(activeShot.duration) || 4;
      activeShot.duration = (cur + 2).toFixed(1) + 's';
      window.CS.render();
      toast('已向后延展当前镜头 +2.0s');
    });
    var playBtn = stage.querySelector('#nlePlay');
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        if (playTimer) {
          stopPlayback();
          playBtn.innerHTML = ic.play + '<span>播放</span>';
          return;
        }
        playBtn.innerHTML = '<span>❚❚ 暂停</span>';
        playTimer = setInterval(function () {
          film.playhead = ((film.playhead || 0) + 2) % 100;
          var phEl = stage.querySelector('#tlPlayhead');
          if (phEl) phEl.style.left = 'calc(98px + (100% - 112px) * ' + (film.playhead / 100) + ')';
          var shotIdx = Math.min(film.shots.length - 1, Math.floor((film.playhead / 100) * film.shots.length));
          var curShot = film.shots[shotIdx];
          var curTake = curShot.takes[curShot.adoptedTake] || curShot.takes[0];
          var monImg = stage.querySelector('#nleMonImg');
          var monSub = stage.querySelector('.nle-sub-overlay');
          var tc = stage.querySelector('#nleTimecode');
          if (monImg && monImg.getAttribute('src') !== curTake.img) monImg.setAttribute('src', curTake.img);
          if (monSub) monSub.textContent = curShot.line;
          if (tc) tc.textContent = fmtTime((film.playhead / 100) * totalSec) + ' / ' + fmtTime(totalSec);
        }, 120);
      });
    }
    var subInp = stage.querySelector('#nleSubLine');
    if (subInp) subInp.addEventListener('input', function (e) {
      activeShot.line = e.target.value;
      var ov = stage.querySelector('.nle-sub-overlay');
      if (ov) ov.textContent = e.target.value;
    });
    var camSel = stage.querySelector('#nleCamSel');
    if (camSel) camSel.addEventListener('change', function (e) { activeShot.camera = e.target.value; toast('已切换运镜：' + e.target.value); });
  };

  function renderStoryboard(film, assets) {
    return '<div class="sb-shot-list">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;">' +
        '<div style="font-size:14.5px;font-weight:700;">分镜多 Take 择优（共 ' + film.shots.length + ' 镜 · 总长 ' + esc(film.duration) + '）</div>' +
        '<button class="btn btn-primary btn-sm" id="veAddShot">+ 新增镜头</button>' +
      '</div>' +
      film.shots.map(function (sh, i) {
        return '<div class="shot-row">' +
          '<div style="display:flex;flex-direction:column;gap:8px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;">' +
              '<strong>镜 0' + (i + 1) + ' · ' + esc(sh.title) + '</strong>' +
              '<div style="display:flex;align-items:center;gap:6px;">' +
                '<span class="muted" style="font-size:12px;">' + esc(sh.duration) + '</span>' +
                (film.shots.length > 1 ? '<button class="btn btn-ghost btn-xs" data-del-shot="' + sh.id + '">删除</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="field"><label>运镜</label><select class="select" style="height:30px;font-size:12.5px;" data-sb-cam="' + sh.id + '">' +
              assets.camera.map(function (c) { return '<option' + (c.name === sh.camera ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label>配音声线</label><select class="select" style="height:30px;font-size:12.5px;" data-sb-voice="' + sh.id + '">' +
              assets.voice.map(function (v) { return '<option' + (v.name === sh.voice ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label>台词 / 字幕</label><input class="input" style="height:30px;font-size:12.5px;" data-sb-line="' + sh.id + '" value="' + esc(sh.line) + '"></div>' +
            (i > 0 ? '<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-2);cursor:pointer;"><input type="checkbox" data-chain-shot="' + sh.id + '"' + (sh.chainPrev ? ' checked' : '') + '> 尾帧无缝接上镜</label>' : '') +
            '<div style="display:flex;gap:6px;margin-top:2px;">' +
              '<button class="btn btn-secondary btn-xs" data-pick-frame="' + sh.id + '">选首帧</button>' +
              '<button class="btn btn-secondary btn-xs" data-reshoot="' + sh.id + '">重拍 3 条候选</button>' +
            '</div>' +
          '</div>' +
          '<div class="take-strip">' +
            sh.takes.map(function (tk, tIdx) {
              var ok = sh.adoptedTake === tIdx;
              return '<div class="take-card' + (ok ? ' adopted' : '') + '" data-pick-take="' + sh.id + ':' + tIdx + '">' +
                '<img src="' + tk.img + '" alt="' + esc(tk.label) + '">' +
                '<div class="take-foot">' +
                  '<span style="font-weight:600;">' + esc(tk.label) + '</span>' +
                  '<span style="color:' + (ok ? 'var(--accent)' : 'var(--ink-3)') + ';font-weight:' + (ok ? '600' : '400') + ';">' + (ok ? '已采纳' : esc(tk.score)) + '</span>' +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>';
  }

  function renderTimeline(film, activeShot, activeTake, assets, totalSec) {
    var ph = film.playhead || 0;
    return '<div class="nle-top">' +
      '<div class="nle-pane">' +
        '<div class="nle-pane-head"><span>已采纳素材池</span><span class="muted">' + film.shots.length + ' 镜</span></div>' +
        '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:8px;">' +
          film.shots.map(function (sh, idx) {
            var tk = sh.takes[sh.adoptedTake] || sh.takes[0];
            return '<button class="master-item' + (sh.id === activeShot.id ? ' active' : '') + '" data-tl-shot="' + sh.id + '" style="padding:7px;">' +
              '<div class="master-ico" style="width:56px;height:36px;border-radius:6px;"><img src="' + tk.img + '"></div>' +
              '<div class="master-meta"><div class="master-name">镜 0' + (idx + 1) + ' · ' + esc(sh.title) + '</div><div class="master-sub">' + esc(sh.duration) + ' · ' + esc(tk.label) + '</div></div>' +
            '</button>';
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="nle-monitor">' +
        '<div class="nle-screen">' +
          '<img id="nleMonImg" src="' + activeTake.img + '" alt="预览">' +
          '<div class="nle-sub-overlay">' + esc(activeShot.line) + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:12px;color:#d1d5db;font-size:12.5px;">' +
          '<button class="btn btn-primary btn-xs" id="nlePlay">' + window.CS.ICONS.play + '<span>播放</span></button>' +
          '<span class="mono" id="nleTimecode">' + fmtTime((ph / 100) * totalSec) + ' / ' + fmtTime(totalSec) + '</span>' +
          '<span style="color:#9ca3af;">' + esc(activeShot.camera) + '</span>' +
        '</div>' +
      '</div>' +

      '<div class="nle-pane">' +
        '<div class="nle-pane-head"><span>镜头属性</span><span class="muted">' + esc(activeShot.duration) + '</span></div>' +
        '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:12px;">' +
          '<div class="field"><label>运镜曲线</label><select class="select" id="nleCamSel">' +
            assets.camera.map(function (c) { return '<option' + (c.name === activeShot.camera ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label>角色配音</label><select class="select">' +
            assets.voice.map(function (v) { return '<option' + (v.name === activeShot.voice ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label>字幕文本（实时同步画面）</label><textarea class="textarea" id="nleSubLine" rows="3">' + esc(activeShot.line) + '</textarea></div>' +
          '<div class="field"><label>调色 LUT</label><select class="select"><option>Kodak 2383 冷暖电影 LUT</option><option>自然原色 Rec.709</option></select></div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="nle-timeline">' +
      '<div class="tl-bar">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<span>多轨时间轴 · 120 BPM 节拍吸附已开</span>' +
          '<button class="btn btn-secondary btn-xs" id="nleExtend">+ 延展当前镜 2s</button>' +
        '</div>' +
        '<span class="mono">00:00  ·  ' + fmtTime(totalSec * 0.25) + '  ·  ' + fmtTime(totalSec * 0.5) + '  ·  ' + fmtTime(totalSec * 0.75) + '  ·  ' + fmtTime(totalSec) + '</span>' +
      '</div>' +
      '<div class="tl-tracks">' +
        '<div class="tl-playhead" id="tlPlayhead" style="left:calc(98px + (100% - 112px) * ' + (ph / 100) + ');"></div>' +
        '<div class="tl-row"><div class="tl-label">V1 视频轨</div><div class="tl-lane">' +
          film.shots.map(function (sh, i) {
            return '<div class="tl-clip video' + (sh.id === activeShot.id ? ' active' : '') + '" data-tl-shot="' + sh.id + '" style="flex:' + (parseFloat(sh.duration) || 4) + ';">镜 0' + (i + 1) + ' · ' + esc(sh.title) + ' (' + esc(sh.duration) + ')</div>';
          }).join('') +
        '</div></div>' +
        '<div class="tl-row"><div class="tl-label">A1 配音轨</div><div class="tl-lane">' +
          film.shots.map(function (sh) {
            return '<div class="tl-clip audio" data-tl-shot="' + sh.id + '" style="flex:' + (parseFloat(sh.duration) || 4) + ';">' + esc(sh.voice) + '</div>';
          }).join('') +
        '</div></div>' +
        '<div class="tl-row"><div class="tl-label">A2 BGM</div><div class="tl-lane">' +
          '<div class="tl-clip audio" style="flex:1;opacity:.85;">Rain & Synth Pulse 120BPM · 节拍吸附点已对齐</div>' +
        '</div></div>' +
        '<div class="tl-row"><div class="tl-label">T1 字幕轨</div><div class="tl-lane">' +
          film.shots.map(function (sh) {
            return '<div class="tl-clip sub" data-tl-shot="' + sh.id + '" style="flex:' + (parseFloat(sh.duration) || 4) + ';">' + esc(sh.line) + '</div>';
          }).join('') +
        '</div></div>' +
      '</div>' +
    '</div>';
  }

  function tabBtn(id, label, count, active) {
    return '<button class="tab' + (id === active ? ' active' : '') + '" data-tab="' + id + '"><span>' + label + '</span><span class="cnt">' + count + '</span></button>';
  }
})();
