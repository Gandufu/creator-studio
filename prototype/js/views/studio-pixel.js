window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

/* === True Crisp Pixel-Art RPG Character Engine (Grid-Aligned Rects + 8 Directions + 2D Skeleton Rig + Hitbox) === */
const PX_PALETTES = {
  knight: {
    name: '骑士钴蓝 (AAP-16)',
    outline: '#10141f',
    skin: '#f2c9a0', skinS: '#d99e73',
    hair: '#2a2f45', hairH: '#4a5578',
    armor: '#3b4a6b', armorH: '#6b7fa8', armorS: '#1f283d',
    cloak: '#2857eb', cloakS: '#1a389e', cloakH: '#5b82ff',
    gold: '#f59e0b', blade: '#e2e8f0', bladeS: '#94a3b8', slash: '#60a5fa',
    swatches: ['#10141f', '#2857eb', '#3b4a6b', '#f59e0b', '#e2e8f0', '#f2c9a0'],
  },
  cyber: {
    name: '赛博霓虹 (Neon-16)',
    outline: '#090912',
    skin: '#f8d5c2', skinS: '#d9a48c',
    hair: '#ec4899', hairH: '#f472b6',
    armor: '#1e1b2e', armorH: '#3f3861', armorS: '#110f1c',
    cloak: '#06b6d4', cloakS: '#0e7490', cloakH: '#67e8f9',
    gold: '#f43f5e', blade: '#22d3ee', bladeS: '#0891b2', slash: '#ec4899',
    swatches: ['#090912', '#ec4899', '#06b6d4', '#1e1b2e', '#22d3ee', '#f43f5e'],
  },
  dungeon: {
    name: '地牢绯红 (Dark-16)',
    outline: '#170a0a',
    skin: '#eec4a1', skinS: '#c7936c',
    hair: '#3d1c14', hairH: '#6b3224',
    armor: '#4a2525', armorH: '#7a3e3e', armorS: '#291212',
    cloak: '#dc2626', cloakS: '#991b1b', cloakH: '#f87171',
    gold: '#fbbf24', blade: '#fde68a', bladeS: '#d97706', slash: '#fb923c',
    swatches: ['#170a0a', '#dc2626', '#4a2525', '#fbbf24', '#fde68a', '#eec4a1'],
  },
};

function pxRect(x, y, w, h, fill) {
  return `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" fill="${fill}"/>`;
}

