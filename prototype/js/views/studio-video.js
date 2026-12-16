window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

const CAM_PRESETS = [
  ['dolly_in', '缓慢推镜', 'Dolly In'],
  ['tracking', '低机位跟拍', 'Tracking'],
  ['orbit', '360° 环绕', 'Orbit'],
  ['pull_out', '拉远定场', 'Pull Out'],
  ['handheld', '手持电影感', 'Handheld'],
  ['static', '固定微动', 'Static'],
];

/* ===== Real-Time Cinematic Video Motion Canvas Renderer (Dolly / Orbit / Rain / Anamorphic Flare / Live Audio Bars) ===== */
function mountVideoPreviewCanvas(canvasEl, shot, opts) {
  if (!canvasEl || !shot) return;
  const ctx = canvasEl.getContext('2d');
  const img = new Image();
  img.src = shot.img;
  let loaded = false;
  img.onload = () => { loaded = true; };

  const drops = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 47) % 100,
    y: (i * 29) % 100,
    len: 12 + (i % 16),
    spd: 0.7 + (i % 5) * 0.28,
  }));

  let t = 0;
  let animId = null;

  function draw() {
    const w = canvasEl.width;
    const h = canvasEl.height;
    const playing = opts.getPlaying();
    const cam = opts.getCamera();
    const audioOn = opts.getAudio();

    if (playing) t += 0.016;
    const durSec = parseInt(shot.dur, 10) || 8;
    const progress = (t % durSec) / durSec;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    if (loaded) {
      let scale = 1.08;
      let tx = 0;
      let ty = 0;
      if (cam === 'dolly_in') scale = 1.04 + progress * 0.16;
      else if (cam === 'pull_out') scale = 1.22 - progress * 0.16;
      else if (cam === 'tracking') { scale = 1.14; tx = (progress - 0.5) * 56; }
      else if (cam === 'orbit') { scale = 1.15; tx = Math.sin(progress * Math.PI * 2) * 32; ty = Math.cos(progress * Math.PI * 2) * 10; }
      else if (cam === 'handheld') { scale = 1.12; tx = Math.sin(t * 3.1) * 7; ty = Math.cos(t * 2.4) * 5; }
      else { scale = 1.05 + Math.sin(progress * Math.PI) * 0.03; }

      const iw = img.naturalWidth || 1600;
      const ih = img.naturalHeight || 900;
      const fit = Math.max(w / iw, h / ih) * scale;
      const dw = iw * fit;
      const dh = ih * fit;
      ctx.drawImage(img, (w - dw) / 2 + tx, (h - dh) / 2 + ty, dw, dh);
    }

    // Subtle cinematic vignette + cyan rim flare
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,9,16,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    const flareX = w * (0.28 + Math.sin(t * 0.5) * 0.15);
    const flare = ctx.createRadialGradient(flareX, h * 0.34, 4, flareX, h * 0.34, 150);
    flare.addColorStop(0, 'rgba(34,211,238,0.22)');
    flare.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, w, h);

    // Subtle motion rain streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = 1;
    drops.forEach((d) => {
      if (playing) d.y = (d.y + d.spd * 2.4) % 100;
      const px = (d.x / 100) * w;
      const py = (d.y / 100) * h;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 3, py + d.len);
      ctx.stroke();
    });

    // Bottom playback progress rail + live Native Audio equalizer bars
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    ctx.fillRect(0, h - 42, w, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(14, h - 10, w - 28, 3);
    ctx.fillStyle = '#6d94ff';
    ctx.fillRect(14, h - 10, (w - 28) * progress, 3);

    const curSec = (progress * durSec).toFixed(1).padStart(4, '0');
    ctx.fillStyle = '#eef1f8';
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillText(`00:0${curSec} / 00:0${durSec}.0  ·  ${shot.model}  ·  ${shot.camera}`, 14, h - 20);

    if (audioOn) {
      const bars = 14;
      for (let i = 0; i < bars; i++) {
        const bh = playing ? 4 + Math.abs(Math.sin(t * 6 + i * 0.8)) * 14 : 4;
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(w - 16 - (bars - i) * 5, h - 16 - bh, 3, bh);
      }
      ctx.fillStyle = '#86efac';
      ctx.font = '600 10.5px sans-serif';
      ctx.fillText('🔊 原生音频', w - 150, h - 20);
    }

    if (document.body.contains(canvasEl)) animId = requestAnimationFrame(draw);
  }
  animId = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(animId);
}

/* ===== Reusable Asset Picker Modal for Video Reference Slots ===== */
window.CS.views.openVideoSlotPicker = function openVideoSlotPicker(slotTarget) {
  const { $, DATA, state, openDialog, closeDialog, render, showToast } = window.CS;
  const list = DATA.spaceItems.filter((it) => it.modality === 'image');
  const labels = {
    first: '首帧参考图 (First Frame)',
    last: '尾帧参考图 (Last Frame)',
    character: '主体参考 · 人物角色锁',
    costume: '主体参考 · 服装/道具锁',
    scene: '主体参考 · 场景光影锁',
  };
  openDialog({
    title: `从资料空间选入 · ${labels[slotTarget] || '参考图'}`,
    wide: true,
    body: `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
      ${list.map((it) => `<article class="asset-v5-card" data-vslot-pick="${it.id}">
        <div class="asset-v5-thumb" style="aspect-ratio:16/10;">
          <img src="${it.img}" alt="${it.title}">
          <span class="ver-stack-pill">${it.catLabel}</span>
        </div>
        <div style="padding:8px;">
          <b style="font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</b>
          <span style="font-size:11px;color:var(--text-muted);">${it.spaceName}</span>
        </div>
      </article>`).join('')}
    </div>`,
    foot: `<button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>`,
  });
  $('dialogBody').querySelectorAll('[data-vslot-pick]').forEach((card) => {
    card.addEventListener('click', () => {
      const it = DATA.spaceItems.find((x) => x.id === card.dataset.vslotPick);
      if (!it) return;
      const obj = { id: it.id, title: it.title, img: it.img };
      if (slotTarget === 'first') state.videoFirstFrame = obj;
      else if (slotTarget === 'last') state.videoLastFrame = obj;
      else state.videoIngredients[slotTarget] = obj;
      closeDialog();
      showToast(`已填入「${it.title}」至 ${labels[slotTarget]}`);
      render();
    });
  });
};

