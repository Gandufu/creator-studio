window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

/* Exact Frame Set Detail Dialog (detail-1920.jpg): 中文译文|原文 + 多图蓝勾缩略 + Split Footer */
window.CS.views.openCaseDissectDialog = function openCaseDissectDialog(caseId, frameIdx = 0) {
  const { $, DATA, state, openDialog, closeDialog, go, showToast } = window.CS;
  const c = DATA.cases.find((x) => x.id === caseId);
  if (!c) return;
  const f = c.frames[frameIdx] || c.frames[0];
  const lang = state.detailPromptLang || 'zh';
  const showTpl = Boolean(state.detailTemplateDecomposed);

  openDialog({
    title: '案例详情',
    wide: true,
    body: `
      <div style="display:grid;grid-template-columns:1.18fr 1fr;gap:24px;align-items:start;">
        <div>
          <div style="background:var(--bg-stage);border-radius:12px;padding:14px;display:grid;place-items:center;min-height:380px;">
            <img src="${f.img}" alt="" style="max-height:420px;border-radius:8px;object-fit:contain;">
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin:10px 0 8px;" class="num">
            <span>图片 ${frameIdx + 1} / ${c.frames.length} · 远程 URL 轻量引用</span>
            <span>2048 × 1536</span>
          </div>
          ${c.frames.length > 1 ? `<div class="case-strip">
            ${c.frames.map((fr, i) => `<button class="${i === frameIdx ? 'active' : ''}" data-cframe="${i}"><img src="${fr.img}" alt=""><span class="chk-dot">✓</span></button>`).join('')}
          </div>` : ''}
        </div>
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span class="badge ${c.status === '已入馆' ? 'ok' : c.status === '待审' || c.status === '草稿' ? 'warn' : ''}"><span class="badge-dot"></span>${c.status}</span>
            <span class="mono muted" style="font-size:12px;">CS-${c.id.toUpperCase()} · v${c.edition}</span>
          </div>
          <h2 style="font-size:21px;font-weight:700;margin-bottom:14px;">${c.title}</h2>
          <dl class="meta-dl" style="padding-bottom:14px;border-bottom:1px solid var(--border-subtle);margin-bottom:14px;">
            <div class="meta-dl-row"><dt>分类</dt><dd>${c.category || c.kind}${c.aiSuggestedCategory ? ` <span class="badge accent" style="height:20px;font-size:10.5px;">AI 建议：${c.aiSuggestedCategory}</span>` : ''}</dd></div>
            <div class="meta-dl-row"><dt>模型</dt><dd>${c.model || '未知（待确认）'}</dd></div>
            <div class="meta-dl-row"><dt>来源</dt><dd style="color:var(--accent);">${c.author}</dd></div>
            <div class="meta-dl-row"><dt>可观察特征</dt><dd>${f.observed}</dd></div>
            <div class="meta-dl-row"><dt>AI 推断</dt><dd class="sec-text">${f.inferred}</dd></div>
          </dl>

          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span style="font-size:13px;font-weight:650;">图片提示词（第 ${frameIdx + 1} 张）</span>
            <button class="btn btn-soft btn-sm" id="decomposeTplBtn" style="height:26px;">${showTpl ? '✓ 已拆解 5 槽模板' : '✦ AI 拆解为可替换模板'}</button>
          </div>
          ${showTpl ? `<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--accent);background:var(--accent-soft);margin-bottom:10px;font-size:12px;display:grid;gap:4px;">
            <div><b>场景环境</b>：雨夜霓虹湿润街景 · 冷青反光</div>
            <div><b>人物特征</b>：可替换 → 绑定个人「人像槽」</div>
            <div><b>服装穿搭</b>：可替换 → 绑定「服装槽」</div>
            <div><b>姿势机位</b>：35mm 低机位斜侧 · 可替换「姿势/白模槽」</div>
            <div><b>光影画风</b>：写实电影宽银幕 · 高反差轮廓光</div>
          </div>` : ''}
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div class="seg">
              <button class="${lang === 'zh' ? 'active' : ''}" data-plang="zh">中文译文</button>
              <button class="${lang === 'orig' ? 'active' : ''}" data-plang="orig">原文</button>
            </div>
            <button class="link-quiet" style="font-size:12.5px;" onclick="CS.showToast('已复制第 ${frameIdx + 1} 张提示词')">⧉ 复制</button>
          </div>
          <div style="background:var(--bg-subtle);border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.65;color:var(--text-primary);margin-bottom:12px;">${lang === 'zh' ? f.zh : `<span class="mono" style="font-size:12px;">${f.orig}</span>`}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">${c.tags.map((t) => `<span class="badge">${t}</span>`).join('')}</div>
        </div>
      </div>`,
    foot: `
      <div style="display:flex;align-items:center;gap:16px;">
        <button class="btn btn-ghost btn-sm btn-danger" onclick="CS.closeDialog();CS.showToast('已移入回收站')">删除</button>
        <button class="link-muted" onclick="CS.showToast('版本记录：v1 采集入草稿 → v2 人工校译')">操作记录</button>
        <button class="link-muted" onclick="CS.closeDialog();CS.go({route:'inspiration',galleryPublicMode:true})">公开视图</button>
      </div>
      <div style="display:flex;gap:8px;">
        ${c.status === '待审' || c.status === '草稿' ? `<button class="btn btn-secondary btn-sm" id="approveCaseBtn">核准入馆</button>` : ''}
        <button class="btn btn-secondary btn-sm" id="saveCaseAsRecipeBtn">存为配方</button>
        <button class="btn btn-primary btn-sm" id="useFrameInStudio">作主图进合成台 →</button>
      </div>`,
  });

  $('dialogBody').querySelectorAll('[data-cframe]').forEach((b) =>
    b.addEventListener('click', () => window.CS.views.openCaseDissectDialog(caseId, Number(b.dataset.cframe)))
  );
  $('dialogBody').querySelectorAll('[data-plang]').forEach((b) =>
    b.addEventListener('click', () => { state.detailPromptLang = b.dataset.plang; window.CS.views.openCaseDissectDialog(caseId, frameIdx); })
  );
  const decBtn = $('decomposeTplBtn');
  if (decBtn) {
    decBtn.addEventListener('click', () => {
      state.detailTemplateDecomposed = !state.detailTemplateDecomposed;
      window.CS.views.openCaseDissectDialog(caseId, frameIdx);
    });
  }
  const saveRecBtn = $('saveCaseAsRecipeBtn');
  if (saveRecBtn) {
    saveRecBtn.addEventListener('click', () => {
      state.imgSavedRecipes.unshift({
        id: 'rec_case_' + Date.now(),
        name: `案例配方 · ${c.title.slice(0, 10)}`,
        style: state.imgStyle,
        expr: '自然重绘',
        slotsSummary: '主图来自案例 · 可替换人像/服装/姿势',
        updated: '刚刚',
      });
      showToast('已保存至可复用配方库');
    });
  }
  const approveBtn = $('approveCaseBtn');
  if (approveBtn) {
    approveBtn.addEventListener('click', () => {
      c.status = '已入馆';
      closeDialog();
      showToast('已人工核准公开入馆');
      window.CS.render();
    });
  }
  $('useFrameInStudio').addEventListener('click', () => {
    state.imgSlots.base = { id: `case_${c.id}_f${frameIdx}`, title: `${c.title.slice(0, 10)} #${frameIdx + 1}`, img: f.img, locked: true, enabled: true };
    if (typeof window.CS.composeImageRecipePrompt === 'function') window.CS.composeImageRecipePrompt(true);
    state.imgCandidates.unshift({ label: `案例主图 · ${c.title.slice(0, 8)} #${frameIdx + 1}`, img: f.img, before: f.img });
    state.imgCandidate = 0;
    state.activeProposalBanner = `案例主图模板 · ${c.title} 第 ${frameIdx + 1} 张`;
    closeDialog();
    go({ mode: 'main', route: 'studio-image' });
    showToast(`已将第 ${frameIdx + 1} 张填入主图槽并重排参考图序`);
  });
};

