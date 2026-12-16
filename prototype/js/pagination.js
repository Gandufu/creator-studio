window.CS = window.CS || {};

/**
 * Exact Frame Set Pagination Standard (cases-2560.jpg bottom):
 * Left: "显示 1–10 / 共 28 条" + inline page-size pills [10 条/页] [15 条/页] [28 条/页]
 * Right: [<] [1] [2] [3] [>]
 */
window.CS.paginate = function paginate(items, page, pageSize) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page || 1), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const slice = items.slice(startIdx, startIdx + pageSize);
  return {
    items: slice,
    total,
    totalPages,
    page: safePage,
    pageSize,
    start: total ? startIdx + 1 : 0,
    end: Math.min(total, startIdx + slice.length),
  };
};

window.CS.renderPagination = function renderPagination({ id, total, page, pageSize, totalPages, start, end, sizes = [10, 15, 28] }) {
  const pages = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return `<div class="pagination-bar" data-pg-id="${id}">
    <div class="pg-left">
      <span class="num">${total ? `显示 ${start}–${end} / 共 ${total} 条` : '共 0 条'}</span>
      <div class="pg-size-pills" role="group" aria-label="每页条数">
        ${sizes.map((s) => `<button class="pg-size-pill ${s === pageSize ? 'active' : ''}" data-pg-size-btn="${id}:${s}">${s} 条/页</button>`).join('')}
      </div>
    </div>
    <div class="pg-pages" role="navigation" aria-label="分页导航">
      <button class="pg-btn" data-pg-go="${id}:${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="上一页">‹</button>
      ${pages.map((p) => p === '...'
        ? '<span class="pg-ellipsis">···</span>'
        : `<button class="pg-btn ${p === page ? 'active' : ''}" data-pg-go="${id}:${p}" aria-current="${p === page ? 'page' : 'false'}">${p}</button>`
      ).join('')}
      <button class="pg-btn" data-pg-go="${id}:${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="下一页">›</button>
    </div>
  </div>`;
};

window.CS.bindPagination = function bindPagination(stage, id, { onPage, onPageSize }) {
  stage.querySelectorAll(`[data-pg-go^="${id}:"]`).forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.pgGo.split(':')[1]);
      onPage(target);
      const st = window.CS.$('stage');
      if (st) st.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
  stage.querySelectorAll(`[data-pg-size-btn^="${id}:"]`).forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = Number(btn.dataset.pgSizeBtn.split(':')[1]);
      onPageSize(s);
    });
  });
};