window.CS.views.renderPixelHeroSvg = function renderPixelHeroSvg(opts = {}) {
  const {
    dir = 'S', // 'S' | 'SW' | 'W' | 'NW' | 'N' | 'NE' | 'E' | 'SE'
    act = '奔跑', // '待机' | '奔跑' | '攻击'
    frameIdx = 0,
    palette = 'knight',
    outline = 'black', // 'black' | 'tinted' | 'none'
    layers = { weapon: true, cloak: true, body: true, shadow: true },
    opacity = 1,
    tint = null,
    size = 160,
    hitbox = false,
    skeleton = false,
    bonePose = 'default',
  } = opts;

  const p = PX_PALETTES[palette] || PX_PALETTES.knight;
  const col = (c) => tint || c;
  const ol = outline === 'none' ? 'none' : col(outline === 'tinted' ? p.armorS : p.outline);

  // Map Chinese directions to compass if needed
  const dirMap = { 下向: 'S', 左向: 'W', 右向: 'E', 上向: 'N' };
  const d = dirMap[dir] || dir;
  const flipX = d === 'W' || d === 'SW' || d === 'NW';
  const isBack = d === 'N' || d === 'NW' || d === 'NE';
  const isSide = d === 'E' || d === 'W';

  const f = frameIdx % 8;
  const bobMap = act === '待机' ? [0, 0, -1, -1, 0, 0, 1, 0] : [0, -1, -2, -1, 0, -1, -2, -1];
  const legLMap = act === '奔跑' ? [-2, -3, -1, 1, 2, 3, 1, -1] : act === '攻击' ? [-1, -2, 2, 3, 2, 1, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0];
  const legRMap = legLMap.map((v) => -v);
  const cloakWave = [0, 1, 2, 1, 0, 1, 2, 1][f];
  const poseBias = bonePose === 'high' ? -1 : bonePose === 'low' ? 1 : 0;
  const bob = bobMap[f] + poseBias;
  const legL = legLMap[f];
  const legR = legRMap[f];
  const slashing = act === '攻击' && (f === 2 || f === 3 || f === 4);

  let px = '';

  // 1. Ground Shadow (crisp stepped pixel ellipse)
  if (layers.shadow) {
    const sh = tint || 'rgba(15,23,42,0.28)';
    px += pxRect(7, 21, 10, 2, sh) + pxRect(9, 20, 6, 1, sh);
  }

  // 2. Flowing Pixel Cloak (behind body except back view)
  if (layers.cloak && !isBack) {
    const cx = isSide ? 5 - cloakWave : 6;
    const cw = isSide ? 6 + cloakWave : 12;
    if (ol !== 'none') px += pxRect(cx - 1, 10 + bob, cw + 2, 9, ol);
    px += pxRect(cx, 11 + bob, cw, 7, col(p.cloakS));
    px += pxRect(cx + 1, 11 + bob, Math.max(2, cw - 2), 5, col(p.cloak));
    px += pxRect(cx + 1, 11 + bob, 2, 3, col(p.cloakH));
  }

  // 3. Body, Armor, Boots, Head & Hair
  if (layers.body) {
    // Boots / Legs
    const lx = 9 + Math.round(legL * 0.6);
    const rx = 13 + Math.round(legR * 0.6);
    if (ol !== 'none') {
      px += pxRect(lx - 1, 17 + bob, 4, 5, ol);
      px += pxRect(rx - 1, 17 + bob, 4, 5, ol);
    }
    px += pxRect(lx, 17 + bob, 2, 4, col(p.armorS));
    px += pxRect(lx, 20 + bob, 3, 1, col(p.armor));
    px += pxRect(rx, 17 + bob, 2, 4, col(p.armor));
    px += pxRect(rx, 20 + bob, 3, 1, col(p.armorH));

    // Armored Torso & Pauldrons
    const tw = isSide ? 6 : 8;
    const tx = isSide ? 9 : 8;
    if (ol !== 'none') px += pxRect(tx - 1, 10 + bob, tw + 2, 8, ol);
    px += pxRect(tx, 11 + bob, tw, 6, col(p.armor));
    px += pxRect(tx + 1, 11 + bob, Math.max(2, tw - 3), 2, col(p.armorH));
    px += pxRect(tx, 15 + bob, tw, 1, col(p.gold)); // Belt
    px += pxRect(tx + Math.floor(tw / 2) - 1, 15 + bob, 2, 1, col(p.cloakH)); // Buckle
    // Pauldrons
    px += pxRect(tx - 1, 11 + bob, 2, 3, col(p.armorH));
    px += pxRect(tx + tw - 1, 11 + bob, 2, 3, col(p.armorS));

    // Head & Pixel Helmet/Hair
    if (ol !== 'none') px += pxRect(7, 2 + bob, 10, 9, ol);
    px += pxRect(8, 3 + bob, 8, 7, col(p.skin));
    px += pxRect(8, 8 + bob, 8, 2, col(p.skinS));
    // Hair / Crown
    px += pxRect(8, 3 + bob, 8, 3, col(p.hair));
    px += pxRect(9, 3 + bob, 5, 1, col(p.hairH));
    px += pxRect(8, 5 + bob, 2, 3, col(p.hair));
    if (!isSide) px += pxRect(14, 5 + bob, 2, 2, col(p.hair));
    // Eyes (front / diagonal / side)
    if (!isBack) {
      if (isSide) {
        px += pxRect(14, 6 + bob, 1, 2, col(p.outline));
      } else {
        px += pxRect(10, 6 + bob, 1, 2, col(p.outline));
        px += pxRect(13, 6 + bob, 1, 2, col(p.outline));
      }
    } else {
      // Back of hair covers head
      px += pxRect(8, 4 + bob, 8, 5, col(p.hair));
      px += pxRect(9, 4 + bob, 6, 2, col(p.hairH));
    }
  }

  // Back view cloak overlays back of torso cleanly
  if (layers.cloak && isBack) {
    if (ol !== 'none') px += pxRect(6, 10 + bob, 12, 10, ol);
    px += pxRect(7, 11 + bob, 10, 8, col(p.cloak));
    px += pxRect(8, 11 + bob, 4, 6, col(p.cloakH));
    px += pxRect(13, 12 + bob, 4, 7, col(p.cloakS));
  }

  // 4. Pixel Broadsword & Slash Arc
  if (layers.weapon) {
    if (slashing) {
      // Horizontal / forward slash blade
      if (ol !== 'none') px += pxRect(15, 11 + bob, 8, 3, ol);
      px += pxRect(15, 12 + bob, 7, 1, col(p.blade));
      px += pxRect(14, 11 + bob, 2, 3, col(p.gold));
      // Pixel slash arc!
      px += pxRect(18, 5 + bob, 2, 2, col(p.slash));
      px += pxRect(20, 7 + bob, 2, 3, col(p.slash));
      px += pxRect(21, 10 + bob, 2, 4, col(p.slash));
      px += pxRect(19, 14 + bob, 2, 2, col(p.slash));
    } else {
      const sy = act === '奔跑' ? (f % 2 ? 7 : 8) : 7;
      if (ol !== 'none') px += pxRect(16, sy + bob, 3, 9, ol);
      px += pxRect(17, sy + 1 + bob, 1, 6, col(p.blade));
      px += pxRect(18, sy + 2 + bob, 1, 4, col(p.bladeS));
      px += pxRect(16, sy + 6 + bob, 3, 1, col(p.gold));
    }
  }

  // 5. PixelLab 2D Skeleton Bone Rig Overlay
  const skelMarkup = skeleton && !tint ? `
    <g stroke="#22d3ee" stroke-width="0.65" fill="#0ea5e9">
      <line x1="12" y1="${6 + bob}" x2="12" y2="${14 + bob}"/>
      <line x1="12" y1="${11 + bob}" x2="${slashing ? 20 : 17}" y2="${slashing ? 12 + bob : 13 + bob}"/>
      <line x1="12" y1="${14 + bob}" x2="${10 + legL * 0.5}" y2="${20 + bob}"/>
      <line x1="12" y1="${14 + bob}" x2="${14 + legR * 0.5}" y2="${20 + bob}"/>
      <circle cx="12" cy="${6 + bob}" r="1.1" fill="#fff" stroke="#0284c7" stroke-width="0.5"/>
      <circle cx="12" cy="${11 + bob}" r="0.95" fill="#fff" stroke="#0284c7" stroke-width="0.5"/>
      <circle cx="12" cy="${14 + bob}" r="0.95" fill="#fff" stroke="#0284c7" stroke-width="0.5"/>
      <circle cx="${slashing ? 20 : 17}" cy="${slashing ? 12 + bob : 13 + bob}" r="1.05" fill="#fde047" stroke="#ca8a04" stroke-width="0.5"/>
      <circle cx="${10 + legL * 0.5}" cy="${20 + bob}" r="0.9" fill="#4ade80" stroke="#15803d" stroke-width="0.5"/>
      <circle cx="${14 + legR * 0.5}" cy="${20 + bob}" r="0.9" fill="#4ade80" stroke="#15803d" stroke-width="0.5"/>
    </g>
  ` : '';

  // 6. Godot Hitbox / Hurtbox Overlay
  const boxMarkup = hitbox && !tint ? `
    <rect x="7.5" y="18.5" width="9" height="4" fill="rgba(34,197,94,0.18)" stroke="#22c55e" stroke-width="0.45" stroke-dasharray="1 0.7"/>
    ${slashing ? '<rect x="15" y="5" width="8.5" height="12" fill="rgba(249,115,22,0.2)" stroke="#f97316" stroke-width="0.45" stroke-dasharray="1 0.7"/>' : ''}
  ` : '';

  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" shape-rendering="crispEdges" style="opacity:${opacity};display:block;">
    <g ${flipX ? 'transform="translate(24,0) scale(-1,1)"' : ''}>
      ${px}
      ${boxMarkup}
      ${skelMarkup}
    </g>
  </svg>`;
};

function renderWangTilePreview(heroSvg) {
  return `<div style="position:relative;height:132px;border-radius:10px;overflow:hidden;border:1px solid var(--border-default);background:#2d5a3c;">
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%;" shape-rendering="crispEdges">
      <!-- Procedural Wang Tileset: Grass + Cobblestone 45-deg Path + Water Edge -->
      <rect width="160" height="100" fill="#356845"/>
      <rect x="0" y="0" width="32" height="32" fill="#3d754f"/>
      <rect x="64" y="0" width="32" height="32" fill="#3d754f"/>
      <rect x="128" y="32" width="32" height="32" fill="#2f5e3e"/>
      <rect x="0" y="64" width="32" height="36" fill="#2c593a"/>
      <!-- Cobblestone Wang Path -->
      <rect x="28" y="36" width="104" height="30" fill="#8b7d6b"/>
      <rect x="32" y="40" width="96" height="22" fill="#a89882"/>
      <rect x="38" y="44" width="14" height="6" fill="#bfb09a"/>
      <rect x="62" y="50" width="16" height="6" fill="#bfb09a"/>
      <rect x="92" y="43" width="18" height="6" fill="#bfb09a"/>
      <rect x="116" y="52" width="10" height="5" fill="#938470"/>
      <!-- Pixel Water Corner Tile -->
      <rect x="124" y="0" width="36" height="26" fill="#2563eb"/>
      <rect x="128" y="4" width="12" height="3" fill="#60a5fa"/>
      <rect x="142" y="14" width="14" height="3" fill="#60a5fa"/>
      <!-- Tiny Grass Tufts -->
      <rect x="12" y="18" width="4" height="4" fill="#529466"/>
      <rect x="14" y="78" width="4" height="4" fill="#529466"/>
      <rect x="112" y="80" width="4" height="4" fill="#529466"/>
    </svg>
    <div style="position:relative;z-index:2;height:100%;display:grid;place-items:center;">${heroSvg}</div>
    <span style="position:absolute;bottom:5px;left:7px;padding:2px 6px;border-radius:4px;background:rgba(15,23,42,0.72);color:#e2e8f0;font:9.5px var(--font-mono);z-index:3;">Wang Tile · 32px Grass+Stone</span>
  </div>`;
}

window.CS.views.renderPixelStudio = function renderPixelStudio(mode) {
  const { state } = window.CS;
  const wrap = (inner) => window.CS.views.wrapStudioWorkspace(mode, inner);
  const pal = state.spritePalette || 'knight';
  const palObj = PX_PALETTES[pal] || PX_PALETTES.knight;
  const dirs8 = [
    ['S', '正南 S'], ['SW', '西南 SW'], ['W', '正西 W'], ['NW', '西北 NW'],
    ['N', '正北 N'], ['NE', '东北 NE'], ['E', '正东 E'], ['SE', '东南 SE'],
  ];
  const dirsShow = state.pixelDirsCount === 4 ? [dirs8[0], dirs8[2], dirs8[6], dirs8[4]] : dirs8;

  // =========================================================================
  // STAGE 1: PixelLab Character Creator + 4/8-Direction Rotations (游戏·角色)
  // =========================================================================
  if (mode === '游戏·角色') {
    const selDir = state.pixelSelectedDir || 'S';
    return wrap(`<div class="px-layout">
      <!-- Left: PixelLab Generation & Style Constraints (ZERO Photography Fields!) -->
      <aside class="px-left">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <b style="font-size:13.5px;">PixelLab 像素角色设定</b>
          <span class="badge accent">${state.pixelSize}×${state.pixelSize}</span>
        </div>

        <div class="field" style="margin:0;">
          <label>角色像素描述（Pixel Prompt）</label>
          <textarea class="textarea" rows="3" style="width:100%;font-size:12px;">forest knight RPG hero, cobalt cloak, iron pauldrons, pixel broadsword, crisp 1px dark outline, top-down 3/4 view</textarea>
        </div>

        <div style="display:grid;gap:6px;">
          <label style="font-size:11.5px;font-weight:600;color:var(--text-secondary);">游戏视角（Viewpoint）</label>
          <div class="seg" style="width:100%;">
            ${[['topdown', '3/4 俯视'], ['side', '横版卷轴'], ['iso', '2.5D 等距']].map(([k, l]) =>
              `<button class="${state.pixelViewpoint === k ? 'active' : ''}" data-pxvp="${k}" style="flex:1;">${l}</button>`
            ).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label style="font-size:11.5px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:5px;">画布规格</label>
            <div class="seg" style="width:100%;">
              ${[32, 64, 128].map((s) => `<button class="${state.pixelSize === s ? 'active' : ''}" data-pxsize="${s}" style="flex:1;padding:0 4px;">${s}</button>`).join('')}
            </div>
          </div>
          <div>
            <label style="font-size:11.5px;font-weight:600;color:var(--text-secondary);display:block;margin-bottom:5px;">旋转方向数</label>
            <div class="seg" style="width:100%;">
              ${[4, 8].map((n) => `<button class="${state.pixelDirsCount === n ? 'active' : ''}" data-pxdirs="${n}" style="flex:1;">${n} 向</button>`).join('')}
            </div>
          </div>
        </div>

        <div style="display:grid;gap:6px;">
          <label style="font-size:11.5px;font-weight:600;color:var(--text-secondary);">像素描边（Outline）</label>
          <div class="seg" style="width:100%;">
            ${[['black', '1px 纯黑'], ['tinted', '色板深色'], ['none', '无描边']].map(([k, l]) =>
              `<button class="${state.pixelOutline === k ? 'active' : ''}" data-pxol="${k}" style="flex:1;">${l}</button>`
            ).join('')}
          </div>
        </div>

        <div style="display:grid;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <label style="font-size:11.5px;font-weight:600;color:var(--text-secondary);">锁定索引色板（Palette Lock）</label>
            <span style="font-size:11px;color:var(--accent);font-weight:600;">${palObj.name.split(' ')[0]}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            ${[['knight', '骑士钴蓝', '#2857eb'], ['cyber', '赛博霓虹', '#ec4899'], ['dungeon', '地牢绯红', '#dc2626']].map(([k, l, c]) => `
              <button class="fs-mini-pill ${pal === k ? 'on' : ''}" data-spal="${k}" style="justify-content:center;gap:5px;height:28px;">
                <span style="width:9px;height:9px;border-radius:99px;background:${c};"></span>${l.slice(0, 2)}
              </button>
            `).join('')}
          </div>
          <div style="display:flex;gap:3px;">
            ${palObj.swatches.map((hex) => `<span title="${hex}" style="flex:1;height:14px;border-radius:4px;background:${hex};border:1px solid rgba(0,0,0,0.14);"></span>`).join('')}
          </div>
        </div>

        <button class="btn btn-primary" id="pxGenRotationsBtn" style="width:100%;height:38px;margin-top:auto;">✦ 生成 ${state.pixelDirsCount} 方向一致像素角色</button>
      </aside>

      <!-- Center: Multi-Angle 4/8-Direction Turntable Grid -->
      <section class="px-center">
        <div style="padding:10px 16px;border-bottom:1px solid var(--border-subtle);background:var(--bg-app);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <b style="font-size:13.5px;">多向正交旋转视图（${state.pixelDirsCount} Directions）</b>
            <span class="badge ok">100% 像素网格对齐</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <button class="fs-mini-pill ${state.pixelBrushMode ? 'on' : ''}" id="pxBrushBtn" style="height:26px;white-space:nowrap;">✎ 像素修补</button>
            <button class="btn btn-secondary btn-sm" style="height:26px;white-space:nowrap;" onclick="CS.showToast('已自动镜像对齐 W/E 与 SW/SE 对称方向')">⇄ 镜像校准</button>
          </div>
        </div>

        <div style="flex:1;padding:16px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;">
          <div class="px-dir-grid" style="${state.pixelDirsCount === 4 ? 'grid-template-columns:repeat(4,minmax(0,1fr));' : ''}">
            ${dirsShow.map(([code, lbl]) => `
              <button class="px-dir-card ${selDir === code ? 'active' : ''}" data-pxseldir="${code}">
                <div style="width:100%;aspect-ratio:1;border-radius:8px;background:repeating-conic-gradient(var(--bg-subtle) 0% 25%, var(--bg-app) 0% 50%) 50% / 14px 14px;display:grid;place-items:center;border:1px solid var(--border-subtle);">
                  ${window.CS.views.renderPixelHeroSvg({ dir: code, act: '待机', frameIdx: 0, palette: pal, outline: state.pixelOutline, size: 88 })}
                </div>
                <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                  <b style="font-size:12px;">${lbl}</b>
                  <span class="mono muted" style="font-size:10px;">${state.pixelSize}²</span>
                </div>
              </button>
            `).join('')}
          </div>

          <div class="card" style="margin:0;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="font-size:12px;color:var(--text-secondary);">
              <b style="color:var(--text-primary);">视角一致性检查：</b>全部 ${state.pixelDirsCount} 个方向共享同一套 <span class="mono">${palObj.name}</span> 索引色表与 <span class="mono">Pivot (${Math.round(state.pixelSize / 2)}, ${Math.round(state.pixelSize * 0.94)})</span> 脚底锚点，无混色杂边。
            </div>
            <button class="btn btn-primary btn-sm" style="flex-shrink:0;" id="pixelEnterAnimBtn">带此 ${state.pixelDirsCount} 向角色进入骨骼动画 →</button>
          </div>
        </div>
      </section>

      <!-- Right: Zoomed Pixel Inspector + Wang Tileset Readability Test -->
      <aside class="px-right">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="font-size:12.5px;">单向精修检视 · ${selDir}</b>
          <span class="mono muted" style="font-size:11px;">400%</span>
        </div>
        <div class="sprite-checker-box show-grid" style="width:100%;aspect-ratio:1;height:auto;cursor:${state.pixelBrushMode ? 'crosshair' : 'default'};" onclick="${state.pixelBrushMode ? "CS.showToast('已用当前锁色板修补像素点 (12, 8)')" : ''}">
          ${window.CS.views.renderPixelHeroSvg({ dir: selDir, act: '待机', frameIdx: 0, palette: pal, outline: state.pixelOutline, size: 170 })}
        </div>

        <div style="display:grid;gap:6px;">
          <b style="font-size:12.5px;">Wang Tileset 实景可读性</b>
          ${renderWangTilePreview(window.CS.views.renderPixelHeroSvg({ dir: selDir, act: '待机', frameIdx: 0, palette: pal, outline: state.pixelOutline, size: 74 }))}
        </div>

        <div style="margin-top:auto;padding:10px;border-radius:9px;background:var(--bg-subtle);font-size:11.5px;display:grid;gap:4px;">
          <div style="display:flex;justify-content:space-between;"><span class="muted">色板严格约束</span><b style="color:var(--status-ok);">16 / 16 色</b></div>
          <div style="display:flex;justify-content:space-between;"><span class="muted">透明背景 Alpha</span><b style="color:var(--status-ok);">零杂边</b></div>
          <div style="display:flex;justify-content:space-between;"><span class="muted">下游衔接</span><b>骨骼动画舞台</b></div>
        </div>
      </aside>
    </div>`);
  }

  // =========================================================================
  // STAGE 2: PixelLab 2D Skeleton Animation + Aseprite Dope Sheet + Godot (游戏·动画)
  // =========================================================================
  const dirs = ['下向', '左向', '右向', '上向'];
  const acts = ['待机', '奔跑', '攻击'];
  const curF = state.studioSpriteFrame;
  const prevF = (curF + 7) % 8;
  const nextF = (curF + 1) % 8;
  const layers = state.spriteLayers;
  const layerList = [['weapon', '武器'], ['cloak', '斗篷'], ['body', '身体'], ['shadow', '阴影']];
  const fps = state.spriteFps || 12;
  const hasSlashBox = state.studioSpriteAct === '攻击' && (curF === 2 || curF === 3 || curF === 4);

  return wrap(`<div class="sprite-studio-layout">
      <section class="sprite-center">
        <div style="padding:7px 14px;border-bottom:1px solid var(--border-subtle);background:var(--bg-app);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="seg">${dirs.map((d) => `<button class="${state.studioSpriteDir === d ? 'active' : ''}" data-sdir="${d}">${d}</button>`).join('')}</div>
            <div class="seg">${acts.map((a) => `<button class="${state.studioSpriteAct === a ? 'active' : ''}" data-sact="${a}">${a}</button>`).join('')}</div>
            ${layerList.map(([k, lbl]) => `<button class="fs-mini-pill ${layers[k] ? 'on' : ''}" data-slayer="${k}" style="height:26px;font-size:11.5px;">${layers[k] ? '👁' : '✕'} ${lbl}</button>`).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div style="display:inline-flex;align-items:center;gap:5px;padding-right:4px;" title="切换锁色板同步全图集">
              ${[['knight', '#2857eb'], ['cyber', '#ec4899'], ['dungeon', '#dc2626']].map(([k, col]) =>
                `<button class="swatch-dot ${pal === k ? 'active' : ''}" data-spal="${k}" style="background:${col};"></button>`
              ).join('')}
            </div>
            <button class="fs-mini-pill ${state.pixelSkeletonOn ? 'on' : ''}" id="toggleSkelBtn" style="height:26px;">🦴 2D 骨骼</button>
            <button class="fs-mini-pill ${state.spriteHitbox ? 'on' : ''}" id="toggleHitboxBtn" style="height:26px;">▢ 碰撞盒</button>
            <button class="fs-mini-pill ${state.spriteOnionSkin ? 'on' : ''}" id="toggleOnionBtn" style="height:26px;">🧅 洋葱皮</button>
            <button class="btn btn-primary btn-sm" id="spritePlayBtn" style="height:26px;">${state.studioSpritePlaying ? '⏸ 暂停' : `▶ ${fps}fps`}</button>
            <button class="btn btn-secondary btn-sm" id="openGodotCodeBtn" style="height:26px;">Godot .tres</button>
          </div>
        </div>

        <div class="sprite-stage-grid" style="grid-template-columns:clamp(260px,20vw,320px) minmax(0,1fr) clamp(240px,18vw,300px);">
          <!-- Left: Wang Tileset Real World Test + Skeleton Rig Pose Controls -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="sprite-hud-card">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <b>实机 Wang 地图试跑</b>
                <span class="mono muted" style="font-size:10.5px;">1:1</span>
              </div>
              ${renderWangTilePreview(window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: curF, palette: pal, outline: state.pixelOutline, layers, size: 78 }))}
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-muted);">
                <span>骨骼重心</span>
                <div class="seg" style="height:24px;">
                  ${[['high', '高抬'], ['default', '标准'], ['low', '低姿']].map(([k, l]) => `<button class="${state.pixelBonePose === k ? 'active' : ''}" data-pxbone="${k}" style="height:20px;padding:0 6px;font-size:10.5px;">${l}</button>`).join('')}
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-muted);">
                <span>帧率</span>
                <div class="seg" style="height:24px;">
                  ${[6, 12, 24].map((v) => `<button class="${fps === v ? 'active' : ''}" data-sfps="${v}" style="height:20px;padding:0 6px;font-size:10.5px;">${v}</button>`).join('')}
                </div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-secondary btn-sm" id="spritePrevBtn" style="flex:1;height:24px;font-size:11px;">◀ 上一帧</button>
                <button class="btn btn-secondary btn-sm" id="spriteNextBtn" style="flex:1;height:24px;font-size:11px;">下一帧 ▶</button>
              </div>
            </div>
          </div>

          <!-- Center: Crisp Pixel Art + Glowing Cyan 2D Bone Skeleton + Onion Skin + Hitbox -->
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;">
            <div class="sprite-checker-box ${state.spritePixelGrid ? 'show-grid' : ''}" id="spriteLiveBox" style="width:264px;height:264px;">
              <div style="position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(40,87,235,0.2);pointer-events:none;"></div>
              <div style="position:absolute;bottom:26px;left:0;right:0;height:1px;background:rgba(40,87,235,0.25);pointer-events:none;"></div>
              ${state.spriteOnionSkin ? `<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;">${window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: prevF, palette: pal, outline: 'none', layers, opacity: 0.24, tint: '#ef4444', size: 224 })}</div>` : ''}
              ${state.spriteOnionSkin ? `<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;">${window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: nextF, palette: pal, outline: 'none', layers, opacity: 0.24, tint: '#2857eb', size: 224 })}</div>` : ''}
              <div style="position:relative;z-index:2;">${window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: curF, palette: pal, outline: state.pixelOutline, layers, size: 224, hitbox: state.spriteHitbox, skeleton: state.pixelSkeletonOn, bonePose: state.pixelBonePose })}</div>
              <span title="脚底锚点 (64, 122)" style="position:absolute;bottom:21px;left:50%;transform:translateX(-50%);width:10px;height:10px;border-radius:99px;border:2px solid var(--accent);background:#fff;z-index:4;"></span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;font:11px var(--font-mono);color:var(--text-muted);">
              <span>F0${curF + 1}/F08 · ${state.pixelSize}×${state.pixelSize}</span>
              <span>Pivot (64,122)</span>
              <span>${state.pixelSkeletonOn ? '🦴 6 节点骨骼已绑定' : '纯像素预览'}</span>
              <button class="link-muted" id="togglePxGridBtn" style="font-size:11px;">${state.spritePixelGrid ? '关网格' : '开网格'}</button>
            </div>
          </div>

          <!-- Right: Atlas 4x2 + Engine Hitbox & Palette Lock -->
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="sprite-hud-card">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;">
                <b>Atlas 4×2 精灵图集</b>
                <span class="badge ${state.studioSpriteMissingFixed ? 'ok' : 'danger'}" style="height:18px;font-size:10px;">${state.studioSpriteMissingFixed ? '96/96' : '缺 F06'}</span>
              </div>
              <div class="sprite-atlas-grid" style="padding:4px;gap:3px;">
                ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                  const miss = i === 5 && state.studioSpriteDir === '右向' && state.studioSpriteAct === '奔跑' && !state.studioSpriteMissingFixed;
                  return `<div class="sprite-atlas-cell" style="${miss ? 'border:1px dashed var(--status-danger);color:var(--status-danger);font-size:9px;' : ''}">${miss ? '缺' : window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: i, palette: pal, outline: state.pixelOutline, layers, size: 32 })}</div>`;
                }).join('')}
              </div>
            </div>
            <div class="sprite-hud-card" style="font-size:11px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <b>碰撞盒与色板</b>
                <span style="color:var(--accent);font-weight:600;">${palObj.name.split(' ')[0]}</span>
              </div>
              <div style="display:flex;gap:3px;">
                ${palObj.swatches.map((hex) => `<span title="${hex}" style="flex:1;height:13px;border-radius:3px;background:${hex};border:1px solid rgba(0,0,0,0.12);"></span>`).join('')}
              </div>
              <div class="mono" style="font-size:10.5px;color:var(--text-secondary);display:grid;gap:2px;">
                <div><span style="color:#16a34a;">■</span> Hurtbox: 36,75 (28×14)</div>
                <div><span style="color:#ea580c;">■</span> Hitbox: ${hasSlashBox ? '56,20 (34×46) ⚡' : '非判定帧'}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="sprite-dopesheet">
        <div class="sprite-ds-bar">
          <b style="font-size:12.5px;">Aseprite 风格 Dope Sheet 帧轴（F01 – F08）</b>
          <span class="muted" style="font-size:12px;">骨骼动作模板实时驱动全 8 帧；点红框 #06 单帧像素补齐（其余 95 帧零变动）</span>
        </div>
        <div class="sprite-ds-frames">
          ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const miss = i === 5 && state.studioSpriteDir === '右向' && state.studioSpriteAct === '奔跑' && !state.studioSpriteMissingFixed;
            if (miss) {
              return `<button class="sprite-ds-cell missing" data-sframe="${i}" data-fix-frame="1">
                <b style="font-size:11.5px;">缺帧 #06</b>
                <span style="font-size:10.5px;">点击单帧补齐</span>
              </button>`;
            }
            return `<button class="sprite-ds-cell ${curF === i ? 'active' : ''}" data-sframe="${i}">
              ${window.CS.views.renderPixelHeroSvg({ dir: state.studioSpriteDir, act: state.studioSpriteAct, frameIdx: i, palette: pal, outline: state.pixelOutline, layers, size: 62 })}
              <span class="mono" style="font-size:10.5px;color:var(--text-muted);">F0${i + 1}</span>
            </button>`;
          }).join('')}
        </div>
      </section>
    </div>`);
};

window.CS.views.bindPixelStudio = function bindPixelStudio(stage) {
  const { $, state, render, showToast, openDialog } = window.CS;
  stage.querySelectorAll('[data-pxvp]').forEach((b) => b.addEventListener('click', () => { state.pixelViewpoint = b.dataset.pxvp; render(); }));
  stage.querySelectorAll('[data-pxsize]').forEach((b) => b.addEventListener('click', () => { state.pixelSize = Number(b.dataset.pxsize); render(); }));
  stage.querySelectorAll('[data-pxdirs]').forEach((b) => b.addEventListener('click', () => { state.pixelDirsCount = Number(b.dataset.pxdirs); render(); }));
  stage.querySelectorAll('[data-pxol]').forEach((b) => b.addEventListener('click', () => { state.pixelOutline = b.dataset.pxol; render(); }));
  stage.querySelectorAll('[data-pxseldir]').forEach((b) => b.addEventListener('click', () => { state.pixelSelectedDir = b.dataset.pxseldir; render(); }));
  stage.querySelectorAll('[data-pxbone]').forEach((b) => b.addEventListener('click', () => { state.pixelBonePose = b.dataset.pxbone; render(); }));
  const brushBtn = $('pxBrushBtn');
  if (brushBtn) brushBtn.addEventListener('click', () => { state.pixelBrushMode = !state.pixelBrushMode; showToast(state.pixelBrushMode ? '已开启单像素修补画笔（点击右侧放大舞台像素修补）' : '已退出像素修补'); render(); });
  const skelBtn = $('toggleSkelBtn');
  if (skelBtn) skelBtn.addEventListener('click', () => { state.pixelSkeletonOn = !state.pixelSkeletonOn; render(); });
  const genBtn = $('pxGenRotationsBtn');
  if (genBtn) {
    genBtn.addEventListener('click', () => {
      openDialog({
        title: `确认生成 ${state.pixelDirsCount} 方向一致像素角色？`,
        body: `<p style="font-size:13px;color:var(--text-secondary);">将按 ${state.pixelSize}×${state.pixelSize} 规格与当前锁定索引色板调用像素生成引擎，生成全部 ${state.pixelDirsCount} 个正交方向并锁定锚点。</p>`,
        foot: `<div class="modal-foot-right">
          <button class="btn btn-secondary btn-sm" onclick="CS.closeDialog()">取消</button>
          <button class="btn btn-primary btn-sm" onclick="CS.closeDialog();CS.showToast('已完成 ${state.pixelDirsCount} 方向像素角色生成并校验色板一致性')">确认生成</button>
        </div>`,
      });
    });
  }
};