window.CS.views.renderInspiration = function renderInspiration() {
  const { DATA, state, ICONS, paginate, renderPagination } = window.CS;
  const isPublic = state.galleryPublicMode;
  const subs = ['案例库', '纯提示词', '角色专题'];
  const mainStatuses = ['全部', '已入馆', '草稿', '待审'];
  const moreStatuses = ['已驳回', '已归档', '回收站'];
  const hotTags = ['逆光', '35mm', '写实', '机能硬壳', '长焦', '松绿', '像素', '棚拍', '胶片', '留白', '封面', '打灯'];
  const visibleTags = state.publicShowAllTags ? hotTags : hotTags.slice(0, 8);

  const isPromptMode = (!isPublic && state.inspSub === '纯提示词') || (isPublic && state.publicTab === 'prompts');

  // Pure Prompts 5-column grid (Frame Set /admin/prompts & /prompts parity!)
  if (isPromptMode) {
    const basePrompts = DATA.prompts.filter((p) => {
      if (isPublic && p.status !== '已入馆') return false;
      if (!isPublic && state.inspStatus !== '全部' && p.status !== state.inspStatus) return false;
      if (state.inspQuery && !p.title.includes(state.inspQuery) && !p.zh.includes(state.inspQuery) && !p.orig.toLowerCase().includes(state.inspQuery.toLowerCase())) return false;
      return true;
    });
    const pg = paginate(basePrompts, state.promptPage, state.promptPageSize);

    return `<div class="page-wide">
      <span class="spec-tag" style="top:6px;right:28px;">Frame Set 纯提示词库 · 5 列双语文字卡 + 一键复制/带词进合成台 + 真实分页</span>
      ${isPublic ? renderPublicHero(DATA, state, visibleTags) : renderAdminInspTabs(DATA.prompts, mainStatuses, moreStatuses, state, ICONS)}
      <div class="toolbar">
        <div class="search-wrap">${ICONS.search}<input class="input" id="inspSearch" placeholder="搜索纯提示词标题、中文或英文原词…" value="${state.inspQuery}"></div>
        ${!isPublic ? `<div class="seg">${subs.map((s) => `<button class="${state.inspSub === s ? 'active' : ''}" data-isub="${s}">${s}</button>`).join('')}</div>` : ''}
        <div class="seg" style="margin-left:auto;">
          <button class="${state.promptLang === 'zh' ? 'active' : ''}" data-prlang="zh">中文译文</button>
          <button class="${state.promptLang === 'orig' ? 'active' : ''}" data-prlang="orig">英文原文</button>
        </div>
      </div>

      <div class="prompt-grid">
        ${pg.items.map((p) => `<article class="prompt-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="badge ${p.status === '已入馆' ? 'ok' : p.status === '待审' || p.status === '草稿' ? 'warn' : ''}"><span class="badge-dot"></span>${p.status}</span>
            <span class="badge">${p.model}</span>
          </div>
          <div style="font-size:13.5px;font-weight:650;line-height:1.35;">${p.title}</div>
          <div class="prompt-card-text ${state.promptLang === 'orig' ? 'mono' : ''}" style="${state.promptLang === 'orig' ? 'font-size:11.5px;' : ''}">${state.promptLang === 'zh' ? p.zh : p.orig}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">${p.tags.map((t) => `<span class="badge" style="height:20px;font-size:11px;">${t}</span>`).join('')}</div>
          <div class="prompt-card-foot">
            <button class="link-muted" data-copy-prompt="${p.id}">⧉ 复制</button>
            <button class="link-quiet" style="font-size:12px;" data-use-prompt="${p.id}">带词进合成台 →</button>
          </div>
        </article>`).join('')}
      </div>
      ${renderPagination({ id: 'prompts', ...pg, sizes: [10, 12] })}
    </div>`;
  }

  const baseList = DATA.cases.filter((c) => {
    if (isPublic) return c.status === '已入馆';
    if (state.inspSub !== '案例库' && c.kind !== state.inspSub) return false;
    return true;
  });
  const filtered = baseList.filter((c) => {
    if (!isPublic && state.inspStatus !== '全部' && c.status !== state.inspStatus) return false;
    if (state.inspQuery && !c.title.includes(state.inspQuery) && !c.frames[0].orig.toLowerCase().includes(state.inspQuery.toLowerCase()) && !c.tags.some((t) => t.includes(state.inspQuery))) return false;
    return true;
  });
  const pg = paginate(filtered, state.inspPage, state.inspPageSize);

  return `<div class="page-wide">
    <span class="spec-tag" style="top:6px;right:28px;">${isPublic ? 'Frame Set 公开灵感馆（热门标签展开 + 图文/纯提示词 + 读者 Google 登录与收藏合并）' : 'Frame Set cases-2560 无边框 5 列画廊 + 4 核心状态 Tab + 真实分页'}</span>
    ${isPublic ? renderPublicHero(DATA, state, visibleTags) : renderAdminInspTabs(baseList, mainStatuses, moreStatuses, state, ICONS)}

    <div class="toolbar">
      <div class="search-wrap">${ICONS.search}<input class="input" id="inspSearch" placeholder="搜索标题、模型、标签或提示词…" value="${state.inspQuery}"></div>
      ${!isPublic ? `<div class="seg">${subs.map((s) => `<button class="${state.inspSub === s ? 'active' : ''}" data-isub="${s}">${s}</button>`).join('')}</div>` : ''}
      ${state.inspQuery ? `<button class="btn btn-ghost btn-sm" id="clearInspSearch">↺ 清空筛选</button>` : ''}
    </div>

    <div class="media-grid">
      ${pg.items.map((c) => `<article class="media-card" data-open-case="${c.id}">
        <div class="media-thumb">
          <img src="${c.frames[c.frames.length > 1 ? 1 : 0].img}" alt="${c.title}">
          ${c.frames.length > 1 ? `<span class="card-stack-badge">${c.frames.length} 图</span>` : ''}
        </div>
        <div class="media-body">
          <div class="media-row-1">
            <span class="media-name">${c.title}</span>
            <span class="badge ${c.status === '已入馆' ? 'ok' : c.status === '待审' || c.status === '草稿' ? 'warn' : ''}"><span class="badge-dot"></span>${c.status}</span>
          </div>
          <div class="media-row-2">
            <span>${c.author} · ${c.tags.join(' / ')}</span>
            <span>···</span>
          </div>
        </div>
      </article>`).join('')}
    </div>

    ${renderPagination({ id: 'insp', ...pg, sizes: [10, 16] })}
  </div>`;
};