window.CS.views.renderVideoStudio = function renderVideoStudio() {
  const { DATA, state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const sub = state.videoSubMode || 'gen';
  const shots = state.videoShots;
  const curShot = shots[state.videoActiveShotIdx] || shots[0];
  const clips = state.videoClips;
  const curClip = clips[state.studioVideoClip] || clips[0];
  const selId = state.liveSelection?.nodeId || '';

  let mainBody = '';

  if (sub === 'gen') {
    const gMode = state.videoGenMode || 'flf';
    const genModes = [
      ['flf', '首尾帧过渡'],
      ['ingredients', '主体参考锁'],
      ['t2v', '文生视频'],
      ['extend', '延展与编辑'],
    ];

    let refSlotsHtml = '';
    if (gMode === 'flf') {
      refSlotsHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <b style="font-size:12px;">首帧 / 尾帧参考槽（点击从资料空间替换）</b>
          <button class="link-quiet" style="font-size:11.5px;" id="swapFlfBtn">⇄ 互换首尾</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="slot-box" data-pick-vslot="first">
            <div class="slot-box-thumb"><img src="${state.videoFirstFrame.img}" alt=""><span class="ver-stack-pill" style="font-size:10px;">首帧 Start</span></div>
            <div class="slot-box-foot"><span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${state.videoFirstFrame.title}</span></div>
          </div>
          <div class="slot-box" data-pick-vslot="last">
            <div class="slot-box-thumb"><img src="${state.videoLastFrame.img}" alt=""><span class="ver-stack-pill" style="font-size:10px;">尾帧 End</span></div>
            <div class="slot-box-foot"><span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${state.videoLastFrame.title}</span></div>
          </div>
        </div>`;
    } else if (gMode === 'ingredients') {
      const ing = state.videoIngredients;
      refSlotsHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <b style="font-size:12px;">多参考主体锁（Ingredients · 跨镜一致）</b>
          <span class="badge accent" style="font-size:10px;">最多 3 槽</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
          ${[['character', '人物锁', ing.character], ['costume', '服装锁', ing.costume], ['scene', '场景锁', ing.scene]].map(([k, lbl, obj]) => `
            <div class="slot-box" data-pick-vslot="${k}">
              <div class="slot-box-thumb" style="aspect-ratio:1/1;"><img src="${obj.img}" alt=""><span class="ver-stack-pill" style="font-size:9.5px;">🔒 ${lbl}</span></div>
              <div class="slot-box-foot" style="padding:4px 6px;font-size:10.5px;"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${obj.title}</span></div>
            </div>`).join('')}
        </div>`;
    } else if (gMode === 'extend') {
      refSlotsHtml = `
        <div style="padding:10px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);display:grid;grid-template-columns:72px minmax(0,1fr);gap:10px;align-items:center;">
          <img src="${curShot.img}" alt="" style="width:72px;height:52px;border-radius:7px;object-fit:cover;">
          <div style="min-width:0;">
            <span class="badge accent" style="font-size:10px;margin-bottom:3px;">当前延展/编辑源片段</span>
            <b style="font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${curShot.title}</b>
            <span style="font-size:11px;color:var(--text-muted);">自动抽取末帧向后延展，或修改光影/天气/镜头</span>
          </div>
        </div>`;
    } else {
      refSlotsHtml = `
        <div style="padding:9px 11px;border-radius:9px;background:var(--accent-soft);color:var(--accent);font-size:12px;">
          纯文生视频（T2V）模式：直接用影视语言描述主体、动作、光影与环境声音。
        </div>`;
    }

    mainBody = `
      <div class="vidgen-grid">
        <!-- Left: Full AI Video Generation Console -->
        <aside class="vidgen-controls">
          <div class="seg" style="width:100%;">
            ${genModes.map(([k, lbl]) => `<button class="${gMode === k ? 'active' : ''}" data-vgmode="${k}" style="flex:1;font-size:11.5px;padding:0 4px;">${lbl}</button>`).join('')}
          </div>

          ${refSlotsHtml}

          <div class="field" style="margin-bottom:0;">
            <label>视频生成提示词（动作 / 运镜 / 光影 / 音效）</label>
            <textarea class="textarea" id="vidFlowPrompt" rows="4" style="width:100%;font-size:12px;line-height:1.55;">${state.videoFlowPrompt}</textarea>
          </div>

          <div>
            <div style="font-size:12px;font-weight:600;color:var(--text-secondary);margin-bottom:6px;">电影运镜控制 (Camera Motion)</div>
            <div class="cam-grid">
              ${CAM_PRESETS.map(([k, zh]) => `<button class="cam-pill ${state.videoCamera === k ? 'active' : ''}" data-vcam="${k}">${zh}</button>`).join('')}
            </div>
          </div>

          <div class="field" style="margin-bottom:0;">
            <label>视频模型路由 (Cloud API / 本地 GPU)</label>
            <select class="select" id="vidModelSel" style="width:100%;">
              ${['Veo 3.1 (原生音频)', 'Gemini Omni 1.2 Flash (参考与编辑)', 'Kling 2.0 Master', 'Wan 2.1 I2V (本地 GPU 零费用)'].map((m) => `<option ${state.videoModel === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <div class="field" style="margin-bottom:0;">
              <label>时长</label>
              <select class="select" id="vidDurSel" style="width:100%;">
                ${['5s', '8s', '10s'].map((d) => `<option ${state.videoDuration === d ? 'selected' : ''}>${d}</option>`).join('')}
              </select>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>画幅</label>
              <select class="select" id="vidAspSel" style="width:100%;">
                ${['16:9', '9:16', '1:1'].map((a) => `<option ${state.videoAspect === a ? 'selected' : ''}>${a}</option>`).join('')}
              </select>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>画质</label>
              <select class="select" id="vidResSel" style="width:100%;">
                ${['720p', '1080p', '4K'].map((r) => `<option ${state.videoRes === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
          </div>

          <label class="check-row" style="margin:0;">
            <input type="checkbox" id="vidNativeAudioChk" ${state.videoNativeAudio ? 'checked' : ''}>
            <span><b>同步生成原生环境音效与对白</b>（Native Audio）</span>
          </label>

          <button class="btn btn-primary" id="vidGenerateShotBtn" style="width:100%;margin-top:auto;">✦ 生成视频分镜（${state.videoDuration} · ${state.videoRes}）</button>
        </aside>

        <!-- Right: Animated Cinematic Preview Monitor + Google Flow Storyboard Shot Pool -->
        <section class="vidgen-stage">
          <div class="vidgen-player-card ${selId.includes('vid:') ? 'node-selected' : ''}" data-studio-node-id="vid:${sp.id}:${curShot.id}">
            <div class="vidgen-canvas-box">
              <canvas id="vidGenPreviewCanvas" width="840" height="360" style="width:100%;height:100%;display:block;"></canvas>
              <div style="position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;">
                <div style="display:flex;gap:6px;pointer-events:auto;">
                  <span class="badge accent" style="background:rgba(15,18,24,0.85);">${curShot.mode}</span>
                  <span class="badge" style="background:rgba(15,18,24,0.85);color:#eef1f8;">${curShot.aspect} · ${state.videoRes} · ${state.videoFps}</span>
                </div>
                <button class="btn btn-secondary btn-sm" id="vidGenPlayBtn" style="height:28px;pointer-events:auto;">${state.videoGenPlaying ? '⏸ 暂停预览' : '▶ 动态预览'}</button>
              </div>
            </div>
            <div style="padding:11px 14px;background:var(--bg-app);border-top:1px solid var(--border-default);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="min-width:0;">
                <b style="font-size:13.5px;display:block;">${curShot.title}</b>
                <span style="font-size:12px;color:var(--text-muted);">${curShot.prompt}</span>
              </div>
              <div style="display:flex;gap:7px;flex-shrink:0;">
                <button class="btn btn-secondary btn-sm" id="vidExtendShotBtn">+ 延展镜头 (+5s)</button>
                <button class="btn btn-primary btn-sm" id="vidSendShotToNleBtn">🎞️ 送入多轨时间轴剪辑 →</button>
              </div>
            </div>
          </div>

          <!-- Storyboard Shot Pool -->
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
              <b style="font-size:13px;">🎬 分镜资产池（Google Flow Storyboard · ${shots.length} 镜头）</b>
              <span class="muted" style="font-size:12px;">点击切换动态预览，或一键追加至多轨 NLE 时间轴</span>
            </div>
            <div class="shot-pool-grid">
              ${shots.map((s, idx) => `
                <article class="shot-card ${state.videoActiveShotIdx === idx ? 'active' : ''}" data-pick-shot="${idx}">
                  <div style="position:relative;aspect-ratio:16/10;background:#090b10;overflow:hidden;">
                    <img src="${s.img}" alt="${s.title}" style="width:100%;height:100%;object-fit:cover;">
                    <span class="ver-stack-pill">${s.dur}</span>
                    ${s.inTimeline ? '<span class="drive-sync-tag">✓ 已入轨</span>' : ''}
                  </div>
                  <div style="padding:8px 9px;display:flex;flex-direction:column;gap:4px;">
                    <b style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.title}</b>
                    <span style="font-size:11px;color:var(--text-muted);">${s.model} · ${s.camera.split(' ')[0]}</span>
                    <div style="display:flex;gap:5px;margin-top:3px;" onclick="event.stopPropagation()">
                      <button class="btn btn-secondary btn-sm" style="height:23px;font-size:11px;flex:1;" data-shot-add-nle="${idx}">+ 入轨</button>
                      <button class="btn btn-soft btn-sm" style="height:23px;font-size:11px;flex:1;" data-shot-save="${idx}">☁ 存网盘</button>
                    </div>
                  </div>
                </article>`).join('')}
            </div>
          </div>
        </section>
      </div>`;
  } else {
    // Sub-mode B: CapCut Web × Descript × Frame.io Multi-Track NLE
    const secs = Math.round((state.studioVideoPos / 100) * 30);
    const tc = `00:${String(secs).padStart(2, '0')}:12 / 00:30:00`;
    const isVert = state.videoAspect !== '16:9';
    const leftTab = state.videoLeftTab === 'subtitles' ? 'subtitles' : 'transcript';
    const rightTab = state.videoRightTab || 'space';
    const cutIds = state.videoCutIds || new Set();
    const spaceImgs = DATA.spaceItems.filter((x) => x.modality === 'image' || x.modality === 'video').slice(0, 5);

    const subCss = state.videoSubStyle === 'viral'
      ? 'background:rgba(0,0,0,0.75);color:#fde047;font-weight:800;border:1px solid rgba(253,224,71,0.45);font-size:12px;'
      : state.videoSubStyle === 'cinema'
        ? 'background:transparent;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,0.95);letter-spacing:0.06em;font-size:11.5px;'
        : 'background:rgba(255,255,255,0.95);color:#111827;font-weight:650;font-size:11.5px;';

    mainBody = `
      <div class="nle-v4-wrap" style="width:100%;">
        <div class="nle-v4-top">
          <!-- Left: Descript Transcript Cut & Subtitle Styles -->
          <aside class="nle-v4-panel left">
            <div class="nle-dark-tabs">
              <button class="nle-dark-tab ${leftTab === 'transcript' ? 'active' : ''}" data-vltab="transcript">Descript 文本剪辑</button>
              <button class="nle-dark-tab ${leftTab === 'subtitles' ? 'active' : ''}" data-vltab="subtitles">字幕样式</button>
            </div>
            ${leftTab === 'transcript' ? `
              <div style="padding:10px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
                <div style="padding:8px 10px;border-radius:8px;background:rgba(109,148,255,0.14);border:1px solid rgba(109,148,255,0.3);font-size:11.5px;display:grid;gap:6px;">
                  <div>${state.videoFillerRemoved ? '✓ Whisper 已清除 2 处口头禅与气口（省 2.4s）' : 'Whisper 检测到 2 处口头禅与气口'}</div>
                  <button class="btn btn-primary btn-sm" id="removeFillerBtn" style="height:24px;width:fit-content;">${state.videoFillerRemoved ? '↺ 还原原声气口' : '✨ 一键去气口 (-2.4s)'}</button>
                </div>
                ${clips.map((c) => {
                  const isCut = cutIds.has(c.id);
                  return `<div class="nle-dark-row ${isCut ? 'cut' : ''}" data-tcut="${c.id}" style="${c.id === state.studioVideoClip ? 'border-color:#6d94ff;' : ''}">
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                      <span class="mono" style="color:#6d94ff;font-size:11px;">${c.tc}</span>
                      <span style="font-size:10.5px;color:${isCut ? '#fb7185' : '#4ade80'};">${isCut ? '已软剪除' : '点击软删段落'}</span>
                    </div>
                    <div style="line-height:1.5;">${state.videoFillerRemoved ? c.line : c.filler}</div>
                  </div>`;
                }).join('')}
              </div>` : `
              <div style="padding:10px;overflow-y:auto;display:grid;gap:8px;">
                ${[
                  ['viral', '抖音爆款黄字', '高对比黑底亮黄粗体', 'color:#fde047;background:#000;'],
                  ['cinema', '电影双语字幕', '透明底 + 英文副标题', 'color:#fff;background:#1e293b;'],
                  ['classic', '小红书白底标签', '白底黑字胶囊', 'color:#111;background:#fff;'],
                ].map(([k, title, desc, preview]) => `<button data-vsub="${k}" class="nle-dark-row" style="text-align:left;${state.videoSubStyle === k ? 'border-color:#6d94ff;background:rgba(109,148,255,0.2);' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <b>${title}</b><span style="padding:2px 7px;border-radius:4px;font-size:10.5px;font-weight:700;${preview}">字幕 Aa</span>
                  </div>
                  <div style="font-size:11px;color:#94a3b8;">${desc}</div>
                </button>`).join('')}
              </div>`}
          </aside>

          <!-- Center: Monitor -->
          <section style="display:flex;flex-direction:column;min-width:0;min-height:0;background:#090b10;">
            <div class="nle-monitor-screen" style="flex:1;padding:12px;">
              <div class="nle-monitor-frame ${selId.includes('vid:') ? 'node-selected' : ''}" data-studio-node-id="vid:${sp.id}:clip-${curClip.id}" style="${isVert ? 'height:100%;max-height:340px;aspect-ratio:9/16;width:auto;' : 'width:min(520px,100%);aspect-ratio:16/9;'}">
                <img src="${curClip.img}" alt="${curClip.name}" style="width:100%;height:100%;object-fit:cover;transform:scale(${(state.videoZoom / 100).toFixed(2)});">
                <button class="nle-pin" style="top:30%;left:42%;" onclick="CS.showToast('Frame.io 帧批注 #${curClip.id + 1}：卡在 BGM 第 4 拍转场')">${curClip.id + 1}</button>
                ${state.videoSafeZone ? `<div class="safe-zone-right"><span>♥</span><span>💬</span><span>★</span><span>↗</span></div><div class="safe-zone-bottom">${isVert ? '9:16 底部文案安全区' : '16:9 底部进度条避让区'}</div>` : ''}
                <div style="position:absolute;bottom:${state.videoSafeZone ? '26%' : '12px'};left:50%;transform:translateX(-50%);padding:4px 10px;border-radius:6px;max-width:86%;text-align:center;line-height:1.35;${subCss}">
                  ${curClip.line.slice(0, isVert ? 15 : 26)}
                </div>
              </div>
            </div>
            <div class="nle-transport" style="padding:0 12px;">
              <div style="display:flex;align-items:center;gap:8px;">
                <button class="btn btn-primary btn-sm" id="videoPlayBtn" style="height:26px;">${state.studioVideoPlaying ? '⏸ 暂停' : '▶ 播放'}</button>
                <span class="mono" style="font-size:12px;">${tc}</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <button class="btn btn-secondary btn-sm" id="vidBeatSnapBtn" style="height:26px;${state.videoBeatSnap ? 'border-color:#4ade80;color:#4ade80;' : ''}">${state.videoBeatSnap ? '✓ Beat-Snap 节拍吸附' : '开启节拍吸附'}</button>
                <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.14);">
                  <button class="${isVert ? 'active' : ''}" data-vaspect="9:16">9:16</button>
                  <button class="${!isVert ? 'active' : ''}" data-vaspect="16:9">16:9</button>
                </div>
                <button class="btn btn-secondary btn-sm" id="videoSafeBtn" style="height:26px;">${state.videoSafeZone ? '✓ 安全区' : '安全区'}</button>
              </div>
            </div>
          </section>

          <!-- Right: Generated Shots Pool + Asset Space Direct Drop-in -->
          <aside class="nle-v4-panel right">
            <div class="nle-dark-tabs">
              <button class="nle-dark-tab ${rightTab === 'space' ? 'active' : ''}" data-vrtab="space">分镜池 & 资料空间</button>
              <button class="nle-dark-tab ${rightTab === 'props' ? 'active' : ''}" data-vrtab="props">属性与审片</button>
            </div>
            ${rightTab === 'space' ? `
              <div style="padding:10px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
                <div style="font-size:11px;color:#6d94ff;font-weight:600;">✨ AI 已生成分镜（点 +入轨）</div>
                ${shots.map((s, idx) => `
                  <div style="padding:6px;border-radius:8px;border:1px solid rgba(109,148,255,0.25);background:rgba(109,148,255,0.08);display:grid;grid-template-columns:52px minmax(0,1fr);gap:8px;align-items:center;">
                    <img src="${s.img}" alt="" style="width:52px;height:38px;border-radius:5px;object-fit:cover;">
                    <div style="min-width:0;">
                      <div style="font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:3px;">${s.title}</div>
                      <button class="btn btn-primary btn-sm" style="height:20px;padding:0 7px;font-size:10.5px;" data-shot-add-nle="${idx}">+ 追加至 V1 轨</button>
                    </div>
                  </div>`).join('')}
                <div style="font-size:11px;color:#94a3b8;margin-top:4px;">📦 资料空间图片/视频</div>
                ${spaceImgs.map((it) => `
                  <div style="padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.03);display:grid;grid-template-columns:52px minmax(0,1fr);gap:8px;align-items:center;">
                    <img src="${it.img}" alt="" style="width:52px;height:38px;border-radius:5px;object-fit:cover;">
                    <div style="min-width:0;">
                      <div style="font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:3px;">${it.title}</div>
                      <button class="btn btn-soft btn-sm" style="height:20px;padding:0 7px;font-size:10.5px;" data-vdrop-track="${it.id}">+ 入轨</button>
                    </div>
                  </div>`).join('')}
              </div>` : `
              <div style="padding:10px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;font-size:12px;">
                <div><div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>画面缩放</span><span class="mono">${state.videoZoom}%</span></div>
                  <input type="range" id="vidZoomRange" min="80" max="140" value="${state.videoZoom}" style="width:100%;accent-color:var(--accent);"></div>
                <div><div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>BGM 增益</span><span class="mono">${state.videoAudioDb} dB</span></div>
                  <input type="range" id="vidDbRange" min="-24" max="6" value="${state.videoAudioDb}" style="width:100%;accent-color:var(--accent);"></div>
                <div style="padding:9px;border-radius:8px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);">
                  <b style="display:block;margin-bottom:4px;color:#6d94ff;">Frame.io 帧批注</b>
                  <span style="color:#b8c1d6;line-height:1.5;">00:08:00 压胶微距推镜与 BGM 鼓点卡齐，Whisper 字幕已避让安全区。</span>
                </div>
              </div>`}
          </aside>
        </div>

        <!-- Bottom Multi-Track Timeline -->
        <div class="nle-v4-bottom">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 12px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:11.5px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="mono" style="color:#94a3b8;">FFmpeg 9.0 + Remotion 多轨时间轴 · ${clips.length} 片段</span>
              <button class="btn btn-soft btn-sm" id="vidExtendClipBtn" style="height:24px;font-size:11px;">+ AI 延展当前镜头 (+5s)</button>
            </div>
            <input type="range" id="videoScrubRange" min="0" max="100" value="${state.studioVideoPos}" style="width:200px;accent-color:var(--accent);">
          </div>
          <div style="padding:8px 12px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:grid;grid-template-columns:76px 1fr;gap:8px;align-items:center;">
              <span class="mono" style="font-size:10.5px;color:#fde047;">T1 字幕</span>
              <div style="display:flex;gap:6px;height:22px;">
                ${clips.map((c) => `<div style="flex:${c.w};border-radius:5px;background:rgba(253,224,71,0.16);border:1px solid rgba(253,224,71,0.35);padding:2px 8px;font-size:10.5px;color:#fef08a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.line}</div>`).join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:76px 1fr;gap:8px;align-items:center;">
              <span class="mono" style="font-size:10.5px;color:#6d94ff;">V1 视频</span>
              <div style="display:flex;gap:6px;height:42px;">
                ${clips.map((c) => `
                  <button data-vclip="${c.id}" data-studio-node-id="vid:${sp.id}:clip-${c.id}" style="flex:${c.w};position:relative;border-radius:7px;overflow:hidden;border:1.5px solid ${state.studioVideoClip === c.id ? '#6d94ff' : 'rgba(255,255,255,0.15)'};background:#151922;text-align:left;padding:0;${cutIds.has(c.id) ? 'opacity:0.35;' : ''}">
                    <img src="${c.img}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.45;">
                    <div style="position:relative;z-index:2;padding:5px 8px;display:flex;justify-content:space-between;align-items:center;color:#fff;font-size:11px;font-weight:600;">
                      <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.name}</span>
                      <span class="mono" style="font-size:10px;opacity:0.85;">${c.dur}</span>
                    </div>
                  </button>`).join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:76px 1fr;gap:8px;align-items:center;">
              <span class="mono" style="font-size:10.5px;color:#4ade80;">A1 BGM</span>
              <div style="height:26px;border-radius:6px;background:rgba(74,222,128,0.12);border:1px solid rgba(74,222,128,0.28);position:relative;display:flex;align-items:center;padding:0 10px;overflow:hidden;">
                <span style="font-size:10.5px;color:#86efac;">♫ Cyber_Valkyrie_Theme_128BPM.wav ${state.videoBeatSnap ? '· 节拍吸附已对齐 12 处鼓点' : ''}</span>
                ${state.videoBeatSnap ? [12, 24, 36, 48, 60, 72, 84, 92].map((pct) => `<span style="position:absolute;top:0;bottom:0;left:${pct}%;width:1.5px;background:rgba(74,222,128,0.65);"></span>`).join('') : ''}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  return `<div class="studio-v5-shell">
    <div class="studio-v5-bar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <b style="font-size:14px;">🎬 视频生成与剪辑</b>
        <div class="seg">
          <button class="${sub === 'gen' ? 'active' : ''}" data-vsubmode="gen">✨ AI 视频生成</button>
          <button class="${sub === 'nle' ? 'active' : ''}" data-vsubmode="nle">✂️ 多轨剪辑 (${clips.length})</button>
        </div>
        <span class="node-id-chip">${state.liveSelection.nodeId}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <button class="btn btn-soft btn-sm" onclick="CS.openStudioCopilot('video')">✦ AI 副驾驶</button>
        <button class="btn btn-secondary btn-sm" id="vidDownloadBtn">⬇️ 下载 MP4</button>
        <button class="btn btn-primary btn-sm" id="vidSaveSpaceBtn">☁ 存入资料空间</button>
      </div>
    </div>
    <div class="studio-v5-main">${mainBody}</div>
  </div>`;
};

window.CS.views.bindVideoStudio = function bindVideoStudio(stage) {
  const { $, DATA, state, render, showToast, saveArtifactToSpace, downloadArtifactLocal, selectCanvasNode, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();

  stage.querySelectorAll('[data-vsubmode]').forEach((b) => b.addEventListener('click', () => { state.videoSubMode = b.dataset.vsubmode; render(); }));

  // Mount live animated video preview when in AI Video Generation sub-mode
  if (state.videoSubMode === 'gen') {
    const curShot = state.videoShots[state.videoActiveShotIdx] || state.videoShots[0];
    mountVideoPreviewCanvas($('vidGenPreviewCanvas'), curShot, {
      getPlaying: () => state.videoGenPlaying,
      getCamera: () => state.videoCamera,
      getAudio: () => state.videoNativeAudio,
    });

    stage.querySelectorAll('[data-vgmode]').forEach((b) => b.addEventListener('click', () => { state.videoGenMode = b.dataset.vgmode; render(); }));
    stage.querySelectorAll('[data-vcam]').forEach((b) => b.addEventListener('click', () => { state.videoCamera = b.dataset.vcam; render(); }));
    stage.querySelectorAll('[data-pick-vslot]').forEach((el) => el.addEventListener('click', () => window.CS.views.openVideoSlotPicker(el.dataset.pickVslot)));

    const swap = $('swapFlfBtn');
    if (swap) swap.addEventListener('click', () => {
      const tmp = state.videoFirstFrame;
      state.videoFirstFrame = state.videoLastFrame;
      state.videoLastFrame = tmp;
      showToast('已互换首帧与尾帧');
      render();
    });

    const playG = $('vidGenPlayBtn');
    if (playG) playG.addEventListener('click', () => { state.videoGenPlaying = !state.videoGenPlaying; render(); });

    const durS = $('vidDurSel'), aspS = $('vidAspSel'), resS = $('vidResSel'), audC = $('vidNativeAudioChk');
    if (durS) durS.addEventListener('change', (e) => { state.videoDuration = e.target.value; render(); });
    if (aspS) aspS.addEventListener('change', (e) => { state.videoAspect = e.target.value; render(); });
    if (resS) resS.addEventListener('change', (e) => { state.videoRes = e.target.value; render(); });
    if (audC) audC.addEventListener('change', (e) => { state.videoNativeAudio = e.target.checked; render(); });

    const genShotBtn = $('vidGenerateShotBtn');
    if (genShotBtn) genShotBtn.addEventListener('click', () => {
      const camObj = CAM_PRESETS.find((c) => c[0] === state.videoCamera) || CAM_PRESETS[0];
      const modeName = { flf: '首尾帧过渡', ingredients: '主体参考锁', t2v: '文生视频', extend: '镜头延展' }[state.videoGenMode] || 'AI 生成';
      const srcImg = state.videoGenMode === 'ingredients' ? state.videoIngredients.scene.img : state.videoFirstFrame.img;
      const newShot = {
        id: 'shot_' + Date.now(),
        title: `Shot 0${state.videoShots.length + 1} · ${modeName} (${state.videoDuration})`,
        mode: modeName,
        model: state.videoModel.split(' ')[0] + ' ' + (state.videoModel.split(' ')[1] || ''),
        dur: state.videoDuration,
        aspect: state.videoAspect,
        camera: `${camObj[1]} ${camObj[2]}`,
        audio: state.videoNativeAudio ? '原生环境音已合成' : '静音轨道',
        img: srcImg,
        prompt: state.videoFlowPrompt,
        inTimeline: false,
      };
      state.videoShots.unshift(newShot);
      state.videoActiveShotIdx = 0;
      state.videoGenPlaying = true;
      selectCanvasNode({ studio: 'video', nodeId: `vid:${sp.id}:${newShot.id}`, label: newShot.title, type: 'generated_shot', params: { model: state.videoModel, dur: state.videoDuration, camera: state.videoCamera, nativeAudio: state.videoNativeAudio } });
      showToast(`已调用 ${state.videoModel} 生成新分镜「${newShot.title}」并开始动态预览`);
      render();
    });

    const extShotBtn = $('vidExtendShotBtn');
    if (extShotBtn) extShotBtn.addEventListener('click', () => {
      const base = state.videoShots[state.videoActiveShotIdx] || state.videoShots[0];
      const ext = {
        id: 'shot_ext_' + Date.now(),
        title: `延展 (+5s) · 接续 ${base.title.slice(0, 10)}`,
        mode: '镜头延展',
        model: 'Veo 3.1 Extend',
        dur: '5s',
        aspect: base.aspect,
        camera: base.camera,
        audio: base.audio,
        img: base.img,
        prompt: `抽末帧无缝向后延展：${base.prompt}`,
        inTimeline: false,
      };
      state.videoShots.unshift(ext);
      state.videoActiveShotIdx = 0;
      showToast('已抽取末帧完成 +5s 镜头无缝延展并加入分镜池');
      render();
    });

    const sendNleBtn = $('vidSendShotToNleBtn');
    if (sendNleBtn) sendNleBtn.addEventListener('click', () => {
      const s = state.videoShots[state.videoActiveShotIdx] || state.videoShots[0];
      s.inTimeline = true;
      const nid = state.videoClips.length;
      state.videoClips.push({ id: nid, name: s.title, dur: `00:0${parseInt(s.dur, 10) || 5}`, tc: '00:30', img: s.img, ok: true, w: 26, line: s.prompt.slice(0, 28), filler: s.prompt.slice(0, 28) });
      state.studioVideoClip = nid;
      state.videoSubMode = 'nle';
      showToast(`已将「${s.title}」推入 V1 多轨时间轴并切换至剪辑台`);
      render();
    });

    stage.querySelectorAll('[data-pick-shot]').forEach((card) => card.addEventListener('click', () => {
      state.videoActiveShotIdx = Number(card.dataset.pickShot);
      const s = state.videoShots[state.videoActiveShotIdx];
      if (s) selectCanvasNode({ studio: 'video', nodeId: `vid:${sp.id}:${s.id}`, label: s.title, type: 'generated_shot', params: { model: s.model, dur: s.dur, camera: s.camera } });
      render();
    }));

    stage.querySelectorAll('[data-shot-save]').forEach((b) => b.addEventListener('click', () => {
      const s = state.videoShots[Number(b.dataset.shotSave)];
      if (s) saveArtifactToSpace({
        title: s.title, category: 'video', catLabel: '视频', modality: 'video', driveSubfolder: 'Videos',
        size: `${s.aspect} · ${s.dur} · ${state.videoRes}`, fileSize: '18.4 MB', img: s.img,
        formats: [{ key: 'mp4', label: '生成分镜原片 (.mp4)', ext: 'mp4' }],
        lineage: { studio: 'AI 视频生成 (Flow)', model: s.model, prompt: s.prompt, inputs: [{ id: state.videoFirstFrame.id, role: '首帧参考', img: state.videoFirstFrame.img }] },
      });
    }));
  }

  // Shared Shot -> NLE Track add handler (works in both Gen & NLE sub-modes)
  stage.querySelectorAll('[data-shot-add-nle]').forEach((b) => b.addEventListener('click', () => {
    const s = state.videoShots[Number(b.dataset.shotAddNle)];
    if (!s) return;
    s.inTimeline = true;
    const nid = state.videoClips.length;
    state.videoClips.push({ id: nid, name: s.title, dur: `00:0${parseInt(s.dur, 10) || 5}`, tc: '00:30', img: s.img, ok: true, w: 24, line: s.prompt.slice(0, 28), filler: s.prompt.slice(0, 28) });
    state.studioVideoClip = nid;
    showToast(`已将生成分镜「${s.title}」追加至 V1 时间轴`);
    render();
  }));

  // NLE sub-mode bindings
  stage.querySelectorAll('[data-vltab]').forEach((b) => b.addEventListener('click', () => { state.videoLeftTab = b.dataset.vltab; render(); }));
  stage.querySelectorAll('[data-vrtab]').forEach((b) => b.addEventListener('click', () => { state.videoRightTab = b.dataset.vrtab; render(); }));
  stage.querySelectorAll('[data-vaspect]').forEach((b) => b.addEventListener('click', () => { state.videoAspect = b.dataset.vaspect; render(); }));
  stage.querySelectorAll('[data-vsub]').forEach((b) => b.addEventListener('click', () => { state.videoSubStyle = b.dataset.vsub; render(); }));
  stage.querySelectorAll('[data-vclip]').forEach((b) => b.addEventListener('click', () => {
    state.studioVideoClip = Number(b.dataset.vclip);
    const c = state.videoClips[state.studioVideoClip];
    if (c) selectCanvasNode({ studio: 'video', nodeId: `vid:${sp.id}:clip-${c.id}`, label: c.name, type: 'timeline_clip', params: { dur: c.dur, aspect: state.videoAspect, beatSnap: state.videoBeatSnap } });
    render();
  }));
  stage.querySelectorAll('[data-tcut]').forEach((el) => el.addEventListener('click', () => {
    const id = Number(el.dataset.tcut);
    if (state.videoCutIds.has(id)) state.videoCutIds.delete(id); else state.videoCutIds.add(id);
    render();
  }));
  stage.querySelectorAll('[data-vdrop-track]').forEach((b) => b.addEventListener('click', () => {
    const it = DATA.spaceItems.find((x) => x.id === b.dataset.vdropTrack);
    if (it) {
      const nid = state.videoClips.length;
      state.videoClips.push({ id: nid, name: `素材 · ${it.title.slice(0, 10)}`, dur: '00:05', tc: '00:30', img: it.img, ok: true, w: 22, line: it.title, filler: it.title });
      state.studioVideoClip = nid;
      showToast(`已将「${it.title}」加入 V1 视频轨`);
      render();
    }
  }));

  const extClipBtn = $('vidExtendClipBtn');
  if (extClipBtn) extClipBtn.addEventListener('click', () => {
    const cur = state.videoClips[state.studioVideoClip] || state.videoClips[0];
    const nid = state.videoClips.length;
    state.videoClips.push({ id: nid, name: `AI 延展 (+5s) · ${cur.name.slice(0, 6)}`, dur: '00:05', tc: '00:35', img: cur.img, ok: true, w: 24, line: '抽末帧无缝向后延展 5 秒动态。', filler: '抽末帧无缝向后延展 5 秒动态。' });
    state.studioVideoClip = nid;
    showToast('已抽末帧延展 +5s 并追加至 V1 轨道');
    render();
  });

  const playBtn = $('videoPlayBtn');
  if (playBtn) playBtn.addEventListener('click', () => {
    state.studioVideoPlaying = !state.studioVideoPlaying;
    if (window.CS._vidTimer) { clearInterval(window.CS._vidTimer); window.CS._vidTimer = null; }
    if (state.studioVideoPlaying) {
      window.CS._vidTimer = setInterval(() => {
        state.studioVideoPos = (state.studioVideoPos + 2) % 100;
        state.studioVideoClip = state.studioVideoPos < 30 ? 0 : state.studioVideoPos < 66 ? 1 : Math.min(2, state.videoClips.length - 1);
        if (state.route === 'studio-video' && state.videoSubMode === 'nle') render();
      }, 450);
    }
    render();
  });

  const beatBtn = $('vidBeatSnapBtn');
  if (beatBtn) beatBtn.addEventListener('click', () => { state.videoBeatSnap = !state.videoBeatSnap; showToast(state.videoBeatSnap ? '已开启 BGM 节拍自动吸附' : '已关闭节拍吸附'); render(); });
  const safeBtn = $('videoSafeBtn');
  if (safeBtn) safeBtn.addEventListener('click', () => { state.videoSafeZone = !state.videoSafeZone; render(); });
  const fillerBtn = $('removeFillerBtn');
  if (fillerBtn) fillerBtn.addEventListener('click', () => { state.videoFillerRemoved = !state.videoFillerRemoved; render(); });
  const scrub = $('videoScrubRange');
  if (scrub) scrub.addEventListener('input', (e) => { state.studioVideoPos = Number(e.target.value); render(); });
  const zr = $('vidZoomRange');
  if (zr) zr.addEventListener('input', (e) => { state.videoZoom = Number(e.target.value); render(); });
  const dbr = $('vidDbRange');
  if (dbr) dbr.addEventListener('input', (e) => { state.videoAudioDb = Number(e.target.value); render(); });
  const ms = $('vidModelSel');
  if (ms) ms.addEventListener('change', (e) => { state.videoModel = e.target.value; });
  const fp = $('vidFlowPrompt');
  if (fp) fp.addEventListener('input', (e) => { state.videoFlowPrompt = e.target.value; });

  const saveBtn = $('vidSaveSpaceBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const isGen = state.videoSubMode === 'gen';
    const cur = isGen ? (state.videoShots[state.videoActiveShotIdx] || state.videoShots[0]) : state.videoClips[0];
    saveArtifactToSpace({
      title: isGen ? `${cur.title} (${state.videoRes})` : `${sp.name} · 剪辑成片 (${state.videoAspect} · ${state.videoClips.length}镜)`,
      category: 'video', catLabel: '视频', modality: 'video', driveSubfolder: 'Videos',
      size: isGen ? `${cur.aspect} · ${cur.dur} · ${state.videoRes}` : `${state.videoAspect} · 30fps`,
      fileSize: isGen ? '19.6 MB' : '44.2 MB', img: cur.img,
      formats: [
        { key: 'mp4', label: '视频成片 (.mp4)', ext: 'mp4' },
        { key: 'json', label: '多轨时间轴工程 (.json)', ext: 'json' },
        { key: 'srt', label: 'Whisper 字幕 (.srt)', ext: 'srt' },
      ],
      lineage: { studio: isGen ? 'AI 视频生成 (Flow)' : '多轨剪辑 NLE', model: isGen ? state.videoModel : 'FFmpeg 9.0 + Whisper', prompt: state.videoFlowPrompt, inputs: [{ id: state.videoFirstFrame.id, role: '首帧参考', img: state.videoFirstFrame.img }] },
    });
  });

  const dlBtn = $('vidDownloadBtn');
  if (dlBtn) dlBtn.addEventListener('click', () => {
    const cur = state.videoShots[state.videoActiveShotIdx] || state.videoShots[0];
    downloadArtifactLocal({
      id: 'vid_dl_' + Date.now(), title: state.videoSubMode === 'gen' ? cur.title : `${sp.name}_成片与工程`, ver: state.videoRes, spaceId: sp.id, spaceName: sp.name, driveSubfolder: 'Videos',
      sha: 'video_render_' + Date.now(), formats: [{ key: 'mp4', label: '高清成片 (.mp4)', ext: 'mp4' }],
      lineage: { subMode: state.videoSubMode, model: state.videoModel, shots: state.videoShots.length },
    }, 'mp4');
  });
};
