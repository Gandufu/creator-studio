window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

window.CS.views.renderPrevisStudio = function renderPrevisStudio() {
  const { state } = window.CS;
  const wrap = (inner) => window.CS.views.wrapStudioWorkspace('白模预演', inner);

  const scenes = {
    dawn: { label: '人像逆光构图', img: 'assets/dawn.png', prompt: '35mm cinematic portrait on wet mountain ridge, cool cyan rim backlight, soft mist, realistic skin texture' },
    rain: { label: '雨夜面料微距', img: 'assets/rain.png', prompt: 'Macro waterproof hardshell jacket in heavy neon rain, sharp directional key light, sparkling droplets' },
    pose: { label: '低机位登山姿态', img: 'assets/pose.png', prompt: 'Low-angle hero hiker climbing rocky ridge, volumetric golden key light, dramatic atmospheric depth' },
  };
  const sc = scenes[state.previsScene] || scenes.dawn;
  const pass = state.studioPrevisPass || 'depth';
  const scale = (state.studioPrevisFov / 35).toFixed(2);
  const pitch = state.previsPitch ?? -8;
  const intensity = state.previsLightIntensity ?? 100;
  const depthW = state.previsDepthWeight ?? 85;
  const kreaStr = state.previsKreaStrength ?? 68;
  const styleKey = state.previsStyle || 'cinema';
  const compareMode = state.previsCompareMode || 'split';
  const curtainPos = state.previsCurtainPos ?? 50;

  // Pixel-aligned 3D pass shader applied to the EXACT SAME SUBJECT (zero mismatched images!)
  const passStyle = pass === 'depth'
    ? 'filter:grayscale(1) contrast(2.3) brightness(0.92);'
    : pass === 'normal'
      ? 'filter:hue-rotate(205deg) saturate(3.6) contrast(1.35) brightness(0.95);'
      : pass === 'wire'
        ? 'filter:grayscale(1) contrast(2.8) brightness(0.62);'
        : 'filter:grayscale(1) contrast(1.08) brightness(1.06);';

  const styleFilters = {
    cinema: `contrast(${(1.02 + kreaStr / 450).toFixed(2)}) saturate(${(1.05 + kreaStr / 220).toFixed(2)}) brightness(${(0.84 + intensity / 420).toFixed(2)})`,
    studio: `contrast(1.06) saturate(0.96) brightness(${(0.9 + intensity / 380).toFixed(2)})`,
    cyber: `hue-rotate(-14deg) saturate(${(1.35 + kreaStr / 200).toFixed(2)}) contrast(1.16) brightness(${(0.82 + intensity / 450).toFixed(2)})`,
    clay: `grayscale(0.75) sepia(0.22) contrast(1.12) brightness(${(0.88 + intensity / 420).toFixed(2)})`,
  };
  const aiFilter = styleFilters[styleKey] || styleFilters.cinema;

  const light = state.studioPrevisLight || 'rim';
  const lights = [
    { id: 'key', label: '主光 Key', temp: '4200K', x: 185, y: 155, color: '#f59e0b' },
    { id: 'rim', label: '轮廓光 Rim', temp: '6800K', x: 75, y: 58, color: '#38bdf8' },
    { id: 'fill', label: '补光 Fill', temp: '5500K', x: 64, y: 175, color: '#a5b4fc' },
  ];
  const activeLight = lights.find((l) => l.id === light) || lights[1];
  const glowHex = Math.round(Math.min(165, Math.max(24, intensity * 0.68))).toString(16).padStart(2, '0');
  const tiltTransform = `perspective(760px) rotateX(${(pitch * 0.32).toFixed(1)}deg) scale(${scale})`;

  const wireOverlay = pass === 'wire' || pass === 'clay'
    ? `<div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(109,148,255,0.22) 1px,transparent 1px),linear-gradient(90deg,rgba(109,148,255,0.22) 1px,transparent 1px);background-size:28px 28px;opacity:${pass === 'wire' ? 0.8 : 0.28};"></div>`
    : '';
  const lightOverlay = `<div style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at ${activeLight.x / 2.6}% ${activeLight.y / 2.4}%, ${activeLight.color}${glowHex} 0%, transparent 62%);"></div>`;

  return wrap(`<section class="previs-viewport" style="flex:1;display:flex;flex-direction:column;">
    <!-- Top Camera & Pass Toolbar -->
    <div class="previs-hud-bar">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
          ${Object.entries(scenes).map(([k, v]) =>
            `<button class="${state.previsScene === k ? 'active' : ''}" data-pscene="${k}" style="${state.previsScene === k ? '' : 'color:#cbd5e1;'}">${v.label}</button>`
          ).join('')}
        </div>
        <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
          ${[['clay', '灰泥 Clay'], ['wire', '线框 Wire'], ['depth', '深度 Depth'], ['normal', '法线 Normal']].map(([k, lbl]) =>
            `<button class="${pass === k ? 'active' : ''}" data-ppass="${k}" style="${pass === k ? '' : 'color:#cbd5e1;'}">${lbl}</button>`
          ).join('')}
        </div>
        <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
          ${[24, 35, 50, 85].map((f) => `<button class="${state.studioPrevisFov === f ? 'active' : ''}" data-pfov="${f}" style="${state.studioPrevisFov === f ? '' : 'color:#cbd5e1;'}">${f}mm</button>`).join('')}
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;">
        <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
          <button class="${compareMode === 'split' ? 'active' : ''}" data-pcmode="split" style="${compareMode === 'split' ? '' : 'color:#cbd5e1;'}">◫ 左右对照</button>
          <button class="${compareMode === 'curtain' ? 'active' : ''}" data-pcmode="curtain" style="${compareMode === 'curtain' ? '' : 'color:#cbd5e1;'}">⇄ 卷帘透视</button>
        </div>
        <button class="btn btn-primary btn-sm" id="sendPrevisToStudio">锁定深度图 → 送入角色合成</button>
      </div>
    </div>

    <!-- Main Pixel-Aligned Viewport + Right Set.a.light 3D Floorplan & ControlNet Rig -->
    <div class="previs-stage" style="flex:1;padding:14px 232px 14px 16px;align-items:stretch;">
      <div class="previs-floor-grid"></div>

      ${compareMode === 'curtain' ? `
        <div class="curtain-wrap" style="width:min(680px,100%);height:100%;max-height:480px;aspect-ratio:auto;align-self:center;z-index:3;">
          <img src="${sc.img}" alt="Krea 实时渲染" style="width:100%;height:100%;object-fit:cover;transform:${tiltTransform};filter:${aiFilter};">
          ${lightOverlay}
          <div class="curtain-top" id="previsCurtainTop" style="clip-path:inset(0 ${100 - curtainPos}% 0 0);">
            <img src="${sc.img}" alt="3D 通道" style="width:100%;height:100%;object-fit:cover;transform:${tiltTransform};${passStyle}">
            ${wireOverlay}
          </div>
          <div class="curtain-line" id="previsCurtainLine" style="left:${curtainPos}%;"></div>
          <div class="curtain-knob" id="previsCurtainKnob" style="left:${curtainPos}%;">⇄</div>
          <span class="curtain-label" style="left:12px;">3D ${pass.toUpperCase()} 通道 · 同构图对齐</span>
          <span class="curtain-label" style="right:12px;background:rgba(40,87,235,0.88);">⚡ Krea 实时渲染 · ${activeLight.temp}</span>
          <input class="curtain-range" id="previsCurtainRange" type="range" min="8" max="92" value="${curtainPos}" aria-label="拖动对比 3D 通道与 Krea 实时渲染">
        </div>
      ` : `
        <div class="krea-split-grid" style="width:100%;height:100%;max-height:480px;align-self:center;">
          <div class="krea-pane" style="height:100%;">
            <span class="krea-pane-tag">3D ${pass.toUpperCase()} Pass · 100% 同构图</span>
            <img src="${sc.img}" alt="3D 通道视口" style="width:100%;height:100%;object-fit:cover;display:block;transform:${tiltTransform};transition:transform 0.16s,filter 0.18s;${passStyle}">
            ${wireOverlay}
            ${lightOverlay}
            <div class="krea-pane-foot" style="white-space:nowrap;"><span>CAM-01 · ${state.studioPrevisFov}mm · Pitch ${pitch}°</span><span>16-bit Pass</span></div>
          </div>
          <div class="krea-pane" style="height:100%;">
            <span class="krea-pane-tag" style="background:rgba(40,87,235,0.88);">⚡ Krea Realtime · ${activeLight.label.split(' ')[0]} ${activeLight.temp}</span>
            <img src="${sc.img}" alt="Krea 实时渲染" style="width:100%;height:100%;object-fit:cover;display:block;transform:${tiltTransform};filter:${aiFilter};transition:transform 0.16s,filter 0.2s;">
            ${lightOverlay}
            <div class="krea-pane-foot" style="white-space:nowrap;"><span>Depth ${(depthW / 100).toFixed(2)} · AI Str ${(kreaStr / 100).toFixed(2)}</span><span>Live 140ms</span></div>
          </div>
        </div>
      `}

      <!-- Right: Set.a.light 3D Overhead Studio Floorplan + Optical & ControlNet Rig -->
      <div class="previs-rig-hud">
        <div class="previs-hud-card">
          <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;display:flex;justify-content:space-between;white-space:nowrap;"><span>俯视布光雷达</span><span style="color:${activeLight.color};font-weight:600;">${activeLight.label.split(' ')[0]} · ${activeLight.temp}</span></div>
          <svg viewBox="0 0 260 185" style="width:100%;height:auto;display:block;">
            <circle cx="130" cy="92" r="72" fill="none" stroke="rgba(255,255,255,0.16)" stroke-dasharray="4 4"/>
            <path d="M130 176 L94 106 L166 106 Z" fill="rgba(109,148,255,0.18)" stroke="#6d94ff" stroke-width="1.4"/>
            <circle cx="130" cy="92" r="12" fill="#181b22" stroke="#fff" stroke-width="2"/>
            <line x1="${activeLight.x}" y1="${activeLight.y - 10}" x2="130" y2="92" stroke="${activeLight.color}" stroke-width="2.5" stroke-dasharray="4 3"/>
            ${lights.map((l) => `<circle data-plight="${l.id}" cx="${l.x}" cy="${l.y - 10}" r="${light === l.id ? 13 : 9.5}" fill="${l.color}" opacity="${light === l.id ? 1 : 0.48}" stroke="#fff" stroke-width="2" style="cursor:pointer;"/>`).join('')}
          </svg>
          <div style="display:flex;gap:4px;margin-top:5px;">
            ${lights.map((l) => `<button data-plight="${l.id}" style="flex:1;height:22px;border-radius:5px;font-size:10.5px;border:1px solid ${light === l.id ? l.color : 'rgba(255,255,255,0.12)'};background:${light === l.id ? l.color + '28' : 'transparent'};color:${light === l.id ? '#fff' : '#94a3b8'};">${l.label.split(' ')[0]}</button>`).join('')}
          </div>
        </div>

        <div class="previs-hud-card">
          <div style="font-size:11px;font-weight:650;color:#fff;">光学与机位控制</div>
          <div class="hud-slider-row">
            <div style="display:flex;justify-content:space-between;"><span>光强 Intensity</span><span class="mono" style="color:#fff;">${intensity}%</span></div>
            <input type="range" id="previsIntensityRng" min="40" max="150" value="${intensity}">
          </div>
          <div class="hud-slider-row">
            <div style="display:flex;justify-content:space-between;"><span>俯仰角 Pitch</span><span class="mono" style="color:#fff;">${pitch}°</span></div>
            <input type="range" id="previsPitchRng" min="-18" max="18" value="${pitch}">
          </div>
        </div>

        <div class="previs-hud-card">
          <div style="font-size:11px;font-weight:650;color:#fff;">ControlNet 实时权重</div>
          <div class="hud-slider-row">
            <div style="display:flex;justify-content:space-between;"><span>Depth 深度锁</span><span class="mono" style="color:#6d94ff;">${(depthW / 100).toFixed(2)}</span></div>
            <input type="range" id="previsDepthRng" min="20" max="100" value="${depthW}">
          </div>
          <div class="hud-slider-row">
            <div style="display:flex;justify-content:space-between;"><span>AI Strength</span><span class="mono" style="color:#6d94ff;">${(kreaStr / 100).toFixed(2)}</span></div>
            <input type="range" id="previsKreaRng" min="20" max="100" value="${kreaStr}">
          </div>
        </div>
      </div>
    </div>

    <!-- Krea Signature Bottom Prompt + Style Pills + Enhance Dock -->
    <div class="krea-bottom-dock">
      <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:260px;">
        <span class="badge accent" style="flex-shrink:0;">Krea Prompt</span>
        <input class="input" style="flex:1;height:30px;background:rgba(255,255,255,0.06);border-color:rgba(255,255,255,0.14);color:#f8fafc;font-size:12px;" value="${sc.prompt}">
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <div class="seg" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.12);">
          ${[['cinema', '电影胶片'], ['studio', '写实棚拍'], ['cyber', '赛博雨夜'], ['clay', '暖陶白模']].map(([k, l]) =>
            `<button class="${styleKey === k ? 'active' : ''}" data-pstyle="${k}" style="${styleKey === k ? '' : 'color:#cbd5e1;'}">${l}</button>`
          ).join('')}
        </div>
        <button class="btn btn-secondary btn-sm" style="height:28px;background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.16);color:#fff;" onclick="CS.showToast('Krea Enhance 2K 精修已进入人工费用确认队列')">✨ Enhance 2K</button>
      </div>
    </div>
  </section>`);
};