function renderAdminInspTabs(baseList, mainStatuses, moreStatuses, state, ICONS) {
  return `<div class="tab-bar-row">
    <div class="tabs">
      ${mainStatuses.map((st) => {
        const cnt = st === '全部' ? baseList.length : baseList.filter((c) => c.status === st).length;
        return `<button class="tab ${state.inspStatus === st ? 'active' : ''}" data-istatus="${st}">${st} <span class="tab-cnt">${cnt}</span></button>`;
      }).join('')}
      <div class="menu-wrap">
        <button class="tab ${moreStatuses.includes(state.inspStatus) ? 'active' : ''}" id="moreStatusBtn">${moreStatuses.includes(state.inspStatus) ? state.inspStatus : '更多状态'} ${ICONS.chevDown}</button>
        <div class="popover left" id="moreStatusPop">${moreStatuses.map((ms) => `<button class="pop-item" data-istatus="${ms}">${ms}</button>`).join('')}</div>
      </div>
    </div>
    <div class="tab-bar-actions">
      <button class="btn btn-ghost btn-sm" onclick="CS.showToast('已导出当前筛选列表清单')">↓ 导出</button>
      <button class="btn btn-secondary btn-sm" data-act="import">导入工作区</button>
      <button class="btn btn-secondary btn-sm" data-act="collect">从 X 批量采集</button>
      <button class="btn btn-primary btn-sm" data-act="collect">+ 新增案例</button>
    </div>
  </div>`;
}

