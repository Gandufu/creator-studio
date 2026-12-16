window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.renderDesignSystem = function renderDesignSystem() {
  const { state, ICONS } = window.CS;
  const tab = state.dsTab;

  const swatches = [
    ['--bg-app', '主工作纯白底', 'Light #FFFFFF / Dark #181B22'],
    ['--bg-sidebar', '冷灰侧栏底', 'Light #F6F7FA / Dark #1D212A'],
    ['--bg-subtle', '浅控件槽底', 'Light #F2F4F8 / Dark #242A36'],
    ['--bg-stage', '画布舞台衬底', 'Light #F7F8FB / Dark #14171D'],
    ['--border-default', '1px 极淡主边', 'Light #E6E9F0 / Dark #2E3440'],
    ['--text-primary', '主文本 Ink', 'Light #16181D / Dark #F1F4F9'],
    ['--text-muted', '辅助元信息', 'Light #6F7785 / Dark #98A2B3'],
    ['--accent', 'Frame Set 钴蓝强调', 'Light #2857EB / Dark #6D94FF'],
    ['--accent-soft', '钴蓝极淡柔底', 'Light #EBF0FF / Dark 18% Tint'],
    ['--status-ok', '成功 / 已发布', 'Light #1A8754 / Dark #3FCF8E'],
    ['--status-warn', '待核对 / 待审', 'Light #C47A10 / Dark #F5B547'],
    ['--status-danger', '失败 / 撤销', 'Light #D43B4A / Dark #F46B78'],
  ];

  let body = '';
  if (tab === 'foundations') {
    body = `
      <section class="card">
        <div class="card-title"><span>1. 色彩 Tokens（点击右上角主题按钮实时核验 Light / Dark 双态）</span><span class="badge accent">specs/contracts/design-tokens.json</span></div>
        <div class="ds-swatch-grid">
          ${swatches.map(([v, name, note]) => `<div class="ds-swatch">
            <div class="ds-swatch-color" style="background:var(${v});"></div>
            <div class="ds-swatch-meta"><b>${v}</b><div>${name}</div><small>${note}</small></div>
          </div>`).join('')}
        </div>
      </section>

      <section class="card">
        <div class="card-title"><span>2. 字体层级与等宽数字规范</span><span class="badge">tabular-nums · 系统无衬线</span></div>
        <div class="setting-row"><div><div style="font-size:20px;font-weight:600;line-height:28px;">页面主标题 Page Title</div><small class="mono">20px / 28px · Weight 600 · -0.015em（严禁 36px 营销口号）</small></div><span class="badge">h1</span></div>
        <div class="setting-row"><div><div style="font-size:14px;font-weight:600;line-height:20px;">分区与卡片标题 Section Title</div><small class="mono">14px / 20px · Weight 600</small></div><span class="badge">h2 / card</span></div>
        <div class="setting-row"><div><div style="font-size:13.5px;line-height:20px;">正文与列表单元格 Body Text — 创作者当导演，AI 组织制作。</div><small class="mono">13.5px / 20px · Weight 400</small></div><span class="badge">body</span></div>
        <div class="setting-row"><div><div style="font-size:12px;color:var(--text-muted);" class="num">2048 × 1536 · 12 fps · SHA-256: <span class="mono">8f3c91a2e4b07d</span></div><small class="mono">12px / 16px · Meta & Monospace Hash</small></div><span class="badge">meta / mono</span></div>
      </section>

      <section class="card">
        <div class="card-title"><span>3. 4px 空间网格与圆角体系</span></div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;">
          ${[4, 8, 12, 16, 20, 24, 32].map((s) => `<div style="text-align:center;">
            <div style="width:${s}px;height:${s}px;background:var(--accent-soft);border:1px solid var(--accent);border-radius:4px;margin:0 auto 6px;"></div>
            <div class="mono" style="font-size:11px;color:var(--text-muted);">${s}px</div>
          </div>`).join('')}
          <div style="margin-left:auto;display:flex;gap:10px;align-items:center;">
            <div style="padding:8px 12px;border:1px solid var(--border-strong);border-radius:7px;font-size:12px;">控件 7px</div>
            <div style="padding:8px 12px;border:1px solid var(--border-strong);border-radius:10px;font-size:12px;">卡片 10px</div>
            <div style="padding:8px 12px;border:1px solid var(--border-strong);border-radius:12px;font-size:12px;">弹窗 12px</div>
          </div>
        </div>
      </section>`;
  } else if (tab === 'layout') {
    body = `
      <section class="card">
        <div class="card-title"><span>四级容器定宽蓝图（彻底根治 2400px 满屏空框）</span><button class="btn btn-secondary btn-sm" onclick="CS.$('toggleSpecs').click()">切换实时规范标尺</button></div>
        <div class="ds-layout-blueprint">
          <div class="ds-tier-bar" style="width:100%;"><span>.page-canvas · 全视口创作台（472px 4 槽角色合成 / 244px+288px 三栏专业模式）</span><span class="mono">100vw</span></div>
          <div class="ds-tier-bar" style="width:92%;"><span>.page-wide · 工作台 / 项目 / 素材与参考库 / 灵感案例库（5 列无框画廊）</span><span class="mono">max-width: 1600px</span></div>
          <div class="ds-tier-bar" style="width:68%;"><span>.page-medium · 全局配置 4 列行 / MCP 授权与提案 / Google 云盘交付队列</span><span class="mono">max-width: 1160px</span></div>
          <div class="ds-tier-bar" style="width:52%;"><span>.page-narrow · 原工作台资料 / 模型连接 / 账号 / 字典 / 数据核验</span><span class="mono">max-width: 840px</span></div>
        </div>
      </section>
      <section class="card">
        <div class="card-title"><span>应用外壳几何契约（Figma × OpenAI Platform）</span></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>区域</th><th>尺寸规范</th><th>核心硬约束</th></tr></thead>
          <tbody>
            <tr><td>主侧栏 / Settings 子侧栏</td><td class="mono">224px ↔ 58px</td><td>日常严格 5 项一级入口，零折叠组；点击左下角设置整体切换为 Settings 二级栏</td></tr>
            <tr><td>顶部栏 Topbar</td><td class="mono">height: 56px</td><td>只留侧栏折叠 + 面包屑 + ⌘K + 全站唯一项目上下文 + 任务气泡 + 主题；页面内禁止重复放项目下拉框</td></tr>
            <tr><td>右侧 Inspector</td><td class="mono">width: 288px</td><td>取代全部创作参数 &lt;details&gt;；两列 78px 标签 + 紧凑控件对齐</td></tr>
            <tr><td>右侧抽屉 Drawer</td><td class="mono">width: 468px</td><td>取代 README 页面与长折叠日志；承载本机导入、网页采集、? 接入指引与环境变量</td></tr>
          </tbody>
        </table></div>
      </section>`;
  } else if (tab === 'components') {
    body = `
      <section class="card">
        <div class="card-title"><span>1. 按钮层级与 34px 统一密度（全部按内容定宽，绝不拉伸）</span></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <button class="btn btn-primary" onclick="CS.showToast('Primary CTA')">主操作 Primary</button>
          <button class="btn btn-secondary" onclick="CS.showToast('Secondary Action')">次操作 Secondary</button>
          <button class="btn btn-ghost" onclick="CS.showToast('Ghost Action')">轻量 Ghost</button>
          <button class="btn btn-secondary btn-danger" onclick="CS.showToast('Danger Action')">危险操作</button>
          <button class="btn btn-primary" disabled>禁用态</button>
          <button class="btn btn-secondary btn-sm">紧凑 30px</button>
        </div>
      </section>

      <section class="card">
        <div class="card-title"><span>2. 表单控件、分段切换与语义徽标</span></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px;">
          <input class="input" placeholder="34px 标准输入框" style="width:200px;">
          <select class="select" style="width:160px;"><option>34px 下拉选择</option><option>雨夜霓虹短片</option></select>
          <div class="seg"><button class="active">画廊</button><button>表格</button></div>
          <button class="switch on" id="dsDemoSwitch" aria-label="示例开关"></button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="badge">默认徽标</span>
          <span class="badge accent">锁定 · 人像</span>
          <span class="badge ok"><span class="badge-dot"></span>已同步 / 有效</span>
          <span class="badge warn"><span class="badge-dot"></span>待核对 / 待审</span>
          <span class="badge danger"><span class="badge-dot"></span>待处理 / 失败</span>
          <span class="badge info">规划中</span>
        </div>
      </section>

      <section class="card">
        <div class="card-title"><span>3. 详情弹窗底部操作铁律：1 主 + 最多 2 次 + ··· 更多菜单</span></div>
        <div style="border:1px solid var(--border-subtle);border-radius:8px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;background:var(--bg-sidebar);">
          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm">收藏</button>
            <button class="btn btn-secondary btn-sm">编辑</button>
            <button class="btn btn-secondary btn-sm" onclick="CS.showToast('低频与危险操作（交付云盘/复制摘要/归档/删除）收入 ···')">···</button>
          </div>
          <button class="btn btn-primary btn-sm">用于创作</button>
        </div>
      </section>

      <section class="card">
        <div class="card-title"><span>4. 统一列表分页器标准（Frame Set 胶囊条数 + 区间计数 + 页码）</span></div>
        ${window.CS.renderPagination({ id: 'dsDemo', total: 28, page: 2, pageSize: 10, totalPages: 3, start: 11, end: 20, sizes: [10, 15, 28] })}
      </section>`;
  } else {
    body = `
      <div class="two-col-cards">
        <section class="card">
          <div class="card-title"><span>反例 1：旧版拉伸按钮 + GPT 免责墙</span><span class="badge danger">严禁出现</span></div>
          <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">以只读方式核对原件摘要、名称和项目。只将你明确勾选的图片与其原始提示词引入当前工作区。相同原件重复导入将跳过。</p>
          <button class="old-stretched-btn">核对原资料（800px 拉满通栏）</button>
        </section>
        <section class="card">
          <div class="card-title"><span>正例 1：定宽单列 + 零废话 + 触发确认</span><span class="badge ok">Spec 基准</span></div>
          <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:12px;">从旧版资料库选择性引入图片与提示词。</p>
          <div style="display:flex;gap:8px;align-items:center;">
            <select class="select" style="min-width:180px;"><option>雨夜霓虹短片</option></select>
            <button class="btn btn-primary" onclick="CS.go({mode:'settings',route:'set-legacy'})">查看原工作台资料页 →</button>
          </div>
        </section>
      </div>
      <div class="two-col-cards">
        <section class="card">
          <div class="card-title"><span>反例 2：原生 &lt;details&gt; 黑三角 + 裸贴 README</span><span class="badge danger">全站清零</span></div>
          <div style="padding:10px;border:1px solid var(--border-default);border-radius:6px;font-size:12.5px;color:var(--text-muted);">▸ 展开查看原件 SHA-256 摘要与环境变量说明…</div>
        </section>
        <section class="card">
          <div class="card-title"><span>正例 2：行内摘要 + 右侧 Inspector / ? 抽屉</span><span class="badge ok">Spec 基准</span></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="hash-inline">8f3c91a2e4b07d…</span>
            <button class="btn btn-secondary btn-sm" onclick="CS.go({mode:'settings',route:'set-connections'})">查看 ? 抽屉示例 →</button>
          </div>
        </section>
      </div>`;
  }

  return `<div class="page-wide">
    <div class="page-head">
      <div>
        <h1 class="page-title">UI 基础与设计系统规范（Frame Set × Figma × OpenAI 基准）</h1>
        <p class="page-sub">对应 specs/01-design-system/* 与 specs/contracts/design-tokens.json，供视觉评审与 GPT 开发直接对照。</p>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="CS.openArchDialog()">查看四层产品架构闭环</button>
    </div>
    <div class="tabs">
      <button class="tab ${tab === 'foundations' ? 'active' : ''}" data-dstab="foundations">色彩 · 排版 · 间距</button>
      <button class="tab ${tab === 'layout' ? 'active' : ''}" data-dstab="layout">容器定宽与外壳布局</button>
      <button class="tab ${tab === 'components' ? 'active' : ''}" data-dstab="components">基础组件原语矩阵</button>
      <button class="tab ${tab === 'antipatterns' ? 'active' : ''}" data-dstab="antipatterns">反模式清零对照</button>
    </div>
    ${body}
  </div>`;
};

window.CS.views.bindDesignSystem = function bindDesignSystem(stage) {
  stage.querySelectorAll('[data-dstab]').forEach((b) =>
    b.addEventListener('click', () => { window.CS.state.dsTab = b.dataset.dstab; window.CS.render(); })
  );
  const sw = window.CS.$('dsDemoSwitch');
  if (sw) sw.addEventListener('click', () => sw.classList.toggle('on'));
};