window.CS.views.bindPrevisStudio = function bindPrevisStudio(stage) {
  const { $, state, render, go, showToast } = window.CS;
  stage.querySelectorAll('[data-pscene]').forEach((b) => b.addEventListener('click', () => { state.previsScene = b.dataset.pscene; render(); }));
  stage.querySelectorAll('[data-pstyle]').forEach((b) => b.addEventListener('click', () => { state.previsStyle = b.dataset.pstyle; render(); }));
  stage.querySelectorAll('[data-pcmode]').forEach((b) => b.addEventListener('click', () => { state.previsCompareMode = b.dataset.pcmode; render(); }));
  stage.querySelectorAll('[data-ppass]').forEach((b) => b.addEventListener('click', () => { state.studioPrevisPass = b.dataset.ppass; render(); }));
  stage.querySelectorAll('[data-pfov]').forEach((b) => b.addEventListener('click', () => { state.studioPrevisFov = Number(b.dataset.pfov); render(); }));
  stage.querySelectorAll('[data-plight]').forEach((b) => b.addEventListener('click', () => { state.studioPrevisLight = b.dataset.plight; render(); }));
  const pcRange = $('previsCurtainRange');
  if (pcRange) {
    pcRange.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      state.previsCurtainPos = v;
      const top = $('previsCurtainTop'), line = $('previsCurtainLine'), knob = $('previsCurtainKnob');
      if (top) top.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
      if (line) line.style.left = `${v}%`;
      if (knob) knob.style.left = `${v}%`;
    });
  }
  const sendBtn = $('sendPrevisToStudio');
  if (sendBtn) {
    sendBtn.addEventListener('click', () => {
      const imgMap = { dawn: 'assets/dawn.png', rain: 'assets/fabric.png', pose: 'assets/pose.png' };
      state.imgSlots.mannequin = {
        id: 'previs_depth_' + Date.now(),
        title: `3D 预演 (${state.studioPrevisFov}mm · ${state.studioPrevisPass.toUpperCase()})`,
        img: imgMap[state.previsScene] || 'assets/pose.png',
        locked: true,
        enabled: true,
        viewAngle: '斜侧面',
        channel: state.studioPrevisPass === 'depth' ? '深度图' : '素体白模',
      };
      if (typeof window.CS.composeImageRecipePrompt === 'function') window.CS.composeImageRecipePrompt(true);
      state.activeProposalBanner = `3D 布光预演 (${state.studioPrevisFov}mm · ${state.studioPrevisPass.toUpperCase()})`;
      go({ mode: 'main', route: 'studio-image' });
      showToast('已将 3D 预演通道载入姿势/白模槽并重排图序');
    });
  }
};