function renderPublicHero(DATA, state, visibleTags) {
  return `<div class="gallery-hero" style="flex-direction:column;align-items:stretch;gap:14px;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
      <div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <span class="badge ok"><span class="badge-dot"></span>公开灵感馆（前台只读视角）</span>
          <span class="muted" style="font-size:12px;">Google 读者登录：${DATA.driveConfig.readerGoogleLogin ? '已开启' : '已关闭'}</span>
        </div>
        <h2 style="font-size:18px;font-weight:700;">已审核入馆的视觉案例、纯提示词与前台角色配方</h2>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <div class="seg">
          <button class="${state.publicTab === 'cases' ? 'active' : ''}" data-pubtab="cases">图文案例</button>
          <button class="${state.publicTab === 'prompts' ? 'active' : ''}" data-pubtab="prompts">纯提示词</button>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="CS.go({route:'studio-image',galleryPublicMode:false});CS.showToast('已进入角色配方试配')">角色配方试配</button>
        <button class="btn btn-secondary btn-sm" id="toggleReaderLoginBtn">${state.publicLoggedIn ? '✓ Google 读者已登录（收藏已合并）' : '读者 / Google 登录'}</button>
        <button class="btn btn-primary btn-sm" onclick="CS.go({route:'inspiration',galleryPublicMode:false,inspStatus:'全部',inspPage:1})">返回后台管理</button>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--border-subtle);">
      <span style="font-size:12px;font-weight:600;color:var(--text-muted);margin-right:4px;">热门标签</span>
      ${visibleTags.map((t) => `<button class="facet-chip ${state.inspQuery === t ? 'active' : ''}" data-hottag="${t}">${t}</button>`).join('')}
      <button class="link-quiet" id="toggleHotTagsBtn" style="font-size:12px;margin-left:4px;">${state.publicShowAllTags ? '收起标签' : '展开更多标签 +'}</button>
    </div>
  </div>`;
}

