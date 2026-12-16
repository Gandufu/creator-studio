window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

/* =========================================================================
   Interactive 3D Canvas Mesh Renderer (shared by Inspector & Game 3D Studio)
   ========================================================================= */
window.CS.mountInteractive3DCanvas = function mountInteractive3DCanvas(canvasEl, opts) {
  if (!canvasEl) return;
  const ctx = canvasEl.getContext('2d');
  let rotY = opts.rotY ?? 0.55;
  let rotX = opts.rotX ?? 0.22;
  let dragging = false;
  let lx = 0, ly = 0;
  let animId = null;

  // Stylized cyber-valkyrie character low/mid-poly procedural wireframe + rig skeleton
  const rings = [
    { y: -1.45, r: 0.26, seg: 10 }, // Head crown
    { y: -1.15, r: 0.28, seg: 10 }, // Chin
    { y: -0.95, r: 0.16, seg: 8 },  // Neck
    { y: -0.78, r: 0.56, seg: 12 }, // Shoulders armor
    { y: -0.35, r: 0.42, seg: 12 }, // Chest plate
    { y: 0.05, r: 0.30, seg: 10 },  // Waist
    { y: 0.38, r: 0.44, seg: 12 },  // Pelvis / tasset
    { y: 0.92, r: 0.34, seg: 10 },  // Knees
    { y: 1.48, r: 0.28, seg: 10 },  // Boots
  ];
  const bones = [
    [[0, -1.35, 0], [0, -0.95, 0]],
    [[0, -0.95, 0], [0, 0.2, 0]],
    [[0, -0.78, 0], [-0.58, -0.72, 0]],
    [[-0.58, -0.72, 0], [-1.05, -0.25, 0.12]],
    [[0, -0.78, 0], [0.58, -0.72, 0]],
    [[0.58, -0.72, 0], [1.05, -0.25, 0.12]],
    [[0, 0.2, 0], [-0.26, 0.85, 0]],
    [[-0.26, 0.85, 0], [-0.28, 1.48, 0.05]],
    [[0, 0.2, 0], [0.26, 0.85, 0]],
    [[0.26, 0.85, 0], [0.28, 1.48, 0.05]],
  ];

  function project(x, y, z, w, h) {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    const fov = Math.min(w, h) * 0.92;
    const d = 4.2 + z2;
    return { x: w / 2 + (x1 * fov) / d, y: h / 2 + (y2 * fov) / d, z: z2 };
  }

  let tick = 0;
  function draw() {
    const w = canvasEl.width;
    const h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle floor perspective grid
    ctx.strokeStyle = 'rgba(109, 148, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let g = -2; g <= 2; g += 0.5) {
      const a = project(g, 1.52, -2, w, h);
      const b = project(g, 1.52, 2, w, h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const c = project(-2, 1.52, g, w, h);
      const d = project(2, 1.52, g, w, h);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }

    const mode = opts.getMode ? opts.getMode() : 'pbr';
    const quads = opts.getQuads ? opts.getQuads() : 18;
    const densityBoost = quads > 28 ? 2 : 1;

    // Build ring vertices
    const ringPts = rings.map((rg) => {
      const n = rg.seg * densityBoost;
      const arr = [];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        arr.push(project(Math.cos(ang) * rg.r, rg.y, Math.sin(ang) * rg.r * 0.72, w, h));
      }
      return arr;
    });

    // Draw quads between rings
    for (let r = 0; r < ringPts.length - 1; r++) {
      const top = ringPts[r];
      const bot = ringPts[r + 1];
      const len = Math.min(top.length, bot.length);
      for (let i = 0; i < len; i++) {
        const p1 = top[i], p2 = top[(i + 1) % top.length];
        const p3 = bot[(i + 1) % bot.length], p4 = bot[i];
        const avgZ = (p1.z + p2.z + p3.z + p4.z) / 4;
        const shade = Math.max(0.2, Math.min(1, 0.65 - avgZ * 0.35));

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
        ctx.closePath();

        if (mode === 'pbr' || mode === 'vfx') {
          const isArmor = r === 3 || r === 4 || r === 6;
          ctx.fillStyle = isArmor
            ? `rgba(${Math.round(52 * shade + 24)}, ${Math.round(92 * shade + 48)}, ${Math.round(188 * shade + 56)}, 0.82)`
            : `rgba(${Math.round(140 * shade + 40)}, ${Math.round(158 * shade + 40)}, ${Math.round(190 * shade + 40)}, 0.78)`;
          ctx.fill();
          ctx.strokeStyle = 'rgba(133, 166, 255, 0.22)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        } else if (mode === 'clay') {
          const v = Math.round(155 * shade + 45);
          ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.88)`;
          ctx.fill();
          ctx.strokeStyle = 'rgba(30,36,48,0.22)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        } else if (mode === 'wire') {
          ctx.strokeStyle = `rgba(109, 148, 255, ${0.42 + shade * 0.5})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (mode === 'rig') {
          ctx.fillStyle = 'rgba(109, 148, 255, 0.12)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(109, 148, 255, 0.25)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    // Draw T-Pose Cyber Arms
    const armL = [project(-0.56, -0.74, 0, w, h), project(-1.12, -0.32, 0.14, w, h)];
    const armR = [project(0.56, -0.74, 0, w, h), project(1.12, -0.32, 0.14, w, h)];
    ctx.strokeStyle = mode === 'wire' ? '#6d94ff' : mode === 'clay' ? '#cbd5e1' : '#38bdf8';
    ctx.lineWidth = mode === 'wire' ? 2 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(armL[0].x, armL[0].y); ctx.lineTo(armL[1].x, armL[1].y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(armR[0].x, armR[0].y); ctx.lineTo(armR[1].x, armR[1].y); ctx.stroke();

    // Draw Humanoid Skeleton Overlay when Rig mode
    if (mode === 'rig' || opts.showRigAlways) {
      bones.forEach(([a, b]) => {
        const pa = project(a[0], a[1], a[2], w, h);
        const pb = project(b[0], b[1], b[2], w, h);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(pa.x, pa.y, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(pb.x, pb.y, 3.6, 0, Math.PI * 2); ctx.fill();
      });
    }

    // Draw VFX Arc Slash Overlay when VFX mode
    if (mode === 'vfx') {
      const a0 = tick * 0.06;
      ctx.save();
      ctx.translate(w / 2, h / 2 - 12);
      ctx.strokeStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.34, a0, a0 + 2.1);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.28, -a0 * 1.2, -a0 * 1.2 + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    tick++;
    if (!dragging) rotY += 0.006;
    if (document.body.contains(canvasEl)) animId = requestAnimationFrame(draw);
  }

  canvasEl.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvasEl.setPointerCapture(e.pointerId); });
  canvasEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lx) * 0.012;
    rotX = Math.max(-0.9, Math.min(0.9, rotX + (e.clientY - ly) * 0.01));
    lx = e.clientX; ly = e.clientY;
  });
  canvasEl.addEventListener('pointerup', () => { dragging = false; });
  draw();
  return () => cancelAnimationFrame(animId);
};

/* =========================================================================
   Interactive Alpha VFX Sprite Sheet Animator (shared by Inspector & VFX Studio)
   ========================================================================= */
window.CS.mountVfxCanvas = function mountVfxCanvas(canvasEl, opts) {
  if (!canvasEl) return;
  const ctx = canvasEl.getContext('2d');
  let frame = 0;
  let last = 0;
  let animId = null;

  function drawFrame(cx, cy, radius, fIdx, total, preset) {
    const t = fIdx / total;
    const colorA = preset === 'blast' ? '#fb923c' : preset === 'aura' ? '#a78bfa' : '#22d3ee';
    const colorB = preset === 'blast' ? '#f43f5e' : preset === 'aura' ? '#6d94ff' : '#38bdf8';
    ctx.save();
    ctx.translate(cx, cy);
    if (preset === 'slash') {
      const start = -Math.PI * 0.8 + t * Math.PI * 1.6;
      const sweep = Math.sin(t * Math.PI) * 2.1 + 0.35;
      ctx.strokeStyle = colorA;
      ctx.shadowColor = colorA;
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(2, radius * 0.18 * (1 - t * 0.55));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.62 + t * 0.22), start, start + sweep);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, radius * 0.06);
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.64 + t * 0.22), start + 0.2, start + sweep * 0.85);
      ctx.stroke();
    } else if (preset === 'blast') {
      const r = radius * (0.2 + t * 0.72);
      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, `rgba(255,255,255,${1 - t * 0.7})`);
      grad.addColorStop(0.45, colorA);
      grad.addColorStop(1, 'rgba(244,63,94,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    } else {
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i % 2 ? colorA : colorB;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * (0.45 + i * 0.15), radius * (0.22 + i * 0.08), t * Math.PI * 2 + i, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function loop(ts) {
    const w = canvasEl.width, h = canvasEl.height;
    const preset = opts.getPreset ? opts.getPreset() : 'slash';
    const view = opts.getView ? opts.getView() : 'anim';
    const gridN = (opts.getGrid ? opts.getGrid() : '4x4') === '8x8' ? 8 : 4;
    const total = gridN * gridN;
    const playing = opts.getPlaying ? opts.getPlaying() : true;

    if (playing && ts - last > 85) {
      frame = (frame + 1) % total;
      last = ts;
    }
    ctx.clearRect(0, 0, w, h);

    if (view === 'sheet') {
      const cw = w / gridN, ch = h / gridN;
      for (let r = 0; r < gridN; r++) {
        for (let c = 0; c < gridN; c++) {
          const idx = r * gridN + c;
          ctx.strokeStyle = idx === frame ? '#6d94ff' : 'rgba(255,255,255,0.14)';
          ctx.lineWidth = idx === frame ? 2 : 1;
          ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
          drawFrame(c * cw + cw / 2, r * ch + ch / 2, Math.min(cw, ch) * 0.42, idx, total, preset);
        }
      }
    } else {
      drawFrame(w / 2, h / 2, Math.min(w, h) * 0.4, frame, total, preset);
    }

    if (document.body.contains(canvasEl)) animId = requestAnimationFrame(loop);
  }
  animId = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(animId);
};

