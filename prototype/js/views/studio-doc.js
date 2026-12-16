window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.renderDocStudio = function renderDocStudio() {
  const { DATA, state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const ast = DATA.docAst;
  const tab = state.docFormatTab || 'wechat';
  const selId = state.liveSelection?.nodeId || '';

  const lead = ast.blocks.find((b) => b.type === 'paragraph') || { text: '' };
  const kpi = ast.blocks.find((b) => b.type === 'kpi') || { items: [] };
  const imgBlk = ast.blocks.find((b) => b.type === 'image') || { img: 'assets/rain.png', caption: '' };
  const tbl = ast.blocks.find((b) => b.type === 'table') || { columns: [], rows: [] };
  const callout = ast.blocks.find((b) => b.type === 'callout') || { text: '' };

  const totalCost = tbl.rows.reduce((s, r) => s + Number(r[2] || 0), 0);
  const totalConv = tbl.rows.reduce((s, r) => s + Number(r[3] || 0), 0);

  const themes = {
    cobalt: { name: '钴蓝科技', accent: '#2857eb', bg: '#ffffff', card: '#f4f7ff', darkBg: '#121829' },
    pine: { name: '暖纸深松', accent: '#14532d', bg: '#faf8f3', card: '#eef3ea', darkBg: '#122219' },
    cyber: { name: '赛博霓虹', accent: '#06b6d4', bg: '#0f1218', card: '#1a2030', darkBg: '#0b0e14' },
  };
  const th = themes[ast.theme] || themes.cobalt;

  const formatTabs = [
    ['docx', 'Word (.docx)'],
    ['pptx', 'PPT (.pptx)'],
    ['xlsx', 'Excel 公式表 (.xlsx)'],
    ['html', '响应式 HTML'],
    ['wechat', '微信公众号（内联手机预览）'],
    ['xhs', '小红书 3:4 多图切片'],
  ];

  let previewHtml = '';
  if (tab === 'docx') {
    previewHtml = `
      <article class="a4-sheet">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748b;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:18px;">
          <span>WORD (.DOCX) · OOXML 原生可编辑样式预览</span>
          <span>${sp.name} · A4</span>
        </div>
        <h1 style="font-size:22px;font-weight:800;margin-bottom:6px;color:#111827;">${ast.title}</h1>
        <p style="font-size:12.5px;color:#64748b;margin-bottom:16px;">${ast.subtitle}</p>
        <h3 style="font-size:15px;color:${th.accent};margin:14px 0 6px;">1. 核心导语</h3>
        <p style="font-size:13.5px;color:#334155;margin-bottom:14px;">${lead.text}</p>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0;">
          ${kpi.items.map((k) => `<div style="padding:10px 12px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;">
            <div style="font-size:11px;color:#64748b;">${k.label}</div>
            <div style="font-size:19px;font-weight:800;color:${th.accent};" class="num">${k.value}</div>
            <div style="font-size:11px;color:#16a34a;">${k.delta}</div>
          </div>`).join('')}
        </div>
        <figure style="margin:16px 0;">
          <img src="${imgBlk.img}" alt="" style="width:100%;height:200px;object-fit:cover;border-radius:8px;">
          <figcaption style="font-size:11.5px;color:#64748b;margin-top:6px;text-align:center;">${imgBlk.caption}</figcaption>
        </figure>
        <h3 style="font-size:15px;color:${th.accent};margin:14px 0 6px;">2. 渠道与制作预算明细</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px;">
          <thead><tr style="background:#f1f5f9;">${tbl.columns.map((c) => `<th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">${c}</th>`).join('')}</tr></thead>
          <tbody>
            ${tbl.rows.map((r) => `<tr><td style="border:1px solid #e2e8f0;padding:6px 8px;">${r[0]}</td><td style="border:1px solid #e2e8f0;padding:6px 8px;">${r[1]}</td><td style="border:1px solid #e2e8f0;padding:6px 8px;" class="num">¥${r[2]}</td><td style="border:1px solid #e2e8f0;padding:6px 8px;" class="num">${r[3]}</td><td style="border:1px solid #e2e8f0;padding:6px 8px;" class="num">¥${(r[2] / r[3]).toFixed(2)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div style="padding:12px 14px;border-left:4px solid ${th.accent};background:#f8fafc;font-size:12.5px;color:#334155;">${callout.text}</div>
      </article>`;
  } else if (tab === 'pptx') {
    const slides = [
      { tag: '01 / 封面提案', body: `<div style="display:grid;grid-template-columns:1.1fr 1fr;gap:20px;align-items:center;height:100%;"><div><span style="padding:3px 9px;border-radius:99px;background:rgba(109,148,255,0.2);color:#93c5fd;font-size:11px;font-weight:700;">PPTXGENJS 原生可编辑母版</span><h2 style="font-size:24px;font-weight:800;margin:10px 0;line-height:1.25;">${ast.title}</h2><p style="font-size:12.5px;color:#94a3b8;line-height:1.6;">${lead.text}</p></div><img src="${imgBlk.img}" alt="" style="width:100%;height:240px;object-fit:cover;border-radius:10px;"></div>` },
      { tag: '02 / 核心 KPI 与预算转化', body: `<div style="display:flex;flex-direction:column;gap:14px;height:100%;justify-content:center;"><h3 style="font-size:19px;font-weight:750;">核心传播指标与 ROI 拆解</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">${kpi.items.map((k) => `<div style="padding:16px;border-radius:10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);"><div style="font-size:11.5px;color:#94a3b8;">${k.label}</div><div style="font-size:26px;font-weight:800;color:#6d94ff;margin:6px 0;" class="num">${k.value}</div><div style="font-size:11.5px;color:#4ade80;">${k.delta}</div></div>`).join('')}</div><div style="padding:12px 14px;border-radius:9px;background:rgba(109,148,255,0.14);font-size:12.5px;">总预算 <b>¥${totalCost.toLocaleString()}</b> · 预估总转化 <b>${totalConv.toLocaleString()}</b> · 综合单次成本 <b>¥${(totalCost / Math.max(1, totalConv)).toFixed(2)}</b></div></div>` },
      { tag: '03 / 跨团队交付与版权护栏', body: `<div style="display:flex;flex-direction:column;gap:14px;height:100%;justify-content:center;"><h3 style="font-size:19px;font-weight:750;">全链路归档 Google Drive 交付规范</h3><p style="font-size:13.5px;line-height:1.7;color:#cbd5e1;">${callout.text}</p><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:12px;">${['Images/', 'Videos/', 'Docs_Publish/', 'Game_3D_VFX/'].map((d) => `<div style="padding:10px;border-radius:8px;background:rgba(74,222,128,0.12);border:1px solid rgba(74,222,128,0.3);color:#4ade80;font-family:var(--font-mono);text-align:center;">${d}</div>`).join('')}</div></div>` },
    ];
    const curSlide = slides[state.docSlidePage % slides.length];
    previewHtml = `
      <div style="width:min(760px,100%);display:flex;flex-direction:column;gap:12px;">
        <div style="aspect-ratio:16/9;border-radius:14px;background:${th.darkBg};color:#eef1f8;border:1px solid var(--border-default);padding:26px 30px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:var(--shadow-float);">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;"><span>${curSlide.tag}</span><span class="mono">16:9 · Editable Shapes & Charts</span></div>
          <div style="flex:1;padding:12px 0;">${curSlide.body}</div>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#64748b;"><span>${sp.name}</span><span>第 ${(state.docSlidePage % slides.length) + 1} / ${slides.length} 页</span></div>
        </div>
        <div style="display:flex;justify-content:center;gap:8px;">
          ${slides.map((s, idx) => `<button class="btn ${state.docSlidePage === idx ? 'btn-primary' : 'btn-secondary'} btn-sm" data-dslide="${idx}">第 ${idx + 1} 页</button>`).join('')}
        </div>
      </div>`;
  } else if (tab === 'xlsx') {
    previewHtml = `
      <div class="excel-sheet">
        <div style="padding:8px 12px;border-bottom:1px solid var(--border-default);background:var(--bg-subtle);display:flex;align-items:center;gap:10px;font-size:12px;">
          <span class="badge ok">ExcelJS 动态公式</span>
          <span class="mono" style="color:var(--accent);">fx  =SUM(C2:C${tbl.rows.length + 1})  →  ¥${totalCost.toLocaleString()}</span>
        </div>
        <table class="excel-table">
          <thead><tr><th style="width:34px;"></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E (公式)</th><th>F (实时计算值)</th></tr></thead>
          <tbody>
            <tr><th>1</th>${tbl.columns.map((c) => `<td><b>${c}</b></td>`).join('')}<td><b>单次转化成本</b></td></tr>
            ${tbl.rows.map((r, i) => `<tr>
              <th>${i + 2}</th>
              <td>${r[0]}</td>
              <td>${r[1]}</td>
              <td class="num">¥${Number(r[2]).toLocaleString()}</td>
              <td class="num">${Number(r[3]).toLocaleString()}</td>
              <td class="mono" style="color:var(--accent);">${r[4]}</td>
              <td class="num" style="color:var(--status-ok);font-weight:700;">¥${(Number(r[2]) / Math.max(1, Number(r[3]))).toFixed(2)}</td>
            </tr>`).join('')}
            <tr style="background:var(--bg-subtle);font-weight:700;">
              <th>${tbl.rows.length + 2}</th>
              <td>合计 (SUM)</td>
              <td>4 项跨模态制作</td>
              <td class="mono" style="color:var(--accent);">=SUM(C2:C5) → ¥${totalCost.toLocaleString()}</td>
              <td class="mono" style="color:var(--accent);">=SUM(D2:D5) → ${totalConv.toLocaleString()}</td>
              <td class="mono">=C6/D6</td>
              <td class="num" style="color:var(--status-ok);">¥${(totalCost / Math.max(1, totalConv)).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>`;
  } else if (tab === 'html') {
    previewHtml = `
      <div style="width:${state.docHtmlViewport === 'mobile' ? '390px' : 'min(780px,100%)'};transition:width 0.18s;border-radius:12px;border:1px solid var(--border-default);background:var(--bg-app);overflow:hidden;box-shadow:var(--shadow-float);">
        <div style="padding:8px 12px;background:var(--bg-subtle);border-bottom:1px solid var(--border-default);display:flex;justify-content:space-between;align-items:center;">
          <span class="mono" style="font-size:11px;color:var(--text-muted);">index.html · 离线自包含响应式网页</span>
          <div class="seg">
            <button class="${state.docHtmlViewport === 'desktop' ? 'active' : ''}" data-htmlvp="desktop">桌面端</button>
            <button class="${state.docHtmlViewport === 'mobile' ? 'active' : ''}" data-htmlvp="mobile">移动端</button>
          </div>
        </div>
        <div style="padding:24px;">
          <span class="badge accent" style="margin-bottom:8px;">RESPONSIVE WEB ARTICLE</span>
          <h1 style="font-size:22px;font-weight:800;margin-bottom:10px;">${ast.title}</h1>
          <img src="${imgBlk.img}" alt="" style="width:100%;height:190px;object-fit:cover;border-radius:10px;margin-bottom:14px;">
          <p style="font-size:13.5px;line-height:1.75;color:var(--text-secondary);margin-bottom:14px;">${lead.text}</p>
          <div style="display:grid;grid-template-columns:repeat(${state.docHtmlViewport === 'mobile' ? '1' : '3'},1fr);gap:10px;">
            ${kpi.items.map((k) => `<div style="padding:12px;border-radius:9px;background:var(--bg-subtle);border:1px solid var(--border-default);"><div style="font-size:11px;color:var(--text-muted);">${k.label}</div><div style="font-size:20px;font-weight:800;color:var(--accent);" class="num">${k.value}</div></div>`).join('')}
          </div>
        </div>
      </div>`;
  } else if (tab === 'wechat') {
    previewHtml = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ok">✓ 微信白名单内联 CSS 已清洗（零外链 / 零样式丢失）</span>
          <button class="btn btn-primary btn-sm" id="copyWechatRichBtn">📋 一键复制公众号富文本</button>
        </div>
        <div class="wechat-phone">
          <div style="padding:10px 16px;background:#f7f8fa;border-bottom:1px solid #ebedf0;display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
            <span>9:41</span><span>公众号图文预览</span><span>5G</span>
          </div>
          <div style="padding:18px 16px 24px;max-height:520px;overflow-y:auto;">
            <h2 style="font-size:18px;font-weight:800;line-height:1.35;color:#191d28;margin-bottom:6px;">${ast.title}</h2>
            <div style="font-size:11.5px;color:#8c95a6;margin-bottom:14px;">Creator Studio 专栏 · 刚刚 · 原创</div>
            <section style="padding:12px 14px;border-left:4px solid ${th.accent};background:#f4f7ff;border-radius:6px;font-size:13px;line-height:1.75;color:#2c3446;margin-bottom:14px;">${lead.text}</section>
            <img src="${imgBlk.img}" alt="" style="width:100%;height:168px;object-fit:cover;border-radius:8px;margin-bottom:6px;">
            <p style="font-size:11px;color:#8c95a6;text-align:center;margin-bottom:16px;">${imgBlk.caption}</p>
            <section style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:16px;">
              ${kpi.items.map((k) => `<div style="padding:8px 6px;border-radius:8px;background:#f7f8fa;text-align:center;border:1px solid #edf0f5;"><div style="font-size:10px;color:#64748b;">${k.label.slice(0, 6)}</div><div style="font-size:15px;font-weight:800;color:${th.accent};margin-top:2px;">${k.value}</div></div>`).join('')}
            </section>
            <section style="padding:12px;border-radius:8px;background:#191d28;color:#eef1f8;font-size:12px;line-height:1.65;">${callout.text}</section>
          </div>
        </div>
      </div>`;
  } else {
    const cards = [
      { n: '01 / 封面', bg: 'linear-gradient(155deg,#131d36,#0b0f1a)', content: `<span style="font-size:10.5px;padding:3px 8px;border-radius:99px;background:#2857eb;color:#fff;width:fit-content;font-weight:700;">赛博女武神 · 首发拆解</span><img src="${imgBlk.img}" alt="" style="width:100%;height:142px;object-fit:cover;border-radius:10px;margin:10px 0;"><h3 style="font-size:16px;font-weight:800;line-height:1.3;">${ast.title.slice(0, 22)}</h3><p style="font-size:11px;color:#94a3b8;margin-top:6px;">划动看 3D 绑骨与预算拆解 →</p>` },
      { n: '02 / 核心指标', bg: 'linear-gradient(155deg,#172554,#0f172a)', content: `<h4 style="font-size:14px;font-weight:800;margin-bottom:10px;">为什么这套流程提效 4 倍？</h4><div style="display:grid;gap:8px;">${kpi.items.map((k) => `<div style="padding:10px;border-radius:9px;background:rgba(255,255,255,0.08);"><div style="font-size:10.5px;color:#93c5fd;">${k.label}</div><div style="font-size:20px;font-weight:800;" class="num">${k.value}</div></div>`).join('')}</div>` },
      { n: '03 / 落地预算', bg: 'linear-gradient(155deg,#1e1b4b,#0f172a)', content: `<h4 style="font-size:14px;font-weight:800;margin-bottom:8px;">跨模态总预算拆解</h4><div style="display:grid;gap:6px;font-size:11.5px;">${tbl.rows.map((r) => `<div style="display:flex;justify-content:space-between;padding:7px 9px;border-radius:7px;background:rgba(255,255,255,0.07);"><span>${r[0]}</span><b class="num" style="color:#4ade80;">¥${r[2]}</b></div>`).join('')}</div><div style="margin-top:auto;font-size:11px;color:#cbd5e1;padding-top:10px;">总计 ¥${totalCost.toLocaleString()} · 1242×1660 PNG</div>` },
    ];
    previewHtml = `
      <div style="width:min(840px,100%);display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="badge accent">Satori / Playwright 自动切片 · 1242 × 1660 (3:4 黄金留白)</span>
          <button class="btn btn-secondary btn-sm" id="docDlXhsZipBtn">⬇️ 打包下载小红书 PNG 套图 (.zip)</button>
        </div>
        <div class="xhs-grid">
          ${cards.map((c) => `<article class="xhs-card" style="background:${c.bg};color:#fff;padding:16px;">
            <div style="font-size:10.5px;color:#94a3b8;font-family:var(--font-mono);margin-bottom:8px;">${c.n}</div>
            <div style="display:flex;flex-direction:column;flex:1;">${c.content}</div>
          </article>`).join('')}
        </div>
      </div>`;
  }

  return `<div class="studio-v5-shell">
    <div class="studio-v5-bar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <b style="font-size:14px;">📑 文档与排版 (Doc & Publish)</b>
        <span class="badge ok">一份 DocAST v1 实时编译 6 端</span>
        <span class="node-id-chip">${state.liveSelection.nodeId}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button class="btn btn-soft btn-sm" onclick="CS.openStudioCopilot('doc')">✦ AI 副驾驶</button>
        <button class="btn btn-secondary btn-sm" id="docDownloadCurBtn">⬇️ 下载 (${tab.toUpperCase()})</button>
        <button class="btn btn-primary btn-sm" id="docSaveSpaceBtn">☁ 归档 6 端包至资料空间</button>
      </div>
    </div>

    <div class="studio-v5-main">
      <div class="doc-studio-grid">
        <!-- Left: Structured DocAST v1 Block Editor -->
        <aside class="doc-editor-pane">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <b style="font-size:12.5px;">结构化块编辑器（编辑即实时重编译右侧 6 端）</b>
            <select class="select" id="docThemeSel" style="height:26px;font-size:11.5px;">
              ${Object.entries(themes).map(([k, v]) => `<option value="${k}" ${ast.theme === k ? 'selected' : ''}>皮肤：${v.name}</option>`).join('')}
            </select>
          </div>

          <div class="doc-block-card ${selId === `doc:${sp.id}:block-title` ? 'node-selected' : ''}" data-doc-blk="title" data-studio-node-id="doc:${sp.id}:block-title">
            <span class="badge" style="width:fit-content;">H1 标题块</span>
            <input class="input" id="docTitleInput" style="width:100%;font-weight:700;" value="${ast.title}">
          </div>

          <div class="doc-block-card ${selId === `doc:${sp.id}:block-lead` ? 'node-selected' : ''}" data-doc-blk="lead" data-studio-node-id="doc:${sp.id}:block-lead">
            <span class="badge" style="width:fit-content;">正文导语块</span>
            <textarea class="textarea" id="docLeadInput" rows="3" style="width:100%;font-size:12px;">${lead.text}</textarea>
          </div>

          <div class="doc-block-card ${selId === `doc:${sp.id}:block-kpi` ? 'node-selected' : ''}" data-doc-blk="kpi" data-studio-node-id="doc:${sp.id}:block-kpi">
            <span class="badge accent" style="width:fit-content;">KPI 指标卡组（同步 PPT/小红书/网页）</span>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
              ${kpi.items.map((k, idx) => `<div style="padding:6px;border-radius:7px;background:var(--bg-app);border:1px solid var(--border-default);min-width:0;">
                <div style="font-size:10px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${k.label}">${k.label}</div>
                <input class="input num" data-kpi-val="${idx}" value="${k.value}" style="width:100%;height:26px;padding:0 6px;font-weight:700;margin-top:3px;">
              </div>`).join('')}
            </div>
          </div>

          <div class="doc-block-card ${selId === `doc:${sp.id}:block-img` ? 'node-selected' : ''}" data-doc-blk="img" data-studio-node-id="doc:${sp.id}:block-img">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span class="badge" style="width:fit-content;">资料空间嵌图块</span>
              <button class="btn btn-secondary btn-sm" style="height:24px;font-size:11px;" onclick="CS.openAssetSpaceDrawer()">从资料空间换图</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <img src="${imgBlk.img}" alt="" style="width:64px;height:44px;border-radius:6px;object-fit:cover;">
              <span style="font-size:11.5px;color:var(--text-secondary);">${imgBlk.caption}</span>
            </div>
          </div>

          <div class="doc-block-card ${selId === `doc:${sp.id}:block-table` ? 'node-selected' : ''}" data-doc-blk="table" data-studio-node-id="doc:${sp.id}:block-table">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span class="badge ok" style="width:fit-content;">动态公式数据表（ExcelJS 联动）</span>
              <button class="btn btn-secondary btn-sm" style="height:24px;font-size:11px;" id="docAddRowBtn">+ 添加预算行</button>
            </div>
            <div style="display:grid;gap:5px;">
              ${tbl.rows.map((r, idx) => `<div style="display:grid;grid-template-columns:1fr 82px;gap:6px;align-items:center;font-size:12px;">
                <span>${r[0]}</span>
                <input class="input num" type="number" data-tbl-cost="${idx}" value="${r[2]}" style="height:26px;padding:0 6px;">
              </div>`).join('')}
            </div>
            <div class="mono" style="font-size:11px;color:var(--accent);margin-top:2px;">=SUM(C2:C${tbl.rows.length + 1}) 实时汇总：¥${totalCost.toLocaleString()}</div>
          </div>
        </aside>

        <!-- Right: Real-Time 6-Format Compilation Preview -->
        <section class="doc-preview-pane">
          <div class="doc-format-tabs">
            ${formatTabs.map(([k, lbl]) => `<button class="doc-format-tab ${tab === k ? 'active' : ''}" data-dfmt="${k}">${lbl}</button>`).join('')}
          </div>
          <div class="doc-preview-canvas">${previewHtml}</div>
        </section>
      </div>
    </div>
  </div>`;
};

window.CS.views.bindDocStudio = function bindDocStudio(stage) {
  const { $, DATA, state, render, showToast, saveArtifactToSpace, downloadArtifactLocal, selectCanvasNode, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const ast = DATA.docAst;

  stage.querySelectorAll('[data-dfmt]').forEach((b) => b.addEventListener('click', () => { state.docFormatTab = b.dataset.dfmt; render(); }));
  stage.querySelectorAll('[data-dslide]').forEach((b) => b.addEventListener('click', () => { state.docSlidePage = Number(b.dataset.dslide); render(); }));
  stage.querySelectorAll('[data-htmlvp]').forEach((b) => b.addEventListener('click', () => { state.docHtmlViewport = b.dataset.htmlvp; render(); }));

  stage.querySelectorAll('[data-doc-blk]').forEach((el) => el.addEventListener('click', () => {
    selectCanvasNode({
      studio: 'doc', nodeId: `doc:${sp.id}:block-${el.dataset.docBlk}`, label: `文档块 · ${el.dataset.docBlk}`,
      type: 'doc_ast_block', params: { activeFormat: state.docFormatTab, theme: ast.theme },
    });
    render();
  }));

  const tSel = $('docThemeSel');
  if (tSel) tSel.addEventListener('change', (e) => { ast.theme = e.target.value; render(); });
  const tInp = $('docTitleInput');
  if (tInp) tInp.addEventListener('input', (e) => { ast.title = e.target.value; });
  if (tInp) tInp.addEventListener('change', () => render());
  const lInp = $('docLeadInput');
  if (lInp) lInp.addEventListener('change', (e) => { ast.blocks[0].text = e.target.value; render(); });
  stage.querySelectorAll('[data-kpi-val]').forEach((inp) => inp.addEventListener('change', () => {
    ast.blocks[1].items[Number(inp.dataset.kpiVal)].value = inp.value;
    render();
  }));
  stage.querySelectorAll('[data-tbl-cost]').forEach((inp) => inp.addEventListener('change', () => {
    ast.blocks[3].rows[Number(inp.dataset.tblCost)][2] = Number(inp.value) || 0;
    render();
  }));
  const addRowBtn = $('docAddRowBtn');
  if (addRowBtn) addRowBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const rowIdx = ast.blocks[3].rows.length + 2;
    ast.blocks[3].rows.push([`新增投放项 #${rowIdx - 1}`, '跨渠道物料', 3200, 11000, `=C${rowIdx}/D${rowIdx}`]);
    showToast(`已新增第 ${rowIdx - 1} 行，Excel 公式 =SUM(C2:C${rowIdx}) 已自动重算`);
    render();
  });

  const copyWx = $('copyWechatRichBtn');
  if (copyWx) copyWx.addEventListener('click', () => {
    const html = `<section style="font-family:-apple-system,sans-serif;line-height:1.75;color:#191d28;"><h2 style="font-size:18px;font-weight:800;">${ast.title}</h2><p style="padding:12px;border-left:4px solid #2857eb;background:#f4f7ff;">${ast.blocks[0].text}</p></section>`;
    if (navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([ast.title + '\n' + ast.blocks[0].text], { type: 'text/plain' }) })]).catch(() => {});
    }
    showToast('已复制公众号内联样式富文本！可直接 ⌘V 粘贴进微信公众平台编辑器');
  });

  const dlXhs = $('docDlXhsZipBtn');
  if (dlXhs) dlXhs.addEventListener('click', () => {
    downloadArtifactLocal({ id: 'xhs_' + Date.now(), title: `${ast.title}_小红书3比4套图`, ver: 'v1', spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Docs_Publish', sha: 'xhs_cards', formats: [{ key: 'xhs_zip', label: '小红书 3:4 PNG 套图 (.zip)', ext: 'zip' }], lineage: { cards: 3, size: '1242x1660' } }, 'xhs_zip');
  });

  const dlCur = $('docDownloadCurBtn');
  if (dlCur) dlCur.addEventListener('click', () => {
    const fmtMap = {
      docx: { key: 'docx', label: 'Word 文档 (.docx)', ext: 'docx' },
      pptx: { key: 'pptx', label: '可编辑 PPT (.pptx)', ext: 'pptx' },
      xlsx: { key: 'xlsx', label: 'Excel 公式表 (.xlsx)', ext: 'csv' },
      html: { key: 'html', label: '响应式网页 (.html)', ext: 'html' },
      wechat: { key: 'wechat_html', label: '微信公众号内联 HTML (.html)', ext: 'html' },
      xhs: { key: 'xhs_zip', label: '小红书 3:4 套图 (.zip)', ext: 'zip' },
    };
    const f = fmtMap[state.docFormatTab] || fmtMap.docx;
    downloadArtifactLocal({ id: 'doc_dl_' + Date.now(), title: ast.title, ver: 'v1', spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Docs_Publish', sha: 'docast_v1', formats: [f], lineage: { astBlocks: ast.blocks.length } }, f.key);
  });

  const saveBtn = $('docSaveSpaceBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    saveArtifactToSpace({
      title: `${ast.title.slice(0, 22)}（6端编译包）`,
      category: 'doc', catLabel: '文档与排版', modality: 'doc', driveSubfolder: 'Docs_Publish',
      size: 'Word · PPT · Excel · HTML · 公众号 · 小红书', fileSize: '10.6 MB', img: ast.blocks[2].img,
      formats: [
        { key: 'docx', label: 'Word 文档 (.docx)', ext: 'docx' },
        { key: 'pptx', label: '可编辑 PPT (.pptx)', ext: 'pptx' },
        { key: 'xlsx', label: '动态公式表 (.xlsx)', ext: 'xlsx' },
        { key: 'html', label: '响应式 HTML (.html)', ext: 'html' },
        { key: 'wechat_html', label: '公众号内联富文本 (.html)', ext: 'html' },
        { key: 'xhs_zip', label: '小红书 3:4 套图 (.zip)', ext: 'zip' },
      ],
      lineage: { studio: '文档与排版 (Doc & Publish)', model: 'DocAST v1 Deterministic 6-Target Compiler', prompt: ast.blocks[0].text, inputs: [{ id: ast.blocks[2].assetId, role: '正文嵌图', img: ast.blocks[2].img }] },
    });
  });
};