window.CS.views.bindInspiration = function bindInspiration(stage) {
  const { $, DATA, state, render, go, showToast, togglePopover, closeAllPopovers, bindPagination } = window.CS;
  stage.querySelectorAll('[data-isub]').forEach((b) => b.addEventListener('click', () => { state.inspSub = b.dataset.isub; state.inspPage = 1; state.promptPage = 1; render(); }));
  stage.querySelectorAll('[data-istatus]').forEach((b) => b.addEventListener('click', () => { state.inspStatus = b.dataset.istatus; state.inspPage = 1; state.promptPage = 1; closeAllPopovers(); render(); }));
  stage.querySelectorAll('[data-prlang]').forEach((b) => b.addEventListener('click', () => { state.promptLang = b.dataset.prlang; render(); }));
  stage.querySelectorAll('[data-pubtab]').forEach((b) => b.addEventListener('click', () => { state.publicTab = b.dataset.pubtab; render(); }));
  stage.querySelectorAll('[data-hottag]').forEach((b) => b.addEventListener('click', () => { state.inspQuery = state.inspQuery === b.dataset.hottag ? '' : b.dataset.hottag; state.inspPage = 1; render(); }));
  const hotBtn = $('toggleHotTagsBtn');
  if (hotBtn) hotBtn.addEventListener('click', () => { state.publicShowAllTags = !state.publicShowAllTags; render(); });
  const readerBtn = $('toggleReaderLoginBtn');
  if (readerBtn) readerBtn.addEventListener('click', () => {
    state.publicLoggedIn = !state.publicLoggedIn;
    showToast(state.publicLoggedIn ? 'Google 读者账号登录成功，已自动合并访客本地收藏' : '已退出读者账号');
    render();
  });
  stage.querySelectorAll('[data-copy-prompt]').forEach((b) => b.addEventListener('click', () => showToast('已复制该条提示词到剪贴板')));
  stage.querySelectorAll('[data-use-prompt]').forEach((b) => b.addEventListener('click', () => {
    const p = DATA.prompts.find((x) => x.id === b.dataset.usePrompt);
    if (p) {
      state.imgPrompt = state.promptLang === 'zh' ? p.zh : p.orig;
      state.activeProposalBanner = `纯提示词库 · ${p.title} (${p.model})`;
      go({ mode: 'main', route: 'studio-image', galleryPublicMode: false });
      showToast(`已将纯提示词「${p.title}」载入图像合成台`);
    }
  }));
  const moreStatusBtn = $('moreStatusBtn');
  if (moreStatusBtn) moreStatusBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePopover('moreStatusPop'); });
  const inspSearch = $('inspSearch');
  if (inspSearch) {
    inspSearch.addEventListener('input', (e) => {
      state.inspQuery = e.target.value;
      state.inspPage = 1;
      state.promptPage = 1;
      const pos = e.target.selectionStart;
      render();
      const next = $('inspSearch');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
  const clearBtn = $('clearInspSearch');
  if (clearBtn) clearBtn.addEventListener('click', () => { state.inspQuery = ''; state.inspPage = 1; state.promptPage = 1; render(); });
  stage.querySelectorAll('[data-open-case]').forEach((el) =>
    el.addEventListener('click', () => window.CS.views.openCaseDissectDialog(el.dataset.openCase, el.dataset.openCase === 'c1' ? 1 : 0))
  );
  bindPagination(stage, 'insp', {
    onPage: (p) => { state.inspPage = p; render(); },
    onPageSize: (s) => { state.inspPageSize = s; state.inspPage = 1; render(); },
  });
  bindPagination(stage, 'prompts', {
    onPage: (p) => { state.promptPage = p; render(); },
    onPageSize: (s) => { state.promptPageSize = s; state.promptPage = 1; render(); },
  });
};
