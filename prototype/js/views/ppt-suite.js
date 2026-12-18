window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

(function () {
  var esc = function (s) { return window.CS.esc(s); };
  var toast = function (m) { window.CS.shell.toast(m); };

  // ── 1. 我的 PPT (ppt-works — Word/Presenton 模板条 + 左侧分类特征树) ───
  window.CS.views['ppt-works'] = function (stage) {
    var st = window.CS.state;
    var pt = st.ppt;
    var all = pt.decks.filter(window.CS.matchProject);
    var masters = pt.masters;

    var decks = all.filter(function (d) {
      if (pt.worksCat !== 'all' && d.category !== pt.worksCat) return false;
      if (pt.worksTag !== 'all' && (d.features || []).indexOf(pt.worksTag) < 0) return false;
      return true;
    });
    var cats = ['宣发结案', '产品方案', '视觉提案'];
    var tags = [];
    all.forEach(function (d) { (d.features || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
    var chips = [];
    if (pt.worksCat !== 'all') chips.push({ key: 'cat', label: '场景：' + pt.worksCat });
    if (pt.worksTag !== 'all') chips.push({ key: 'tag', label: '特征：#' + pt.worksTag });

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="page-head">' +
          '<h1 class="page-title">新建演示文稿</h1>' +
          '<div class="head-actions">' +
            '<button class="btn btn-secondary btn-sm" id="pptAllTpl">全部母版 (' + masters.length + ')</button>' +
            '<button class="btn btn-primary btn-sm" id="pptAiNew">从提纲 AI 生成</button>' +
          '</div>' +
        '</div>' +

        '<div class="template-strip">' +
          '<button class="tpl-card" id="pptBlank">' +
            '<div class="tpl-thumb" style="background:var(--bg-surface-2);color:var(--accent);font-size:28px;font-weight:300;">+</div>' +
            '<div class="tpl-foot">空白演示<span>16:9</span></div>' +
          '</button>' +
          masters.slice(0, 4).map(function (m) {
            return '<button class="tpl-card" data-use-master="' + m.id + '">' +
              '<div class="tpl-thumb" style="background:' + m.bg + ';color:' + m.ink + ';padding:14px;flex-direction:column;align-items:flex-start;justify-content:center;gap:5px;">' +
                '<div style="width:26px;height:3px;border-radius:2px;background:' + m.accent + ';"></div>' +
                '<div style="font-size:13px;font-weight:700;">' + esc(m.name) + '</div>' +
                '<div style="font-size:10px;opacity:0.6;">' + esc(m.layouts.slice(0, 3).join(' · ')) + '</div>' +
              '</div>' +
              '<div class="tpl-foot">' + esc(m.name) + '<span>' + esc(m.category) + '</span></div>' +
            '</button>';
          }).join('') +
        '</div>' +

        '<div class="page-head" style="margin-bottom:14px;">' +
          '<h2 style="font-size:16px;font-weight:700;">我的 PPT</h2>' +
          '<div class="head-actions">' +
            '<button class="btn btn-secondary btn-xs" id="pptToggleTree">' + (pt.worksTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<span class="muted" style="font-size:12.5px;">共 ' + decks.length + ' 份</span>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({
            visible: pt.worksTreeOpen,
            groups: [{
              title: '文稿场景分类',
              nodes: [{ id: 'all', label: '全部文稿', count: all.length, active: pt.worksCat === 'all' }].concat(
                cats.map(function (c) { return { id: c, label: c, count: all.filter(function (d) { return d.category === c; }).length, active: pt.worksCat === c }; })
              )
            }],
            tagGroups: [{
              title: '风格与版式特征',
              tags: tags.map(function (t) { return { value: t, label: t, active: pt.worksTag === t }; }),
              expandKey: 'ppt-tags'
            }]
          }) +

          '<div class="facet-main">' +
            window.CS.shell.renderActiveFilterBar(chips) +
            '<div class="media-grid wide-cards">' +
              decks.map(function (d) {
                var m = masters.find(function (x) { return x.id === d.masterId; }) || masters[0];
                return '<div class="media-card" data-open-deck="' + d.id + '">' +
                  '<div class="media-thumb">' +
                    '<div style="width:100%;height:100%;background:' + m.bg + ';color:' + m.ink + ';padding:22px;display:flex;flex-direction:column;justify-content:center;gap:8px;">' +
                      '<div style="width:32px;height:4px;border-radius:2px;background:' + m.accent + ';"></div>' +
                      '<div style="font-size:16px;font-weight:700;line-height:1.3;">' + esc(d.slides[0].title) + '</div>' +
                      '<div style="font-size:11.5px;opacity:0.68;">' + esc(d.slides[0].subtitle) + '</div>' +
                    '</div>' +
                    '<span class="thumb-corner">' + d.slides.length + ' 页</span>' +
                    '<div class="thumb-hover">' +
                      '<button class="thumb-action" data-exp-pptx="' + d.id + '">导出 PPTX</button>' +
                      '<button class="thumb-action primary">打开编辑</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="media-meta">' +
                    '<div class="media-row-1">' +
                      '<div class="media-title">' + esc(d.title) + '</div>' +
                      '<span class="status-chip' + (d.status === '编辑中' ? ' draft' : '') + '">• ' + esc(d.status) + '</span>' +
                    '</div>' +
                    '<div class="media-sub"><span>' + esc(d.category || '演示') + ' · ' + esc(m.name) + '</span><span>' + esc(d.updatedAt) + '</span></div>' +
                    '<div class="media-tags">' + (d.features || []).slice(0, 3).map(function (t) { return '<span class="mtag">' + esc(t) + '</span>'; }).join('') + '</div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelector('#pptToggleTree').addEventListener('click', function () { pt.worksTreeOpen = !pt.worksTreeOpen; window.CS.render(); });
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) { b.addEventListener('click', function () { pt.worksCat = b.getAttribute('data-tree-cat'); window.CS.render(); }); });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-tree-tag'); pt.worksTag = pt.worksTag === v ? 'all' : v; window.CS.render(); }); });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-clear-chip') === 'cat') pt.worksCat = 'all'; else pt.worksTag = 'all'; window.CS.render(); }); });
    var ca = stage.querySelector('[data-clear-all-filters]');
    if (ca) ca.addEventListener('click', function () { pt.worksCat = 'all'; pt.worksTag = 'all'; window.CS.render(); });
    stage.querySelector('#pptAllTpl').addEventListener('click', function () { window.CS.navigate('ppt-templates'); });
    stage.querySelector('#pptBlank').addEventListener('click', function () { createDeck('未命名演示文稿', 'm-momentum'); });
    stage.querySelectorAll('[data-use-master]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mid = b.getAttribute('data-use-master');
        var m = masters.find(function (x) { return x.id === mid; });
        createDeck((m ? m.name : '新') + ' 演示文稿', mid);
      });
    });
    stage.querySelector('#pptAiNew').addEventListener('click', openAiDeckDialog);
    stage.querySelectorAll('[data-exp-pptx]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); toast('已导出原生可编辑 .pptx'); }); });
    stage.querySelectorAll('[data-open-deck]').forEach(function (c) { c.addEventListener('click', function () { window.CS.openEditor('ppt', c.getAttribute('data-open-deck')); }); });
  };

  function createDeck(title, masterId, customSlides, category) {
    var st = window.CS.state;
    var id = 'deck-' + Date.now();
    st.ppt.decks.unshift({
      id: id, title: title, category: category || '产品方案', features: ['原生母版', '含KPI大盘'],
      projectId: st.projectFilter === 'all' ? 'drafts' : st.projectFilter,
      masterId: masterId, status: '编辑中', updatedAt: '刚刚', activeSlide: 0,
      slides: customSlides || [
        { layout: '封面', title: title, subtitle: '主讲人与日期 · 2026', bullets: [], metrics: [], image: '', notes: '' },
        { layout: 'KPI 数据', title: '核心进展概览', subtitle: '关键业务指标汇总', bullets: ['指标一完成率达标', '核心流程效率显著提升'], metrics: [{ v: '94%', k: '目标达成' }, { v: '3.2×', k: '产能提升' }, { v: '18 项', k: '本月交付' }], image: '', notes: '' }
      ]
    });
    window.CS.openEditor('ppt', id);
  }

  function openAiDeckDialog() {
    var masters = window.CS.state.ppt.masters;
    window.CS.shell.openDialog({
      title: '从提纲 AI 生成 PPT',
      body:
        '<div class="field" style="margin-bottom:12px;"><label>主题或文档内容</label><textarea class="textarea" id="aiPptTopic" rows="4" placeholder="粘贴汇报提纲、Markdown 或会议纪要">2026 Q3 视觉产线季度复盘：1. 固定角色库上线后返工率下降 72%；2. 外部 AI 通过 MCP 日均调用 140 次；3. 下季度扩充视频与 3D 模板。</textarea></div>' +
        '<div class="fs-form-grid">' +
          '<div class="field"><label>场景分类</label><select class="select" id="aiPptCat"><option>宣发结案</option><option>产品方案</option><option>视觉提案</option></select></div>' +
          '<div class="field"><label>绑定 .pptx 母版</label><select class="select" id="aiPptMaster">' +
            masters.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') +
          '</select></div>' +
        '</div>',
      foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="aiPptGo">生成幻灯片</button>',
      onMount: function (body, foot) {
        foot.querySelector('#aiPptGo').addEventListener('click', function () {
          var topic = (body.querySelector('#aiPptTopic').value || '').trim();
          var mid = body.querySelector('#aiPptMaster').value;
          var cat = body.querySelector('#aiPptCat').value;
          var title = topic.split(/[：:\n]/)[0].slice(0, 26) || 'AI 生成演示文稿';
          window.CS.shell.closeDialog();
          createDeck(title, mid, [
            { layout: '封面', title: title, subtitle: '基于选定母版自动编排 · 2026', bullets: [], metrics: [], image: '', notes: '' },
            { layout: 'KPI 数据', title: '核心成果数据', subtitle: '自动提取的关键量化结论', bullets: ['返工率明显下降', '外部 Agent 稳定接入'], metrics: [{ v: '-72%', k: '返工下降' }, { v: '140/日', k: 'MCP 调用' }, { v: '5 域', k: '产线协同' }], image: '', notes: '' },
            { layout: '双栏图文', title: '下阶段重点规划', subtitle: '扩充母版与自动化流水线', bullets: ['持续沉淀行业专用母版', '打通 3D 与视频素材标准', '维持零排版溢出检查'], metrics: [], image: window.CS.IMG.dawn, notes: '' }
          ], cat);
          toast('已按母版生成 3 页可编辑幻灯片');
        });
      }
    });
  }

  // ── 2. 母版模板库 (ppt-templates) ────────────────────────────────────────
  window.CS.views['ppt-templates'] = function (stage) {
    var pt = window.CS.state.ppt;
    var tab = pt.tplTab;
    var list = pt.masters.filter(function (m) { return m.scope === tab; });

    stage.className = 'stage';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            '<button class="tab' + (tab === 'official' ? ' active' : '') + '" data-ptab="official"><span>官方母版</span><span class="cnt">' + pt.masters.filter(function (m) { return m.scope === 'official'; }).length + '</span></button>' +
            '<button class="tab' + (tab === 'custom' ? ' active' : '') + '" data-ptab="custom"><span>自定义母版 (.pptx)</span><span class="cnt">' + pt.masters.filter(function (m) { return m.scope === 'custom'; }).length + '</span></button>' +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-primary btn-sm" id="pptUploadMaster">+ 上传 .pptx 母版</button>' +
          '</div>' +
        '</div>' +

        '<div style="display:flex;flex-direction:column;gap:16px;">' +
          list.map(function (m) {
            return '<div class="panel" style="display:flex;flex-direction:column;gap:12px;">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">' +
                '<div>' +
                  '<div style="font-size:15px;font-weight:700;">' + esc(m.name) + '</div>' +
                  '<div class="muted" style="font-size:12.5px;">' + esc(m.category) + ' · 字体 ' + esc(m.font) + ' · 5 套锁定版式</div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;">' +
                  (m.scope === 'official' ? '<button class="btn btn-secondary btn-sm" data-copy-m="' + m.id + '">复制为自定义母版</button>' : '') +
                  '<button class="btn btn-primary btn-sm" data-start-m="' + m.id + '">以此母版新建</button>' +
                '</div>' +
              '</div>' +
              '<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;">' +
                m.layouts.map(function (ly, i) {
                  return '<div style="aspect-ratio:16/9;border-radius:8px;border:1px solid var(--border);background:' + m.bg + ';color:' + m.ink + ';padding:10px;display:flex;flex-direction:column;justify-content:space-between;">' +
                    '<div style="width:18px;height:3px;background:' + m.accent + ';border-radius:2px;"></div>' +
                    '<div style="font-size:11.5px;font-weight:700;">' + esc(ly) + '</div>' +
                    '<div style="height:4px;width:' + (45 + i * 9) + '%;background:' + m.surface + ';border-radius:2px;"></div>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-ptab]').forEach(function (b) { b.addEventListener('click', function () { pt.tplTab = b.getAttribute('data-ptab'); window.CS.render(); }); });
    stage.querySelector('#pptUploadMaster').addEventListener('click', function () {
      pt.masters.push({
        id: 'm-up-' + Date.now(), scope: 'custom', name: '上传企业母版_' + (pt.masters.length + 1) + '.pptx',
        category: '自上传母版', bg: '#FFFFFF', surface: '#F3F4F6', ink: '#111827', accent: '#2857EB',
        font: 'PingFang SC', layouts: ['封面', '目录', '双栏图文', 'KPI 数据', '结语']
      });
      pt.tplTab = 'custom';
      window.CS.render();
      toast('已解析 .pptx 母版并提取 5 套版式');
    });
    stage.querySelectorAll('[data-copy-m]').forEach(function (b) {
      b.addEventListener('click', function () {
        var orig = pt.masters.find(function (x) { return x.id === b.getAttribute('data-copy-m'); });
        if (!orig) return;
        var cp = JSON.parse(JSON.stringify(orig));
        cp.id = 'm-cp-' + Date.now(); cp.scope = 'custom'; cp.name = orig.name + ' (自定义副本)';
        pt.masters.push(cp);
        pt.tplTab = 'custom';
        window.CS.render();
        toast('已复制到自定义母版库');
      });
    });
    stage.querySelectorAll('[data-start-m]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = pt.masters.find(function (x) { return x.id === b.getAttribute('data-start-m'); });
        createDeck((m ? m.name : '新') + ' 演示文稿', m.id);
      });
    });
  };

  // ── 3. FULL-SCREEN SLIDE EDITOR (含 KPI 编辑 / 换配图 / 调页序 / 全屏放映) ─
  window.CS.views['ppt-editor'] = function (stage, deckId) {
    var pt = window.CS.state.ppt;
    var deck = pt.decks.find(function (d) { return d.id === deckId; }) || pt.decks[0];
    var master = pt.masters.find(function (m) { return m.id === deck.masterId; }) || pt.masters[0];
    var sIdx = Math.min(deck.activeSlide || 0, deck.slides.length - 1);
    var slide = deck.slides[sIdx];
    var ic = window.CS.ICONS;

    if (slide.layout === 'KPI 数据' && (!slide.metrics || !slide.metrics.length)) {
      slide.metrics = [{ v: '96%', k: '核心一致率' }, { v: '6.4×', k: '效率提升' }, { v: '24 组', k: '月度交付' }];
    }

    var overflowWarn = (slide.title || '').length > 26 || (slide.bullets || []).length > 5;

    stage.className = 'stage no-scroll';
    stage.innerHTML =
      '<div class="editor-shell">' +
        '<header class="editor-bar">' +
          '<div class="editor-bar-left">' +
            '<button class="btn btn-ghost btn-sm" id="peBack">' + ic.back + '<span>我的 PPT</span></button>' +
            '<span class="muted">/</span>' +
            '<strong style="font-size:14px;">' + esc(deck.title) + '</strong>' +
            '<span class="muted" style="font-size:12px;">' + esc(master.name) + '</span>' +
          '</div>' +
          '<div class="editor-bar-center">' +
            '<span style="font-size:12.5px;color:' + (overflowWarn ? 'var(--warn)' : 'var(--ok)') + ';">' + (overflowWarn ? '● 文字略长，建议精简' : '● 版式安全，无溢出') + '</span>' +
          '</div>' +
          '<div class="editor-bar-right">' +
            '<button class="btn btn-secondary btn-sm" id="peAddSlide">+ 新增一页</button>' +
            '<button class="btn btn-secondary btn-sm" id="pePresent">放映预览</button>' +
            '<button class="btn btn-secondary btn-sm" id="pePdf">导出 PDF</button>' +
            '<button class="btn btn-primary btn-sm" id="pePptx">导出 .pptx</button>' +
          '</div>' +
        '</header>' +

        '<div class="ppt-editor-grid">' +
          // Left Slide Thumbnails with reorder/delete
          '<div class="ppt-thumbs">' +
            deck.slides.map(function (sl, i) {
              return '<div>' +
                '<div class="ppt-thumb-item' + (i === sIdx ? ' active' : '') + '" data-sl-idx="' + i + '">' +
                  '<span class="ppt-thumb-num">' + (i + 1) + '</span>' +
                  '<div class="ppt-thumb-box" style="background:' + master.bg + ';color:' + master.ink + ';">' +
                    '<div style="width:14px;height:2px;background:' + master.accent + ';margin-bottom:4px;"></div>' +
                    '<div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(sl.title) + '</div>' +
                    '<div style="opacity:.6;margin-top:2px;">' + esc(sl.layout) + '</div>' +
                  '</div>' +
                '</div>' +
                (i === sIdx ? (
                  '<div style="display:flex;justify-content:flex-end;gap:4px;margin-top:4px;">' +
                    '<button class="btn btn-ghost btn-xs" data-sl-move="' + i + ':-1" title="上移">↑</button>' +
                    '<button class="btn btn-ghost btn-xs" data-sl-move="' + i + ':1" title="下移">↓</button>' +
                    '<button class="btn btn-ghost btn-xs" data-sl-del="' + i + '" title="删除">删</button>' +
                  '</div>'
                ) : '') +
              '</div>';
            }).join('') +
          '</div>' +

          '<div class="ppt-stage">' +
            renderSlideCanvas(slide, master, sIdx + 1, deck.slides.length) +
          '</div>' +

          '<div class="nle-pane" style="border-left:1px solid var(--border);border-right:none;">' +
            '<div class="nle-pane-head"><span>当前页设置</span><span class="muted">第 ' + (sIdx + 1) + ' / ' + deck.slides.length + ' 页</span></div>' +
            '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:12px;">' +
              '<div class="field"><label>母版主题</label><select class="select" id="peMaster">' +
                pt.masters.map(function (m) { return '<option value="' + m.id + '"' + (m.id === master.id ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="field"><label>版式布局</label><select class="select" id="peLayout">' +
                ['封面', '目录', '双栏图文', 'KPI 数据', '结语'].map(function (ly) { return '<option' + (ly === slide.layout ? ' selected' : '') + '>' + ly + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="field"><label>标题</label><input class="input" id="peTitle" value="' + esc(slide.title) + '"></div>' +
              '<div class="field"><label>副标题</label><input class="input" id="peSub" value="' + esc(slide.subtitle) + '"></div>' +

              (slide.layout === 'KPI 数据' ? (
                '<div class="field"><label>核心指标（实时同步大盘）</label>' +
                  '<div style="display:flex;flex-direction:column;gap:6px;">' +
                    slide.metrics.map(function (mt, mi) {
                      return '<div style="display:grid;grid-template-columns:84px 1fr;gap:6px;">' +
                        '<input class="input" style="height:30px;font-size:12.5px;" data-kpi-v="' + mi + '" value="' + esc(mt.v) + '">' +
                        '<input class="input" style="height:30px;font-size:12.5px;" data-kpi-k="' + mi + '" value="' + esc(mt.k) + '">' +
                      '</div>';
                    }).join('') +
                  '</div>' +
                '</div>'
              ) : '') +

              (slide.layout === '双栏图文' ? (
                '<div class="field">' +
                  '<div style="display:flex;align-items:center;justify-content:space-between;"><label>右侧配图</label><button class="btn btn-secondary btn-xs" id="pePickImg">更换配图</button></div>' +
                '</div>'
              ) : '') +

              '<div class="field"><label>要点（每行一条）</label><textarea class="textarea" id="peBullets" rows="4">' + esc((slide.bullets || []).join('\n')) + '</textarea></div>' +
              '<div class="field"><label>演讲者备注</label><textarea class="textarea" id="peNotes" rows="3">' + esc(slide.notes || '') + '</textarea></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelector('#peBack').addEventListener('click', function () { window.CS.closeEditor('ppt-works'); });
    stage.querySelector('#pePdf').addEventListener('click', function () { toast('已导出高清 PDF'); });
    stage.querySelector('#pePptx').addEventListener('click', function () { deck.status = '定稿'; toast('已编译并导出原生可编辑 .pptx'); });
    stage.querySelector('#pePresent').addEventListener('click', function () { openPresentationMode(deck, master, sIdx); });
    stage.querySelector('#peAddSlide').addEventListener('click', function () {
      deck.slides.push({ layout: '双栏图文', title: '新增内容页', subtitle: '填写本页核心观点', bullets: ['核心要点一', '核心要点二'], metrics: [], image: window.CS.IMG.dawn, notes: '' });
      deck.activeSlide = deck.slides.length - 1;
      window.CS.render();
    });
    stage.querySelectorAll('[data-sl-idx]').forEach(function (el) {
      el.addEventListener('click', function () { deck.activeSlide = Number(el.getAttribute('data-sl-idx')); window.CS.render(); });
    });
    stage.querySelectorAll('[data-sl-move]').forEach(function (b) {
      b.addEventListener('click', function () {
        var parts = b.getAttribute('data-sl-move').split(':').map(Number);
        var to = parts[0] + parts[1];
        if (to < 0 || to >= deck.slides.length) return;
        var tmp = deck.slides[parts[0]];
        deck.slides[parts[0]] = deck.slides[to];
        deck.slides[to] = tmp;
        deck.activeSlide = to;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-sl-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (deck.slides.length <= 1) { toast('演示文稿至少保留 1 页'); return; }
        var idx = Number(b.getAttribute('data-sl-del'));
        deck.slides.splice(idx, 1);
        deck.activeSlide = Math.max(0, idx - 1);
        window.CS.render();
      });
    });
    stage.querySelector('#peMaster').addEventListener('change', function (e) { deck.masterId = e.target.value; window.CS.render(); });
    stage.querySelector('#peLayout').addEventListener('change', function (e) { slide.layout = e.target.value; window.CS.render(); });
    stage.querySelector('#peTitle').addEventListener('input', function (e) { slide.title = e.target.value; refreshSlidePreview(); });
    stage.querySelector('#peSub').addEventListener('input', function (e) { slide.subtitle = e.target.value; refreshSlidePreview(); });
    stage.querySelector('#peBullets').addEventListener('input', function (e) { slide.bullets = e.target.value.split('\n').filter(Boolean); refreshSlidePreview(); });
    stage.querySelector('#peNotes').addEventListener('input', function (e) { slide.notes = e.target.value; });
    stage.querySelectorAll('[data-kpi-v]').forEach(function (inp) {
      inp.addEventListener('input', function () { slide.metrics[Number(inp.getAttribute('data-kpi-v'))].v = inp.value; refreshSlidePreview(); });
    });
    stage.querySelectorAll('[data-kpi-k]').forEach(function (inp) {
      inp.addEventListener('input', function () { slide.metrics[Number(inp.getAttribute('data-kpi-k'))].k = inp.value; refreshSlidePreview(); });
    });
    var pickImg = stage.querySelector('#pePickImg');
    if (pickImg) pickImg.addEventListener('click', function () {
      var imgs = window.CS.state.image.works;
      window.CS.shell.openDialog({
        title: '选择幻灯片配图',
        wide: true,
        body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;">' +
          imgs.map(function (w) {
            return '<div class="media-card" data-pi="' + w.cover + '"><div class="media-thumb"><img src="' + w.cover + '"></div><div class="media-meta"><div class="media-title" style="font-size:12px;">' + esc(w.title) + '</div></div></div>';
          }).join('') +
        '</div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button>',
        onMount: function (body) {
          body.querySelectorAll('[data-pi]').forEach(function (c) {
            c.addEventListener('click', function () {
              slide.image = c.getAttribute('data-pi');
              window.CS.shell.closeDialog();
              window.CS.render();
            });
          });
        }
      });
    });

    function refreshSlidePreview() {
      var wrap = stage.querySelector('.ppt-stage');
      if (wrap) wrap.innerHTML = renderSlideCanvas(slide, master, sIdx + 1, deck.slides.length);
    }
  };

  function openPresentationMode(deck, master, startIdx) {
    var idx = startIdx;
    var ov = document.createElement('div');
    ov.className = 'present-overlay';
    function draw() {
      ov.innerHTML =
        renderSlideCanvas(deck.slides[idx], master, idx + 1, deck.slides.length) +
        '<div style="margin-top:20px;display:flex;align-items:center;gap:12px;color:#d1d5db;font-size:13px;">' +
          '<button class="btn btn-secondary btn-sm" id="prPrev">上一页</button>' +
          '<span>' + (idx + 1) + ' / ' + deck.slides.length + '</span>' +
          '<button class="btn btn-secondary btn-sm" id="prNext">下一页</button>' +
          '<button class="btn btn-primary btn-sm" id="prClose">退出演示 (ESC)</button>' +
        '</div>';
      ov.querySelector('#prPrev').onclick = function () { if (idx > 0) { idx--; draw(); } };
      ov.querySelector('#prNext').onclick = function () { if (idx < deck.slides.length - 1) { idx++; draw(); } };
      ov.querySelector('#prClose').onclick = close;
    }
    function onKey(e) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' || e.key === ' ') { if (idx < deck.slides.length - 1) { idx++; draw(); } }
      if (e.key === 'ArrowLeft') { if (idx > 0) { idx--; draw(); } }
    }
    function close() { document.removeEventListener('keydown', onKey); ov.remove(); }
    document.addEventListener('keydown', onKey);
    draw();
    document.body.appendChild(ov);
  }

  function renderSlideCanvas(slide, m, num, total) {
    var inner = '';
    if (slide.layout === '封面' || slide.layout === '结语') {
      inner =
        '<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px;max-width:78%;">' +
          '<div style="width:52px;height:5px;border-radius:3px;background:' + m.accent + ';"></div>' +
          '<div style="font-size:40px;font-weight:800;line-height:1.18;letter-spacing:-0.025em;">' + esc(slide.title) + '</div>' +
          '<div style="font-size:18px;opacity:0.72;">' + esc(slide.subtitle) + '</div>' +
        '</div>';
    } else if (slide.layout === 'KPI 数据') {
      var metrics = slide.metrics && slide.metrics.length ? slide.metrics : [{ v: '96%', k: '核心一致率' }, { v: '6.4×', k: '效率提升' }, { v: '24 组', k: '月度交付' }];
      inner =
        '<div style="margin-bottom:24px;">' +
          '<div style="font-size:28px;font-weight:800;">' + esc(slide.title) + '</div>' +
          '<div style="font-size:14px;opacity:0.68;margin-top:4px;">' + esc(slide.subtitle) + '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:24px;">' +
          metrics.map(function (mt) {
            return '<div style="background:' + m.surface + ';padding:22px;border-radius:10px;">' +
              '<div style="font-size:36px;font-weight:800;color:' + m.accent + ';line-height:1.1;">' + esc(mt.v) + '</div>' +
              '<div style="font-size:13px;opacity:0.75;margin-top:6px;">' + esc(mt.k) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<ul style="margin:0;padding-left:20px;font-size:15px;display:flex;flex-direction:column;gap:8px;opacity:0.86;">' +
          (slide.bullets || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') +
        '</ul>';
    } else {
      inner =
        '<div style="margin-bottom:22px;">' +
          '<div style="font-size:28px;font-weight:800;">' + esc(slide.title) + '</div>' +
          '<div style="font-size:14px;opacity:0.68;margin-top:4px;">' + esc(slide.subtitle) + '</div>' +
        '</div>' +
        '<div style="flex:1;display:grid;grid-template-columns:1.1fr 1fr;gap:28px;align-items:center;">' +
          '<ul style="margin:0;padding-left:20px;font-size:16px;line-height:1.7;display:flex;flex-direction:column;gap:10px;">' +
            ((slide.bullets && slide.bullets.length ? slide.bullets : ['支持直接编辑文字与切换母版版式', '原生导出 PowerPoint 可编辑元素']).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('')) +
          '</ul>' +
          '<div style="border-radius:10px;overflow:hidden;aspect-ratio:4/3;background:' + m.surface + ';">' +
            (slide.image ? '<img src="' + slide.image + '" style="width:100%;height:100%;object-fit:cover;">' : '<div style="width:100%;height:100%;display:grid;place-items:center;opacity:.45;">配图区</div>') +
          '</div>' +
        '</div>';
    }

    return '<div class="slide-frame" style="background:' + m.bg + ';color:' + m.ink + ';">' +
      inner +
      '<div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.5;margin-top:auto;padding-top:12px;">' +
        '<span>' + esc(m.name) + '</span><span>0' + num + ' / 0' + total + '</span>' +
      '</div>' +
    '</div>';
  }
})();
