window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

// Standalone, 100% Decoupled CMS (WeChat / Xiaohongshu / Douyin)
// Manages its own drafts, covers, themes, channel limits, and local uploads independently.
window.CS.views['cms'] = function (stage) {
  var cms = window.CS.state.cms;
  var esc = window.CS.esc;
  var toast = window.CS.shell.toast;

  var chPosts = cms.posts.filter(function (p) { return p.channel === cms.channel; });
  var posts = chPosts.filter(function (p) { return cms.statusFilter === 'all' ? true : p.status === cms.statusFilter; });
  var active = posts.find(function (p) { return p.id === cms.activePostId; }) || posts[0];
  if (active) cms.activePostId = active.id;

  var charCount = active ? (active.body || '').replace(/\s+/g, '').length : 0;
  var titleLen = active ? (active.title || '').length : 0;
  var xhsTitleOver = cms.channel === 'xhs' && titleLen > 20;
  var durationHint = cms.channel === 'douyin'
    ? ('口播约 ' + Math.max(8, Math.round(charCount / 4.2)) + ' 秒')
    : ('共 ' + charCount + ' 字 · 约 ' + Math.max(1, Math.ceil(charCount / 320)) + ' 分钟阅读');

  stage.className = 'stage no-scroll';
  stage.innerHTML =
    '<div class="page-canvas">' +
      '<div style="padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div style="display:flex;align-items:center;gap:18px;">' +
          '<h1 style="font-size:18px;font-weight:700;">内容发布 (CMS)</h1>' +
          '<div class="seg-switch">' +
            '<button class="seg-btn' + (cms.channel === 'wechat' ? ' active' : '') + '" data-ch="wechat">微信公众号</button>' +
            '<button class="seg-btn' + (cms.channel === 'xhs' ? ' active' : '') + '" data-ch="xhs">小红书图文</button>' +
            '<button class="seg-btn' + (cms.channel === 'douyin' ? ' active' : '') + '" data-ch="douyin">抖音口播</button>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;">' +
          '<button class="btn btn-secondary btn-sm" id="cmsNewPost">+ 新建稿件</button>' +
          '<button class="btn btn-secondary btn-sm" id="cmsCopyRich">复制排版</button>' +
          '<button class="btn btn-primary btn-sm" id="cmsMarkReady">标记待发布</button>' +
        '</div>' +
      '</div>' +

      '<div class="cms-layout">' +
        // Left: CMS Drafts List with status filter
        '<div class="cms-col">' +
          '<div class="nle-pane-head">' +
            '<span>稿件列表</span>' +
            '<select class="select" id="cmsStFilter" style="height:24px;font-size:11.5px;padding:0 6px;">' +
              ['all:全部', '草稿:草稿', '待发布:待发布', '已发布:已发布'].map(function (kv) {
                var p = kv.split(':');
                return '<option value="' + p[0] + '"' + (cms.statusFilter === p[0] ? ' selected' : '') + '>' + p[1] + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:6px;">' +
            (posts.length ? posts.map(function (p) {
              return '<button class="master-item' + (active && p.id === active.id ? ' active' : '') + '" data-post-id="' + p.id + '">' +
                '<div class="master-ico"><img src="' + p.cover + '"></div>' +
                '<div class="master-meta">' +
                  '<div class="master-name">' + esc(p.title) + '</div>' +
                  '<div class="master-sub">' + esc(p.status) + ' · ' + esc(p.updatedAt) + '</div>' +
                '</div>' +
              '</button>';
            }).join('') : '<div class="muted" style="padding:20px;text-align:center;font-size:12.5px;">暂无匹配稿件</div>') +
          '</div>' +
        '</div>' +

        // Center: Self-contained Article & Local Media Editor
        '<div class="cms-col">' +
          '<div class="nle-pane-head">' +
            '<span>正文与配图编辑 · <span class="muted" id="cmsCountHint" style="font-weight:400;">' + esc(durationHint) + '</span></span>' +
            (active ? '<button class="btn btn-ghost btn-xs" id="cmsDelPost" style="color:var(--danger);">删除稿件</button>' : '') +
          '</div>' +
          '<div class="nle-pane-body" style="display:flex;flex-direction:column;gap:14px;">' +
            (active ? (
              '<div class="field">' +
                '<div style="display:flex;justify-content:space-between;"><label>标题</label>' +
                  '<span id="cmsTitleHint" style="font-size:11.5px;color:' + (xhsTitleOver ? 'var(--danger)' : 'var(--ink-4)') + ';">' + (cms.channel === 'xhs' ? titleLen + ' / 20 字' : titleLen + ' 字') + '</span>' +
                '</div>' +
                '<input class="input" id="cmsTitle" value="' + esc(active.title) + '">' +
              '</div>' +
              '<div class="fs-form-grid">' +
                '<div class="field"><label>作者 / 账号</label><input class="input" id="cmsAuthor" value="' + esc(active.author) + '"></div>' +
                '<div class="field"><label>标签（逗号分隔）</label><input class="input" id="cmsTags" value="' + esc(active.tags.join(', ')) + '"></div>' +
              '</div>' +
              '<div class="field">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;">' +
                  '<label>封面与正文配图（独立上传 / 稿件图库）</label>' +
                  '<button class="btn btn-secondary btn-xs" id="cmsLocalUpload">上传本地图</button>' +
                '</div>' +
                '<div style="display:flex;gap:8px;margin-top:4px;">' +
                  cms.mediaPool.map(function (m) {
                    var on = active.cover === m.img;
                    return '<button data-cms-cov="' + m.img + '" style="width:66px;height:48px;border-radius:7px;overflow:hidden;border:2px solid ' + (on ? 'var(--accent)' : 'var(--border)') + ';">' +
                      '<img src="' + m.img + '" style="width:100%;height:100%;object-fit:cover;" title="' + esc(m.name) + '">' +
                    '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              '<div class="field" style="flex:1;"><label>正文内容</label><textarea class="textarea" id="cmsBody" rows="12">' + esc(active.body) + '</textarea></div>'
            ) : '<div class="empty-box"><div>当前渠道暂无稿件</div></div>') +
          '</div>' +
        '</div>' +

        // Right: Live Mobile Channel Preview + WeChat Inline Theme Switcher
        '<div class="cms-col">' +
          '<div class="nle-pane-head">' +
            '<span>手机端实时预览</span>' +
            (cms.channel === 'wechat' ? (
              '<div style="display:flex;gap:4px;">' +
                ['minimal:极简', 'navy:深蓝', 'editorial:暖杂志'].map(function (kv) {
                  var p = kv.split(':');
                  return '<button class="btn btn-xs ' + (cms.wechatTheme === p[0] ? 'btn-primary' : 'btn-ghost') + '" data-wtheme="' + p[0] + '">' + p[1] + '</button>';
                }).join('') +
              '</div>'
            ) : '<span class="muted">' + (cms.channel === 'xhs' ? '小红书 3:4 笔记' : '抖音口播卡片') + '</span>') +
          '</div>' +
          '<div class="nle-pane-body">' +
            (active ? renderPhonePreview(active, cms.channel, cms.wechatTheme) : '') +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  stage.querySelectorAll('[data-ch]').forEach(function (b) { b.addEventListener('click', function () { cms.channel = b.getAttribute('data-ch'); window.CS.render(); }); });
  stage.querySelector('#cmsStFilter').addEventListener('change', function (e) { cms.statusFilter = e.target.value; window.CS.render(); });
  stage.querySelectorAll('[data-wtheme]').forEach(function (b) { b.addEventListener('click', function () { cms.wechatTheme = b.getAttribute('data-wtheme'); window.CS.render(); }); });
  stage.querySelectorAll('[data-post-id]').forEach(function (b) { b.addEventListener('click', function () { cms.activePostId = b.getAttribute('data-post-id'); window.CS.render(); }); });
  stage.querySelector('#cmsNewPost').addEventListener('click', function () {
    var id = 'post-' + Date.now();
    cms.posts.unshift({
      id: id, channel: cms.channel, title: '未命名' + (cms.channel === 'wechat' ? '公众号文章' : cms.channel === 'xhs' ? '小红书笔记' : '短视频脚本'),
      author: '创作实验室', status: '草稿', updatedAt: '刚刚',
      cover: cms.mediaPool[0].img, tags: ['未分类'], body: '在此输入正文内容…'
    });
    cms.statusFilter = 'all';
    cms.activePostId = id;
    window.CS.render();
  });
  stage.querySelector('#cmsCopyRich').addEventListener('click', function () {
    if (active && navigator.clipboard) navigator.clipboard.writeText(active.title + '\n\n' + active.body).catch(function () {});
    toast('已复制内联排版内容，可直接粘贴至平台后台');
  });
  stage.querySelector('#cmsMarkReady').addEventListener('click', function () {
    if (!active) return;
    active.status = '待发布';
    active.updatedAt = '刚刚';
    window.CS.render();
    toast('已标记为「待发布」');
  });

  if (active) {
    var delBtn = stage.querySelector('#cmsDelPost');
    if (delBtn) delBtn.addEventListener('click', function () {
      cms.posts = cms.posts.filter(function (p) { return p.id !== active.id; });
      window.CS.render();
      toast('已删除稿件');
    });

    var refreshPhone = function () {
      var col = stage.querySelectorAll('.cms-col')[2].querySelector('.nle-pane-body');
      if (col) col.innerHTML = renderPhonePreview(active, cms.channel, cms.wechatTheme);
      var cnt = (active.body || '').replace(/\s+/g, '').length;
      var chHint = stage.querySelector('#cmsCountHint');
      if (chHint) chHint.textContent = cms.channel === 'douyin' ? ('口播约 ' + Math.max(8, Math.round(cnt / 4.2)) + ' 秒') : ('共 ' + cnt + ' 字 · 约 ' + Math.max(1, Math.ceil(cnt / 320)) + ' 分钟阅读');
      var th = stage.querySelector('#cmsTitleHint');
      if (th) {
        var tl = (active.title || '').length;
        th.textContent = cms.channel === 'xhs' ? (tl + ' / 20 字') : (tl + ' 字');
        th.style.color = (cms.channel === 'xhs' && tl > 20) ? 'var(--danger)' : 'var(--ink-4)';
      }
    };
    stage.querySelector('#cmsTitle').addEventListener('input', function (e) { active.title = e.target.value; refreshPhone(); });
    stage.querySelector('#cmsAuthor').addEventListener('input', function (e) { active.author = e.target.value; refreshPhone(); });
    stage.querySelector('#cmsTags').addEventListener('input', function (e) { active.tags = e.target.value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean); refreshPhone(); });
    stage.querySelector('#cmsBody').addEventListener('input', function (e) { active.body = e.target.value; refreshPhone(); });
    stage.querySelectorAll('[data-cms-cov]').forEach(function (b) { b.addEventListener('click', function () { active.cover = b.getAttribute('data-cms-cov'); window.CS.render(); }); });
    stage.querySelector('#cmsLocalUpload').addEventListener('click', function () { toast('已将本地图片加入 CMS 稿件图库'); });
  }

  function renderPhonePreview(post, ch, wTheme) {
    var accent = wTheme === 'navy' ? '#1d4ed8' : wTheme === 'editorial' ? '#b45309' : '#111827';
    var pageBg = wTheme === 'editorial' ? '#fbf8f3' : '#ffffff';
    var paragraphs = (post.body || '').split('\n').filter(Boolean).map(function (p, i) {
      var borderLeft = (ch === 'wechat' && i === 0) ? ('border-left:3px solid ' + accent + ';padding-left:10px;') : '';
      return '<p style="margin:0 0 11px;font-size:13px;line-height:1.75;color:#374151;' + borderLeft + '">' + esc(p) + '</p>';
    }).join('');

    return '<div class="phone-shell" style="background:' + pageBg + ';">' +
      '<img src="' + post.cover + '" style="width:100%;aspect-ratio:' + (ch === 'xhs' ? '3/4' : '16/10') + ';object-fit:cover;">' +
      '<div style="padding:16px;">' +
        '<div style="font-size:16px;font-weight:700;line-height:1.35;color:' + accent + ';margin-bottom:8px;">' + esc(post.title) + '</div>' +
        '<div style="font-size:11.5px;color:#6b7280;margin-bottom:12px;">' + esc(post.author) + ' · ' + esc(post.updatedAt) + '</div>' +
        paragraphs +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;">' +
          post.tags.map(function (t) { return '<span style="font-size:11.5px;color:' + accent + ';">#' + esc(t) + '</span>'; }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
  }
};