/* =========================================================================
   Multi-Modal Online Inspector Modal (Image / Video / 6-Format Doc / 3D / VFX)
   ========================================================================= */
window.CS.openMultimodalInspector = function openMultimodalInspector(itemId) {
  const { $, DATA, state, downloadArtifactLocal, pushArtifactToStudio, showToast, render } = window.CS;
  const item = DATA.spaceItems.find((x) => x.id === itemId);
  if (!item) return;
  state.inspectorItemId = itemId;

  let alphaMode = false;
  let comparePos = 52;
  let mode3d = 'pbr';
  let vfxView = 'anim';
  let docSub = 'wechat';
  let vidPos = 35;
  let refAngle = '斜侧面';
  let refChannel = '素体白模';

  function drawInspector() {
    $('inspectorTitle').textContent = item.title;
    $('inspectorSubBadge').innerHTML = `
      <span class="badge accent">${item.catLabel}</span>
      <span class="badge">${item.ver} · ${item.versionCount} 版堆叠</span>
      <span class="badge ok">● Drive 已校验</span>`;

    let leftStage = '';
    if (item.modality === 'model3d') {
      leftStage = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div class="viewport-mode-bar">
            ${[['wire', '线框 Wire'], ['clay', '白模 Clay'], ['pbr', 'PBR 材质'], ['rig', '骨骼 Rig'], ['vfx', 'VFX 叠加']].map(([k, lbl]) => `<button class="${mode3d === k ? 'active' : ''}" data-ins-3d="${k}">${lbl}</button>`).join('')}
          </div>
          <span class="mono" style="font-size:11.5px;color:var(--text-muted);">鼠标拖拽 360° 旋转 · ${item.size}</span>
        </div>
        <div style="flex:1;min-height:360px;border-radius:12px;border:1px solid var(--border-default);background:radial-gradient(circle at 50% 42%, #1d2538 0%, #0b0e14 75%);display:grid;place-items:center;overflow:hidden;">
          <canvas id="inspector3dCanvas" width="600" height="390" style="width:100%;height:100%;cursor:grab;"></canvas>
        </div>`;
    } else if (item.modality === 'vfx') {
      leftStage = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="seg">
            <button class="${vfxView === 'anim' ? 'active' : ''}" data-ins-vfx="anim">透明动态循环播放</button>
            <button class="${vfxView === 'sheet' ? 'active' : ''}" data-ins-vfx="sheet">4×4 序列大图网格</button>
          </div>
          <span class="mono" style="font-size:11.5px;color:var(--status-ok);">Premultiplied Alpha · 16 Frames</span>
        </div>
        <div class="checker-bg" style="flex:1;min-height:360px;border-radius:12px;border:1px solid var(--border-default);display:grid;place-items:center;overflow:hidden;">
          <canvas id="inspectorVfxCanvas" width="560" height="370" style="width:100%;height:100%;"></canvas>
        </div>`;
    } else if (item.modality === 'doc') {
      leftStage = `
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${[['docx', 'Word (.docx)'], ['pptx', 'PPT (.pptx)'], ['xlsx', 'Excel 公式'], ['wechat', '公众号手机壳'], ['xhs', '小红书 3:4 卡片']].map(([k, lbl]) => `<button class="doc-format-tab ${docSub === k ? 'active' : ''}" data-ins-doc="${k}">${lbl}</button>`).join('')}
        </div>
        <div style="flex:1;min-height:360px;border-radius:12px;border:1px solid var(--border-default);background:var(--bg-app);padding:18px;overflow:auto;">
          ${docSub === 'wechat' ? `
            <div class="wechat-phone" style="margin:0 auto;">
              <div style="padding:10px 14px;background:#f6f7fa;border-bottom:1px solid #e3e6ec;font-size:12px;font-weight:700;text-align:center;">微信公众号内联预览 · 375px</div>
              <div style="padding:16px;">
                <h3 style="font-size:16px;font-weight:750;margin-bottom:8px;">${DATA.docAst.title}</h3>
                <img src="${item.img}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:10px;">
                <p style="font-size:13px;line-height:1.7;color:#434b5c;">${DATA.docAst.blocks[0].text}</p>
              </div>
            </div>` : docSub === 'xhs' ? `
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
              ${['封面卡 · 主视觉', '数据卡 · 核心 KPI', '实机卡 · 3D & VFX'].map((t, idx) => `
                <div class="xhs-card" style="background:linear-gradient(160deg,#162038,#0f1218);color:#fff;padding:12px;justify-content:space-between;">
                  <span class="badge accent" style="width:fit-content;">0${idx + 1} / 03</span>
                  <img src="${idx === 0 ? 'assets/rain.png' : idx === 1 ? 'assets/fabric.png' : 'assets/pose.png'}" alt="" style="width:100%;height:96px;object-fit:cover;border-radius:8px;">
                  <div><b style="font-size:13px;display:block;margin-bottom:4px;">${t}</b><span style="font-size:11px;color:#94a3b8;">1242 × 1660 · 3:4 黄金留白</span></div>
                </div>`).join('')}
            </div>` : docSub === 'xlsx' ? `
            <table class="excel-table">
              <thead><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E (公式)</th></tr></thead>
              <tbody>
                <tr><th>1</th>${DATA.docAst.blocks[3].columns.map((c) => `<td><b>${c}</b></td>`).join('')}</tr>
                ${DATA.docAst.blocks[3].rows.map((r, i) => `<tr><th>${i + 2}</th><td>${r[0]}</td><td>${r[1]}</td><td class="num">¥${r[2]}</td><td class="num">${r[3]}</td><td class="mono" style="color:var(--accent);">${r[4]} → ¥${(r[2] / r[3]).toFixed(2)}</td></tr>`).join('')}
              </tbody>
            </table>` : `
            <div class="a4-sheet" style="padding:24px 28px;">
              <span style="font-size:11px;color:#2857eb;font-weight:700;">${docSub.toUpperCase()} 实时渲染预览</span>
              <h2 style="font-size:20px;margin:6px 0 10px;">${DATA.docAst.title}</h2>
              <p style="font-size:13px;color:#434b5c;margin-bottom:14px;">${DATA.docAst.blocks[0].text}</p>
              <img src="${item.img}" alt="" style="width:100%;height:170px;object-fit:cover;border-radius:8px;">
            </div>`}
        </div>`;
    } else if (item.modality === 'video') {
      leftStage = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="badge accent">HTTP 206 Range 流式预览 · 逐帧拖动</span>
          <span class="mono" style="font-size:12px;">00:${String(Math.round(vidPos * 0.3)).padStart(2, '0')}:12 / 00:30:00</span>
        </div>
        <div style="flex:1;min-height:320px;border-radius:12px;overflow:hidden;position:relative;border:1px solid var(--border-default);background:#090b10;">
          <img src="${item.img}" alt="" style="width:100%;height:100%;object-fit:cover;opacity:0.9;">
          <div style="position:absolute;bottom:14px;left:14px;right:14px;padding:10px 12px;border-radius:10px;background:rgba(15,18,24,0.86);backdrop-filter:blur(8px);display:flex;align-items:center;gap:10px;">
            <button class="btn btn-secondary btn-sm" style="height:26px;" id="insVidBack">-1 帧</button>
            <input type="range" id="insVidRange" min="0" max="100" value="${vidPos}" style="flex:1;accent-color:var(--accent);">
            <button class="btn btn-secondary btn-sm" style="height:26px;" id="insVidFwd">+1 帧</button>
          </div>
        </div>`;
    } else {
      const isRefPose = item.category === 'mannequin' || item.category === 'portrait' || item.category === 'costume';
      const chFilter = isRefPose && refChannel === '深度图'
        ? 'filter:grayscale(1) invert(1) contrast(1.45);'
        : isRefPose && refChannel === '素体白模'
          ? 'filter:grayscale(1) contrast(1.08);'
          : '';
      leftStage = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-secondary btn-sm ${alphaMode ? 'active' : ''}" id="insAlphaToggle" style="height:28px;">${alphaMode ? '✓ 透明通道' : '透明检视'}</button>
            ${isRefPose ? `<div class="seg">${['正面', '侧面', '背面', '斜侧面', '俯视', '仰视'].map((a) => `<button class="${refAngle === a ? 'active' : ''}" data-ins-ang="${a}">${a}</button>`).join('')}</div>` : ''}
            ${item.category === 'mannequin' ? `<div class="seg">${['参考图', '素体白模', '深度图'].map((ch) => `<button class="${refChannel === ch ? 'active' : ''}" data-ins-ch="${ch}">${ch}</button>`).join('')}</div>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-muted);">
            <span>对比</span>
            <input type="range" id="insCompRange" min="5" max="95" value="${comparePos}" style="width:100px;accent-color:var(--accent);">
          </div>
        </div>
        <div class="${alphaMode ? 'checker-bg' : ''}" style="flex:1;min-height:360px;border-radius:12px;border:1px solid var(--border-default);display:grid;place-items:center;padding:14px;overflow:hidden;">
          <div class="curtain-frame" style="width:100%;max-height:360px;">
            <img src="${item.img}" alt="${item.title}" style="${chFilter}">
            <img src="assets/pose.png" alt="白模对照" style="clip-path:inset(0 ${100 - comparePos}% 0 0);opacity:${alphaMode ? 0.45 : 0.92};">
            <div class="curtain-handle" style="left:${comparePos}%;"><div class="curtain-knob">⇄</div></div>
            ${isRefPose ? `<span class="ver-stack-pill">${refAngle}${item.category === 'mannequin' ? ` · ${refChannel}` : ''}</span>` : ''}
          </div>
        </div>`;
    }

    const driveFullPath = item.spaceId === 'global'
      ? `/CreatorStudio_Workspace/00_Global_Assets/`
      : item.spaceId === 'sandbox'
        ? `/CreatorStudio_Workspace/01_Quick_Drafts/`
        : `/CreatorStudio_Workspace/Projects/${item.spaceName}/${item.driveSubfolder}/`;

    $('inspectorBody').innerHTML = `
      <div class="inspector-stage">${leftStage}</div>
      <div class="inspector-meta">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
            <span class="badge ${item.rights === '待核对' ? 'warn' : 'ok'}"><span class="badge-dot"></span>${item.rights}</span>
            <span class="mono muted" style="font-size:11px;">${item.fileSize} · ${item.updated}</span>
          </div>
          <dl class="meta-dl">
            <div class="meta-dl-row"><dt>所属空间</dt><dd>${item.spaceName}</dd></div>
            <div class="meta-dl-row"><dt>Drive 路径</dt><dd class="mono" style="font-size:11px;color:var(--status-ok);word-break:break-all;">${driveFullPath}</dd></div>
            <div class="meta-dl-row"><dt>规格 / 分面</dt><dd>${item.size} · ${item.facet}</dd></div>
            <div class="meta-dl-row"><dt>SHA-256</dt><dd class="mono" style="font-size:11px;">${item.sha.slice(0, 18)}… <button class="link-quiet" style="font-size:11px;" onclick="CS.showToast('已复制 SHA-256 校验摘要')">复制</button></dd></div>
          </dl>
        </div>

        <div style="padding:11px 12px;border-radius:10px;border:1px solid var(--border-default);background:var(--bg-subtle);">
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">生成配方与血缘溯源 (Lineage)</div>
          <div style="font-size:11.5px;color:var(--accent);font-weight:600;margin-bottom:4px;">${item.lineage.studio} · ${item.lineage.model}</div>
          <p style="font-size:12px;color:var(--text-secondary);line-height:1.5;margin-bottom:8px;">${item.lineage.prompt}</p>
          ${item.lineage.inputs && item.lineage.inputs.length ? `
            <div style="font-size:11px;color:var(--text-muted);margin-bottom:5px;">上游锁定输入资产（点击跳转检视）：</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${item.lineage.inputs.map((inp) => `<button class="prop-ref" data-jump-lineage="${inp.id}"><img src="${inp.img}" alt=""><span>${inp.role}</span></button>`).join('')}
            </div>` : ''}
        </div>

        <div>
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">⬇️ 本地多格式直下</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${(item.formats || []).map((f) => `<button class="btn btn-secondary btn-sm" style="justify-content:space-between;width:100%;" data-ins-dl="${f.key}"><span>${f.label}</span><span class="mono" style="font-size:11px;color:var(--accent);">下载到本地</span></button>`).join('')}
          </div>
        </div>
      </div>`;

    // Footer strictly obeys 1 Primary + <=2 Secondary + ... Overflow Menu!
    $('inspectorFoot').innerHTML = `
      <div class="modal-foot-left">
        ${item.spaceId === 'sandbox' ? `<button class="btn btn-secondary btn-sm" id="insPromoteBtn">📁 转正移入当前项目</button>` : `<button class="btn btn-secondary btn-sm" id="insCopyPathBtn">复制 Drive 路径</button>`}
        <button class="btn btn-secondary btn-sm" id="insDownloadPrimaryBtn">⬇️ 下载本地</button>
      </div>
      <div class="modal-foot-right">
        <div class="menu-wrap">
          <button class="btn btn-primary btn-sm" id="insPushMenuBtn">🚀 推入 4 大场景复用 ▾</button>
          <div class="popover up" id="insPushPop" style="width:210px;">
            <button class="pop-item" data-ins-push="image">🖼️ 推入图像合成槽位</button>
            <button class="pop-item" data-ins-push="video">🎬 推入视频首尾帧/轨</button>
            <button class="pop-item" data-ins-push="doc">📑 嵌入文档与排版</button>
            <button class="pop-item" data-ins-push="game3d">🧊 载入 3D / VFX 视口</button>
          </div>
        </div>
      </div>`;

    // Bind dynamic canvas engines
    if (item.modality === 'model3d') {
      window.CS.mountInteractive3DCanvas($('inspector3dCanvas'), { getMode: () => mode3d, getQuads: () => 18 });
    }
    if (item.modality === 'vfx') {
      window.CS.mountVfxCanvas($('inspectorVfxCanvas'), { getPreset: () => 'slash', getView: () => vfxView, getGrid: () => '4x4', getPlaying: () => true });
    }

    // Bind inspector controls
    $('inspectorBody').querySelectorAll('[data-ins-3d]').forEach((b) => b.addEventListener('click', () => { mode3d = b.dataset.ins3d; drawInspector(); }));
    $('inspectorBody').querySelectorAll('[data-ins-vfx]').forEach((b) => b.addEventListener('click', () => { vfxView = b.dataset.insVfx; drawInspector(); }));
    $('inspectorBody').querySelectorAll('[data-ins-doc]').forEach((b) => b.addEventListener('click', () => { docSub = b.dataset.insDoc; drawInspector(); }));
    $('inspectorBody').querySelectorAll('[data-ins-dl]').forEach((b) => b.addEventListener('click', () => downloadArtifactLocal(item, b.dataset.insDl)));
    $('inspectorBody').querySelectorAll('[data-jump-lineage]').forEach((b) => b.addEventListener('click', () => window.CS.openMultimodalInspector(b.dataset.jumpLineage)));

    $('inspectorBody').querySelectorAll('[data-ins-ang]').forEach((b) => b.addEventListener('click', () => { refAngle = b.dataset.insAng; drawInspector(); }));
    $('inspectorBody').querySelectorAll('[data-ins-ch]').forEach((b) => b.addEventListener('click', () => { refChannel = b.dataset.insCh; drawInspector(); }));
    const alphaBtn = $('insAlphaToggle');
    if (alphaBtn) alphaBtn.addEventListener('click', () => { alphaMode = !alphaMode; drawInspector(); });
    const compR = $('insCompRange');
    if (compR) compR.addEventListener('input', (e) => { comparePos = Number(e.target.value); drawInspector(); });
    const vidR = $('insVidRange');
    if (vidR) vidR.addEventListener('input', (e) => { vidPos = Number(e.target.value); drawInspector(); });
    const vb = $('insVidBack'), vf = $('insVidFwd');
    if (vb) vb.addEventListener('click', () => { vidPos = Math.max(0, vidPos - 4); drawInspector(); });
    if (vf) vf.addEventListener('click', () => { vidPos = Math.min(100, vidPos + 4); drawInspector(); });

    const promote = $('insPromoteBtn');
    if (promote) promote.addEventListener('click', () => {
      const targetProj = DATA.projects[0];
      item.spaceId = targetProj.id;
      item.spaceName = targetProj.name;
      item.driveSubfolder = item.modality === 'doc' ? 'Docs_Publish' : item.modality === 'video' ? 'Videos' : 'Images';
      showToast(`已将草稿转正移入「${targetProj.name}」并同步 Google Drive 目录`);
      render();
      drawInspector();
    });
    const cpBtn = $('insCopyPathBtn');
    if (cpBtn) cpBtn.addEventListener('click', () => showToast(`已复制云盘路径：${driveFullPath}`));
    const dlMain = $('insDownloadPrimaryBtn');
    if (dlMain) dlMain.addEventListener('click', () => downloadArtifactLocal(item));

    const pushBtn = $('insPushMenuBtn');
    if (pushBtn) pushBtn.addEventListener('click', (e) => { e.stopPropagation(); window.CS.togglePopover('insPushPop'); });
    $('inspectorFoot').querySelectorAll('[data-ins-push]').forEach((b) => {
      b.addEventListener('click', () => {
        $('inspectorBackdrop').classList.remove('open');
        if (b.dataset.insPush === 'image' && item.category === 'mannequin') {
          state.imgSlots.mannequin.viewAngle = refAngle;
          state.imgSlots.mannequin.channel = refChannel;
        }
        pushArtifactToStudio(item, b.dataset.insPush);
      });
    });
  }

  drawInspector();
  $('inspectorBackdrop').classList.add('open');
};

/* =========================================================================
   Collection / Theme Pack Modal (Style Set, Character Pack, Shot Pack, Brand Kit, Game Unit Pack)
   ========================================================================= */
window.CS.openCollectionPackModal = function openCollectionPackModal(colId) {
  const { $, DATA, openDialog, closeDialog, addToRecipeDock, pushArtifactToStudio, showToast } = window.CS;
  const col = (DATA.assetCollections || []).find((c) => c.id === colId);
  if (!col) return;
  const modMeta = DATA.verticalTaxonomy[col.modalityGroup];

  openDialog({
    title: `${col.title}`,
    wide: true,
    body: `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="badge accent">📦 ${col.kindLabel} · ${col.itemCount} 项</span>
          <span class="badge">${modMeta ? modMeta.label : col.modalityGroup}</span>
          <span class="badge ok">${col.rights}</span>
          ${col.traits.map((t) => `<span class="badge">${t}</span>`).join('')}
        </div>
        <span class="muted" style="font-size:12px;">${col.spaceName} · ${col.updated}</span>
      </div>
      <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-default);font-size:12.5px;line-height:1.6;margin-bottom:14px;">
        <b style="display:block;font-size:11.5px;color:var(--text-muted);margin-bottom:3px;">整套共享设定词 / 特征说明</b>
        ${col.sharedPrompt}
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
        ${col.items.map((sub, idx) => `<article class="asset-v5-card" style="cursor:default;">
          <div class="asset-v5-thumb" style="aspect-ratio:4/3;">
            <img src="${sub.img}" alt="${sub.role}">
            <span class="ver-stack-pill">${sub.role}</span>
          </div>
          <div style="padding:8px;display:flex;flex-direction:column;gap:4px;">
            <b style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sub.role}</b>
            <span class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sub.note}</span>
            <div style="display:flex;gap:6px;margin-top:4px;">
              <button class="btn btn-secondary btn-sm" style="height:24px;font-size:11px;" data-pack-dock="${idx}">+ 进配方</button>
              <button class="btn btn-soft btn-sm" style="height:24px;font-size:11px;" data-pack-send="${idx}">进创作台</button>
            </div>
          </div>
        </article>`).join('')}
      </div>`,
    foot: `
      <button class="btn btn-secondary btn-sm" onclick="CS.showToast('已复制整套共享设定词')">⧉ 复制设定词</button>
      <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">关闭</button>
      <button class="btn btn-primary btn-sm" id="packPushAllBtn">载入整套进创作台 →</button>`,
  });

  const makeMockAsset = (sub) => {
    const found = DATA.spaceItems.find((x) => x.id === sub.id);
    return found || {
      id: sub.id, title: `${col.title.slice(0, 8)} · ${sub.role}`, img: sub.img,
      modalityGroup: col.modalityGroup, verticalLibrary: col.verticalLibrary,
      category: col.verticalLibrary === 'pose' ? 'mannequin' : col.verticalLibrary,
    };
  };

  $('dialogBody').querySelectorAll('[data-pack-dock]').forEach((b) => b.addEventListener('click', () => {
    const sub = col.items[Number(b.dataset.packDock)];
    addToRecipeDock(makeMockAsset(sub));
  }));
  $('dialogBody').querySelectorAll('[data-pack-send]').forEach((b) => b.addEventListener('click', () => {
    const sub = col.items[Number(b.dataset.packSend)];
    closeDialog();
    pushArtifactToStudio(makeMockAsset(sub), col.modalityGroup);
  }));
  $('packPushAllBtn')?.addEventListener('click', () => {
    closeDialog();
    pushArtifactToStudio(makeMockAsset(col.items[0]), col.modalityGroup);
    showToast(`已将套包「${col.title}」载入对应创作台`);
  });
};

/* =========================================================================
   Module 02: Unified Asset Space × Collapsible 238px Vertical Taxonomy & Multi-Facet Tree
   ========================================================================= */
function getItemAllFacets(item) {
  const arr = Array.isArray(item.facets) ? item.facets.slice() : [];
  if (item.facet && !arr.includes(item.facet)) arr.push(item.facet);
  return arr;
}

window.CS.views.getFilteredSpaceItems = function getFilteredSpaceItems() {
  const { DATA, state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const selFacets = Array.from(state.spaceSelectedFacets || []);
  return DATA.spaceItems.filter((item) => {
    const mGroup = item.modalityGroup || (item.modality === 'video' ? 'video' : item.modality === 'doc' ? 'doc' : item.modality === 'model3d' || item.modality === 'vfx' ? 'game3d' : 'image');
    if (state.spaceScope === 'sandbox' && item.spaceId !== 'sandbox') return false;
    if (state.spaceScope === 'global' && item.spaceId !== 'global') return false;
    if (state.spaceScope === 'current' && item.spaceId !== sp.id) return false;
    if (state.spaceModality !== '全部' && mGroup !== state.spaceModality) return false;
    if (state.spaceModality !== '全部' && state.spaceVerticalLib !== 'all' && item.verticalLibrary !== state.spaceVerticalLib) return false;
    if (selFacets.length) {
      const fList = getItemAllFacets(item);
      const hit = selFacets.some((sf) => fList.includes(sf) || (item.title || '').includes(sf) || (item.size || '').includes(sf));
      if (!hit) return false;
    }
    if (state.spaceRightsFilter.length && !state.spaceRightsFilter.includes(item.rights)) return false;
    if (state.spaceQuery) {
      const q = state.spaceQuery.toLowerCase();
      if (!item.title.toLowerCase().includes(q) && !item.spaceName.toLowerCase().includes(q) && !item.catLabel.toLowerCase().includes(q) && !getItemAllFacets(item).join(' ').toLowerCase().includes(q)) return false;
    }
    return true;
  });
};

window.CS.views.getFilteredCollections = function getFilteredCollections() {
  const { DATA, state, getActiveSpaceMeta } = window.CS;
  const sp = getActiveSpaceMeta();
  const selFacets = Array.from(state.spaceSelectedFacets || []);
  return (DATA.assetCollections || []).filter((col) => {
    if (state.spaceScope === 'sandbox' && col.spaceId !== 'sandbox') return false;
    if (state.spaceScope === 'global' && col.spaceId !== 'global') return false;
    if (state.spaceScope === 'current' && col.spaceId !== sp.id) return false;
    if (state.spaceModality !== '全部' && col.modalityGroup !== state.spaceModality) return false;
    if (state.spaceModality !== '全部' && state.spaceVerticalLib !== 'all' && col.verticalLibrary !== state.spaceVerticalLib) return false;
    if (selFacets.length) {
      const hit = selFacets.some((sf) => col.facet === sf || (col.traits || []).some((t) => t.includes(sf) || sf.includes(t)));
      if (!hit) return false;
    }
    if (state.spaceRightsFilter.length && !state.spaceRightsFilter.includes(col.rights)) return false;
    if (state.spaceQuery) {
      const q = state.spaceQuery.toLowerCase();
      if (!col.title.toLowerCase().includes(q) && !col.traits.some((t) => t.toLowerCase().includes(q))) return false;
    }
    return true;
  });
};

window.CS.views.getCurrentPageAssets = function getCurrentPageAssets() {
  const { state, paginate } = window.CS;
  return paginate(window.CS.views.getFilteredSpaceItems(), state.spacePage, state.spacePageSize);
};

window.CS.views.renderAssetSpace = function renderAssetSpace() {
  const { DATA, state, ICONS, getActiveSpaceMeta, renderPagination } = window.CS;
  const sp = getActiveSpaceMeta();
  const pg = window.CS.views.getCurrentPageAssets();
  const collections = window.CS.views.getFilteredCollections();
  const showPacks = state.spaceShowKind !== 'items' ? collections : [];
  const showItems = state.spaceShowKind !== 'packs' ? pg.items : [];
  const selFacets = Array.from(state.spaceSelectedFacets || []);
  const treeQ = (state.spaceTreeQuery || '').trim().toLowerCase();

  const taxOrder = ['image', 'video', 'doc', 'game3d'];
  const countByMod = (mod) => DATA.spaceItems.filter((x) => (x.modalityGroup || 'image') === mod).length;
  const countByLib = (mod, libKey) => DATA.spaceItems.filter((x) => (x.modalityGroup || 'image') === mod && x.verticalLibrary === libKey).length;

  // Resolve dynamic facet groups for active modality + vertical library
  let activeFacetGroups = [];
  let activeFacetTitle = '高频跨模态特征';
  if (state.spaceModality !== '全部' && DATA.verticalTaxonomy[state.spaceModality]) {
    const tax = DATA.verticalTaxonomy[state.spaceModality];
    const libObj = tax.libs.find((l) => l.key === state.spaceVerticalLib) || tax.libs[0];
    activeFacetGroups = libObj.facetGroups || [];
    activeFacetTitle = `${tax.label} · ${libObj.label}`;
  } else {
    activeFacetGroups = [
      { key: 'global_img', label: '图像高频特征', items: ['中国历代·唐', '赛博机甲', '机能硬壳', '逆光轮廓', 'T-Pose标准', '写实'] },
      { key: 'global_other', label: '视频 / 文档 / 3D', items: ['缓慢推镜', '发布会', '小红书 3:4', 'Unity Humanoid', '4K PBR', '4×4 Alpha'] },
    ];
  }

  // If user searches inside the tree, surface matching facets across ALL libraries so 500+ tags stay 1-second reachable!
  let renderedFacetGroups = activeFacetGroups;
  if (treeQ) {
    const matchedGroups = [];
    taxOrder.forEach((mKey) => {
      const tax = DATA.verticalTaxonomy[mKey];
      tax.libs.forEach((lib) => {
        if (lib.key === 'all') return;
        (lib.facetGroups || []).forEach((grp) => {
          const hits = grp.items.filter((it) => it.toLowerCase().includes(treeQ) || grp.label.toLowerCase().includes(treeQ) || lib.label.toLowerCase().includes(treeQ));
          if (hits.length) matchedGroups.push({ key: `${mKey}_${lib.key}_${grp.key}`, label: `${tax.icon} ${lib.label} · ${grp.label}`, items: hits });
        });
      });
    });
    renderedFacetGroups = matchedGroups;
  }

  const treePaneHtml = state.spaceTreeOpen ? `
    <aside class="space-tree-pane" aria-label="资料空间目录与特征树">
      <div class="search-wrap" style="width:100%;">
        ${ICONS.search}
        <input class="input" id="spaceTreeSearchInput" style="height:30px;font-size:12px;" placeholder="过滤分类或特征…" value="${state.spaceTreeQuery || ''}">
      </div>

      <!-- A. Space Scope -->
      <div>
        <div class="tree-sec-label"><span>空间归属</span></div>
        <div class="tree-list">
          ${[
            ['all', '全部资料', DATA.spaceItems.length + (DATA.assetCollections || []).length],
            ['current', sp.isSandbox ? '⚡ 当前草稿箱' : `📁 ${sp.name}`, DATA.spaceItems.filter((x) => x.spaceId === sp.id).length],
            ['sandbox', '⚡ 自由草稿箱', DATA.spaceItems.filter((x) => x.spaceId === 'sandbox').length],
            ['global', '🌐 全局公共库', DATA.spaceItems.filter((x) => x.spaceId === 'global').length],
          ].map(([k, lbl, cnt]) => `
            <button class="tree-row ${state.spaceScope === k ? 'active' : ''}" data-sscope="${k}">
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${lbl}</span>
              <span class="tree-row-cnt">${cnt}</span>
            </button>`).join('')}
        </div>
      </div>

      <div class="tree-divider"></div>

      <!-- B. 4-Modality Vertical Libraries Directory Tree (Custom Chevron) -->
      <div>
        <div class="tree-sec-label">
          <span>垂直分库目录</span>
          ${state.spaceModality !== '全部' ? `<button class="link-quiet" style="font-size:11px;" data-smod="全部">全部</button>` : ''}
        </div>
        <div class="tree-list">
          <button class="tree-row ${state.spaceModality === '全部' ? 'active' : ''}" data-smod="全部">
            <span>📦 全部模态资产</span>
            <span class="tree-row-cnt">${DATA.spaceItems.length}</span>
          </button>
          ${taxOrder.map((mKey) => {
            const tax = DATA.verticalTaxonomy[mKey];
            const isOpen = Boolean(state.spaceTreeExpandedMods[mKey]);
            const isModActive = state.spaceModality === mKey && state.spaceVerticalLib === 'all';
            const subLibs = tax.libs.filter((l) => l.key !== 'all');
            return `
              <div style="display:flex;align-items:center;">
                <button class="tree-chevron ${isOpen ? 'open' : ''}" data-tree-toggle-mod="${mKey}" aria-label="展开或收起${tax.label}">▸</button>
                <button class="tree-row ${isModActive ? 'active' : ''}" style="flex:1;padding-left:4px;" data-smod="${mKey}">
                  <span>${tax.icon} ${tax.label}</span>
                  <span class="tree-row-cnt">${countByMod(mKey)}</span>
                </button>
              </div>
              ${isOpen ? subLibs.map((lib) => {
                const isLibActive = state.spaceModality === mKey && state.spaceVerticalLib === lib.key;
                return `<button class="tree-row sub ${isLibActive ? 'active' : ''}" data-tree-lib="${mKey}:${lib.key}">
                  <span>${lib.label}</span>
                  <span class="tree-row-cnt">${countByLib(mKey, lib.key)}</span>
                </button>`;
              }).join('') : ''}`;
          }).join('')}
        </div>
      </div>

      <div class="tree-divider"></div>

      <!-- C. Multi-Facet Dynamic Filter Groups (Collapsible >6 items + Multi-select) -->
      <div>
        <div class="tree-sec-label">
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${treeQ ? `搜索命中 (${renderedFacetGroups.length} 组)` : `特征 · ${activeFacetTitle}`}</span>
          ${selFacets.length ? `<button class="link-quiet" style="font-size:11px;flex-shrink:0;" id="treeClearFacetsBtn">清空 (${selFacets.length})</button>` : ''}
        </div>
        ${renderedFacetGroups.length ? renderedFacetGroups.map((grp) => {
          const gKey = `${state.spaceModality}_${state.spaceVerticalLib}_${grp.key}`;
          const expanded = Boolean(state.spaceFacetExpandedGroups[gKey]) || Boolean(treeQ);
          const visibleItems = expanded ? grp.items : grp.items.slice(0, 6);
          const remain = grp.items.length - visibleItems.length;
          return `<div class="tree-facet-group">
            <div style="font-size:11px;font-weight:600;color:var(--text-muted);padding:0 4px;">${grp.label}</div>
            <div class="tree-facet-chips">
              ${visibleItems.map((tag) => `<button class="tree-facet-tag ${state.spaceSelectedFacets.has(tag) ? 'active' : ''}" data-toggle-facet="${tag}">${tag}</button>`).join('')}
            </div>
            ${remain > 0 ? `<button class="link-muted" style="font-size:11px;text-align:left;padding:0 4px;" data-expand-fgrp="${gKey}">+ 展开其余 ${remain} 项</button>`
              : (grp.items.length > 6 && !treeQ ? `<button class="link-muted" style="font-size:11px;text-align:left;padding:0 4px;" data-expand-fgrp="${gKey}">收起</button>` : '')}
          </div>`;
        }).join('') : `<div class="muted" style="font-size:11.5px;padding:6px 6px;">未匹配到“${state.spaceTreeQuery}”</div>`}
      </div>

      <div class="tree-divider"></div>

      <!-- D. Rights Status Multi-Select -->
      <div>
        <div class="tree-sec-label"><span>版权状态</span></div>
        <div style="display:flex;flex-direction:column;gap:2px;padding:0 4px;">
          ${['自有', '已获许可', '开源参考', '待核对'].map((r) => `<label class="check-row" style="padding:3px 4px;font-size:12px;"><input type="checkbox" data-srights="${r}" ${state.spaceRightsFilter.includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('')}
        </div>
      </div>
    </aside>` : '';

  const renderCardVisual = (item) => {
    if (item.modality === 'doc') {
      return `<div style="width:100%;height:100%;background:linear-gradient(155deg,#172038,#0f1422);padding:14px 12px 28px;display:flex;flex-direction:column;justify-content:space-between;color:#eef1f8;">
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="width:20px;height:4px;border-radius:9px;background:#6d94ff;"></span>
          <span style="width:42px;height:4px;border-radius:9px;background:rgba(255,255,255,0.22);"></span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;">
          <div style="padding:5px;border-radius:6px;background:rgba(255,255,255,0.06);font-size:10px;text-align:center;"><b style="color:#6d94ff;display:block;font-size:11.5px;">320万</b>曝光</div>
          <div style="padding:5px;border-radius:6px;background:rgba(255,255,255,0.06);font-size:10px;text-align:center;"><b style="color:#4ade80;display:block;font-size:11.5px;">8.4%</b>收藏</div>
          <div style="padding:5px;border-radius:6px;background:rgba(255,255,255,0.06);font-size:10px;text-align:center;"><b style="color:#fbbf24;display:block;font-size:11.5px;">6端</b>已编译</div>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${['DOCX', 'PPTX', 'XLSX', '公众号', '小红书'].map((t) => `<span style="padding:1px 5px;border-radius:4px;background:rgba(109,148,255,0.2);color:#abc5ff;font-size:9.5px;font-family:var(--font-mono);">${t}</span>`).join('')}
        </div>
      </div>`;
    }
    if (item.modality === 'vfx') {
      return `<div style="width:100%;height:100%;display:grid;place-items:center;position:relative;">
        <svg viewBox="0 0 180 110" width="100%" height="100%" style="display:block;">
          <defs><filter id="vfxGlow_${item.id}"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <path d="M46 82 A 48 48 0 0 1 138 34" fill="none" stroke="#22d3ee" stroke-width="11" stroke-linecap="round" filter="url(#vfxGlow_${item.id})"/>
          <path d="M56 76 A 44 44 0 0 1 132 36" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M72 86 A 36 36 0 0 1 142 54" fill="none" stroke="#6d94ff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
        </svg>
        <span style="position:absolute;bottom:8px;right:8px;padding:2px 6px;border-radius:5px;background:rgba(15,18,24,0.82);color:#22d3ee;font-size:10px;font-family:var(--font-mono);">RGBA 4×4</span>
      </div>`;
    }
    if (item.modality === 'model3d') {
      return `<img src="${item.img}" alt="${item.title}" style="filter:saturate(0.85) contrast(1.06);">
        <span style="position:absolute;bottom:8px;right:8px;padding:2px 7px;border-radius:6px;background:rgba(15,18,24,0.88);color:#93c5fd;font-size:10px;font-family:var(--font-mono);border:1px solid rgba(109,148,255,0.35);">🧊 360° GLB</span>`;
    }
    if (item.modality === 'video') {
      return `<img src="${item.img}" alt="${item.title}">
        <span style="position:absolute;bottom:8px;right:8px;padding:2px 7px;border-radius:6px;background:rgba(15,18,24,0.84);color:#fde047;font-size:10px;font-family:var(--font-mono);">▶ MP4</span>`;
    }
    return `<img src="${item.img}" alt="${item.title}">`;
  };

  const packCardsHtml = showPacks.map((col) => {
    const packVisual = col.modalityGroup === 'doc'
      ? `<div style="width:100%;height:100%;background:linear-gradient(155deg,#182442,#0f1526);padding:34px 12px 30px;display:flex;flex-direction:column;justify-content:space-between;color:#eef1f8;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="width:18px;height:18px;border-radius:5px;background:#2857eb;"></span>
            <span style="width:18px;height:18px;border-radius:5px;background:#6d94ff;"></span>
            <span style="width:18px;height:18px;border-radius:5px;background:#fbbf24;"></span>
            <span style="width:18px;height:18px;border-radius:5px;background:#4ade80;"></span>
            <span style="font-size:10.5px;color:#93c5fd;font-family:var(--font-mono);margin-left:auto;">Brand Kit</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${['DOCX', 'PPTX 16:9', 'XLSX 公式', '公众号', '小红书 3:4', 'HTML'].map((t) => `<span style="padding:2px 6px;border-radius:4px;background:rgba(109,148,255,0.22);color:#c7d9ff;font-size:9.5px;font-family:var(--font-mono);">${t}</span>`).join('')}
          </div>
        </div>`
      : `<img src="${col.coverImg}" alt="${col.title}">`;
    return `
    <article class="asset-v5-card" data-open-pack="${col.id}" style="border-color:var(--accent);box-shadow:0 0 0 1px rgba(109,148,255,0.18);">
      <div class="asset-v5-thumb">
        ${packVisual}
        <span class="ver-stack-pill" style="background:rgba(40,87,235,0.92);color:#fff;">📦 ${col.kindLabel} · ${col.itemCount} 项</span>
        <span class="drive-sync-tag"><span style="width:6px;height:6px;border-radius:99px;background:#4ade80;"></span>${col.facet}</span>
      </div>
      <div class="asset-v5-body">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <b style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${col.title}</b>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;color:var(--text-muted);">
          <span>${col.spaceName}</span>
          <span>${col.traits.slice(0, 2).join(' · ')}</span>
        </div>
      </div>
      <div class="asset-v5-actions" onclick="event.stopPropagation()">
        <button class="btn btn-secondary btn-sm" style="height:26px;font-size:11.5px;" data-open-pack="${col.id}">浏览套包 (${col.itemCount})</button>
        <button class="btn btn-soft btn-sm" style="height:26px;font-size:11.5px;" data-pack-quick-dock="${col.id}">+ 进配方</button>
      </div>
    </article>`;
  }).join('');

  const cardsHtml = state.spaceView === 'grid'
    ? `<div class="space-grid">
        ${packCardsHtml}
        ${showItems.map((item) => {
          const checked = state.selectedAssets.has(item.id);
          return `<article class="asset-v5-card ${checked ? 'selected' : ''}" data-open-inspector="${item.id}" data-studio-node-id="space:${item.id}:card">
            <div class="asset-v5-thumb ${item.modality === 'vfx' ? 'checker-bg' : ''}">
              <label class="asset-v5-chk" onclick="event.stopPropagation()">
                <input type="checkbox" data-space-chk="${item.id}" ${checked ? 'checked' : ''}>
              </label>
              ${renderCardVisual(item)}
              <span class="ver-stack-pill">${item.ver}${item.versionCount > 1 ? ` · ${item.versionCount}版` : ''}</span>
              <span class="drive-sync-tag" style="max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span style="width:6px;height:6px;border-radius:99px;background:#4ade80;flex-shrink:0;"></span>${item.driveSubfolder}</span>
            </div>
            <div class="asset-v5-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <b style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.title}</b>
                <span class="badge ${item.modality === 'model3d' || item.modality === 'vfx' ? 'accent' : ''}" style="flex-shrink:0;">${item.catLabel}</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px;color:var(--text-muted);">
                <span>${item.facet || item.spaceName}</span>
                <span class="num">${item.fileSize} · ${item.updated}</span>
              </div>
            </div>
            <div class="asset-v5-actions" onclick="event.stopPropagation()">
              <div style="display:flex;gap:5px;">
                <div class="menu-wrap">
                  <button class="btn btn-secondary btn-sm" style="height:26px;font-size:11.5px;" data-card-dl-btn="${item.id}">⬇️ 下载${(item.formats || []).length > 1 ? ' ▾' : ''}</button>
                  ${(item.formats || []).length > 1 ? `<div class="popover left up" id="dlPop_${item.id}" style="width:226px;">
                    ${item.formats.map((f) => `<button class="pop-item" data-card-dl-fmt="${item.id}:${f.key}">${f.label}</button>`).join('')}
                  </div>` : ''}
                </div>
                <button class="btn btn-ghost btn-sm" style="height:26px;font-size:11.5px;padding:0 7px;" data-card-dock="${item.id}">+ 配方</button>
              </div>
              <div class="menu-wrap">
                <button class="btn btn-soft btn-sm" style="height:26px;font-size:11.5px;" data-card-push-btn="${item.id}">🚀 复用 ▾</button>
                <div class="popover up" id="pushPop_${item.id}" style="width:196px;">
                  <button class="pop-item" data-card-push="${item.id}:image">🖼️ 推入图像合成</button>
                  <button class="pop-item" data-card-push="${item.id}:video">🎬 推入视频剪辑</button>
                  <button class="pop-item" data-card-push="${item.id}:doc">📑 嵌入文档排版</button>
                  <button class="pop-item" data-card-push="${item.id}:game3d">🧊 载入 3D / VFX</button>
                </div>
              </div>
            </div>
          </article>`;
        }).join('')}
      </div>`
    : `<div class="table-wrap"><table class="data-table">
        <thead><tr><th style="width:36px;"></th><th>资产名称</th><th>垂直分库 / 特征</th><th>所属空间 / Drive</th><th>版本 / 大小</th><th>版权</th><th>操作</th></tr></thead>
        <tbody>
          ${showItems.map((item) => `<tr>
            <td><input type="checkbox" data-space-chk="${item.id}" ${state.selectedAssets.has(item.id) ? 'checked' : ''}></td>
            <td style="font-weight:600;cursor:pointer;" data-open-inspector="${item.id}">${item.title}</td>
            <td><span class="badge">${item.catLabel}</span> <span class="muted" style="font-size:11.5px;">${item.facet || ''}</span></td>
            <td class="mono" style="font-size:11.5px;color:var(--status-ok);">${item.spaceName}/${item.driveSubfolder}</td>
            <td class="num">${item.ver} · ${item.fileSize}</td>
            <td><span class="badge ${item.rights === '待核对' ? 'warn' : 'ok'}">${item.rights}</span></td>
            <td>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-secondary btn-sm" style="height:26px;" data-card-dock="${item.id}">+ 配方</button>
                <button class="btn btn-secondary btn-sm" style="height:26px;" data-card-dl-btn="${item.id}">⬇ 下载</button>
              </div>
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>`;

  // Active filter summary chips (0 footprint when nothing selected)
  const hasActiveFilters = selFacets.length > 0 || state.spaceRightsFilter.length > 0 || state.spaceModality !== '全部';

  // Context-Aware Zero-Footprint Floating Recipe Dock
  const dockMod = state.spaceModality !== '全部'
    ? state.spaceModality
    : (['image', 'video', 'doc', 'game3d'].find((m) => Object.keys(state.recipeDock[m] || {}).length > 0) || null);
  const dockEntries = dockMod ? Object.keys(state.recipeDock[dockMod] || {}) : [];
  const dockTax = dockMod ? DATA.verticalTaxonomy[dockMod] : null;
  const showRecipeDock = dockEntries.length > 0 && state.selectedAssets.size === 0 && dockTax;

  return `<div class="page-wide" style="${showRecipeDock ? 'padding-bottom:112px;' : ''}">
    <div class="page-head" style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <h1 class="page-title">资料空间</h1>
        <span class="badge">${showPacks.length} 套包 · ${pg.total} 资产</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:nowrap;">
        ${state.spaceModality === 'image' ? `<button class="btn btn-secondary btn-sm" id="spaceXRefImportBtn">从 X 抓图入库</button>` : ''}
        <button class="btn btn-secondary btn-sm" id="spaceDriveTreeBtn">🌲 Drive 树</button>
        <button class="btn btn-secondary btn-sm" id="spaceZipAllBtn">📦 打包下载</button>
        <button class="btn btn-primary btn-sm" id="spaceImportBtn">+ 导入</button>
      </div>
    </div>

    <div class="space-layout-v5 ${state.spaceTreeOpen ? '' : 'tree-collapsed'}">
      ${treePaneHtml}

      <div class="space-main-pane">
        <!-- Single-Row Ultra-Clean Right Toolbar (Zero overlap at narrow or 2K/4K viewports) -->
        <div class="toolbar" style="margin-bottom:12px;flex-wrap:wrap;row-gap:8px;">
          <div class="toolbar-left" style="flex:1 1 260px;min-width:0;">
            <button class="btn btn-secondary btn-sm ${state.spaceTreeOpen ? 'active' : ''}" id="toggleSpaceTreeBtn" style="white-space:nowrap;flex-shrink:0;" title="收起或展开左侧特征目录树">${state.spaceTreeOpen ? '◧ 收起目录树' : '◧ 展开目录树'}</button>
            <div class="search-wrap" style="min-width:140px;max-width:300px;flex:1 1 160px;">
              ${ICONS.search}
              <input class="input" id="spaceSearchInput" placeholder="搜索资产、套包或特征…" value="${state.spaceQuery}">
            </div>
          </div>
          <div class="toolbar-right" style="flex-shrink:0;">
            <div class="seg">
              <button class="${state.spaceShowKind === 'all' ? 'active' : ''}" data-skind="all">全部</button>
              <button class="${state.spaceShowKind === 'packs' ? 'active' : ''}" data-skind="packs">套包 (${collections.length})</button>
              <button class="${state.spaceShowKind === 'items' ? 'active' : ''}" data-skind="items">单件</button>
            </div>
            <div class="seg">
              <button class="${state.spaceView === 'grid' ? 'active' : ''}" data-sview="grid" title="网格">${ICONS.grid}</button>
              <button class="${state.spaceView === 'list' ? 'active' : ''}" data-sview="list" title="列表">${ICONS.list}</button>
            </div>
          </div>
        </div>

        <!-- Zero-Footprint Active Filter Chips Bar -->
        ${hasActiveFilters ? `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          ${state.spaceModality !== '全部' ? `<span class="badge accent">${activeFacetTitle}</span>` : ''}
          ${selFacets.map((f) => `<button class="tree-facet-tag active" data-toggle-facet="${f}">${f} ✕</button>`).join('')}
          ${state.spaceRightsFilter.map((r) => `<button class="tree-facet-tag active" data-remove-right="${r}">版权:${r} ✕</button>`).join('')}
          <button class="link-quiet" style="font-size:12px;margin-left:4px;" id="clearAllSpaceFiltersBtn">清空筛选</button>
        </div>` : ''}

        ${(showPacks.length || showItems.length) ? cardsHtml : `<div class="card" style="text-align:center;padding:48px 20px;color:var(--text-muted);">暂无匹配资产<div style="margin-top:12px;"><button class="btn btn-secondary btn-sm" id="resetSpaceFiltersBtn">重置筛选</button></div></div>`}

        ${renderPagination({ id: 'space', ...pg, sizes: [12, 24] })}
      </div>
    </div>

    ${showRecipeDock ? `<div style="position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:45;display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:var(--float-bg);color:var(--float-ink);box-shadow:var(--shadow-pop);border:1px solid rgba(255,255,255,0.14);max-width:calc(100vw - 24px);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;">
      <span style="font-size:12px;font-weight:700;padding-left:4px;white-space:nowrap;flex-shrink:0;">${dockTax.label}选料篮</span>
      ${dockTax.dockSlots.map((sl) => {
        const picked = (state.recipeDock[dockMod] || {})[sl.key];
        return `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11.5px;white-space:nowrap;flex-shrink:0;background:${picked ? 'rgba(109,148,255,0.28)' : 'rgba(255,255,255,0.08)'};border:1px solid ${picked ? 'var(--accent)' : 'transparent'};">
          ${picked ? `<img src="${picked.img}" alt="" style="width:16px;height:16px;border-radius:99px;object-fit:cover;flex-shrink:0;">` : ''}
          ${sl.label}${picked ? ' ✓' : ''}
        </span>`;
      }).join('')}
      <button class="btn btn-primary btn-sm" style="height:28px;border-radius:999px;white-space:nowrap;flex-shrink:0;" id="recipeDockSendBtn" data-dock-mod="${dockMod}">${dockTax.studioLabel} →</button>
      <button class="btn btn-ghost btn-sm" style="height:26px;padding:0 6px;color:inherit;flex-shrink:0;" id="recipeDockClearBtn" data-dock-mod="${dockMod}">✕</button>
    </div>` : ''}
  </div>`;
};

window.CS.views.bindAssetSpace = function bindAssetSpace(stage) {
  const { $, DATA, state, render, togglePopover, closeAllPopovers, downloadArtifactLocal, pushArtifactToStudio, openMultimodalInspector, openCollectionPackModal, addToRecipeDock, sendRecipeDockToStudio, openDriveTreeDialog, openImportWorkspace, selectCanvasNode, bindPagination } = window.CS;

  const toggleTree = $('toggleSpaceTreeBtn');
  if (toggleTree) toggleTree.addEventListener('click', () => { state.spaceTreeOpen = !state.spaceTreeOpen; render(); });

  const treeSearch = $('spaceTreeSearchInput');
  if (treeSearch) {
    treeSearch.addEventListener('input', (e) => {
      state.spaceTreeQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const next = $('spaceTreeSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  stage.querySelectorAll('[data-tree-toggle-mod]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const k = b.dataset.treeToggleMod;
      state.spaceTreeExpandedMods[k] = !state.spaceTreeExpandedMods[k];
      render();
    });
  });

  stage.querySelectorAll('[data-tree-lib]').forEach((b) => {
    b.addEventListener('click', () => {
      const [mKey, libKey] = b.dataset.treeLib.split(':');
      state.spaceModality = mKey;
      state.spaceVerticalLib = libKey;
      state.spaceTreeExpandedMods[mKey] = true;
      state.spaceSelectedFacets.clear();
      state.spacePage = 1;
      render();
    });
  });

  stage.querySelectorAll('[data-toggle-facet]').forEach((b) => {
    b.addEventListener('click', () => {
      const tag = b.dataset.toggleFacet;
      if (state.spaceSelectedFacets.has(tag)) state.spaceSelectedFacets.delete(tag);
      else state.spaceSelectedFacets.add(tag);
      state.spacePage = 1;
      render();
    });
  });

  stage.querySelectorAll('[data-expand-fgrp]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.expandFgrp;
      state.spaceFacetExpandedGroups[k] = !state.spaceFacetExpandedGroups[k];
      render();
    });
  });

  stage.querySelectorAll('[data-remove-right]').forEach((b) => {
    b.addEventListener('click', () => {
      state.spaceRightsFilter = state.spaceRightsFilter.filter((x) => x !== b.dataset.removeRight);
      state.spacePage = 1;
      render();
    });
  });

  const clrFacets = $('treeClearFacetsBtn');
  if (clrFacets) clrFacets.addEventListener('click', () => { state.spaceSelectedFacets.clear(); state.spacePage = 1; render(); });

  const resetAll = () => {
    state.spaceScope = 'all';
    state.spaceModality = '全部';
    state.spaceVerticalLib = 'all';
    state.spaceShowKind = 'all';
    state.spaceSelectedFacets.clear();
    state.spaceRightsFilter = [];
    state.spaceQuery = '';
    state.spaceTreeQuery = '';
    state.spacePage = 1;
    render();
  };
  const clrAll = $('clearAllSpaceFiltersBtn');
  if (clrAll) clrAll.addEventListener('click', resetAll);
  const resetBtn = $('resetSpaceFiltersBtn');
  if (resetBtn) resetBtn.addEventListener('click', resetAll);

  const dtb = $('spaceDriveTreeBtn');
  if (dtb) dtb.addEventListener('click', openDriveTreeDialog);
  const imp = $('spaceImportBtn');
  if (imp) imp.addEventListener('click', () => openImportWorkspace('manifest'));
  const xref = $('spaceXRefImportBtn');
  if (xref) xref.addEventListener('click', () => openImportWorkspace('xbatch'));
  const zAll = $('spaceZipAllBtn');
  if (zAll) zAll.addEventListener('click', () => {
    const items = window.CS.views.getFilteredSpaceItems();
    downloadArtifactLocal({
      id: 'bundle_' + Date.now(), title: `资料空间批量打包_${items.length}项`, ver: 'zip', spaceId: 'all', spaceName: 'AssetSpace', driveSubfolder: 'BUNDLE',
      sha: 'batch_zip_verified', formats: [{ key: 'zip', label: `批量打包 ${items.length} 项 (.zip)`, ext: 'zip' }],
      lineage: { studio: 'Batch ZIP Export', count: items.length, assets: items.map((x) => x.title) },
    }, 'zip');
  });

  stage.querySelectorAll('[data-sscope]').forEach((b) => b.addEventListener('click', () => { state.spaceScope = b.dataset.sscope; state.spacePage = 1; render(); }));
  stage.querySelectorAll('[data-smod]').forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.smod;
    state.spaceModality = m;
    state.spaceVerticalLib = 'all';
    if (m !== '全部') state.spaceTreeExpandedMods[m] = true;
    state.spaceSelectedFacets.clear();
    state.spacePage = 1;
    render();
  }));
  stage.querySelectorAll('[data-skind]').forEach((b) => b.addEventListener('click', () => { state.spaceShowKind = b.dataset.skind; state.spacePage = 1; render(); }));
  stage.querySelectorAll('[data-sview]').forEach((b) => b.addEventListener('click', () => { state.spaceView = b.dataset.sview; render(); }));

  const search = $('spaceSearchInput');
  if (search) {
    search.addEventListener('input', (e) => {
      state.spaceQuery = e.target.value;
      state.spacePage = 1;
      const pos = e.target.selectionStart;
      render();
      const next = $('spaceSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  stage.querySelectorAll('[data-srights]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const val = chk.dataset.srights;
      if (chk.checked) { if (!state.spaceRightsFilter.includes(val)) state.spaceRightsFilter.push(val); }
      else state.spaceRightsFilter = state.spaceRightsFilter.filter((x) => x !== val);
      state.spacePage = 1;
      render();
    });
  });

  stage.querySelectorAll('[data-space-chk]').forEach((chk) => {
    chk.addEventListener('change', () => {
      if (chk.checked) state.selectedAssets.add(chk.dataset.spaceChk);
      else state.selectedAssets.delete(chk.dataset.spaceChk);
      render();
    });
  });

  stage.querySelectorAll('[data-open-pack]').forEach((el) => {
    el.addEventListener('click', () => openCollectionPackModal(el.dataset.openPack));
  });
  stage.querySelectorAll('[data-pack-quick-dock]').forEach((b) => {
    b.addEventListener('click', () => {
      const col = (DATA.assetCollections || []).find((c) => c.id === b.dataset.packQuickDock);
      if (col && col.items[0]) {
        const first = DATA.spaceItems.find((x) => x.id === col.items[0].id) || { id: col.id, title: col.title, img: col.coverImg, modalityGroup: col.modalityGroup, verticalLibrary: col.verticalLibrary };
        addToRecipeDock(first);
      }
    });
  });
  stage.querySelectorAll('[data-card-dock]').forEach((b) => {
    b.addEventListener('click', () => {
      const item = DATA.spaceItems.find((x) => x.id === b.dataset.cardDock);
      if (item) addToRecipeDock(item);
    });
  });

  const dockSend = $('recipeDockSendBtn');
  if (dockSend) dockSend.addEventListener('click', () => sendRecipeDockToStudio(dockSend.dataset.dockMod));
  const dockClr = $('recipeDockClearBtn');
  if (dockClr) dockClr.addEventListener('click', () => { state.recipeDock[dockClr.dataset.dockMod] = {}; render(); });

  stage.querySelectorAll('[data-open-inspector]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.openInspector;
      const item = DATA.spaceItems.find((x) => x.id === id);
      if (item) {
        selectCanvasNode({ studio: 'space', nodeId: `space:${item.id}:card`, label: item.title, type: item.modality, assetId: item.id, params: { ver: item.ver, verticalLibrary: item.verticalLibrary, driveSubfolder: item.driveSubfolder } });
      }
      openMultimodalInspector(id);
    });
  });

  stage.querySelectorAll('[data-card-dl-btn]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = DATA.spaceItems.find((x) => x.id === b.dataset.cardDlBtn);
      if (!item) return;
      if ((item.formats || []).length > 1) togglePopover('dlPop_' + item.id);
      else downloadArtifactLocal(item);
    });
  });
  stage.querySelectorAll('[data-card-dl-fmt]').forEach((b) => {
    b.addEventListener('click', () => {
      const [id, fmt] = b.dataset.cardDlFmt.split(':');
      const item = DATA.spaceItems.find((x) => x.id === id);
      closeAllPopovers();
      if (item) downloadArtifactLocal(item, fmt);
    });
  });
  stage.querySelectorAll('[data-card-push-btn]').forEach((b) => {
    b.addEventListener('click', (e) => { e.stopPropagation(); togglePopover('pushPop_' + b.dataset.cardPushBtn); });
  });
  stage.querySelectorAll('[data-card-push]').forEach((b) => {
    b.addEventListener('click', () => {
      const [id, target] = b.dataset.cardPush.split(':');
      const item = DATA.spaceItems.find((x) => x.id === id);
      closeAllPopovers();
      if (item) pushArtifactToStudio(item, target);
    });
  });

  bindPagination(stage, 'space', (p) => { state.spacePage = p; render(); }, (s) => { state.spacePageSize = s; state.spacePage = 1; render(); });
};
