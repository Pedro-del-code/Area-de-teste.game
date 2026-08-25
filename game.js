'use strict';
/* ============================================================
   CÂMARA DE TESTES — protótipo de combate estilo RPG por turnos
   com esquiva em caixa (bullet-hell), inspirado no gênero de
   RPGs indie com troca de "modos de núcleo" durante a defesa.
   Personagens, nomes e arte aqui são originais.
   ============================================================ */

/* ---------- utilidades ---------- */
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const $ = (sel) => document.querySelector(sel);
const $all = (sel) => Array.from(document.querySelectorAll(sel));

/* ---------- presets de personagem (originais) ---------- */
const PRESETS = [
  { id: 'vex', name: 'Vex', role: 'Guerreiro', hp: 140, atk: 16, def: 9, tp: 80, vel: 5, color: '#ff5d73', glyph: 'V',
    special: { name: 'Investida Cravada', dmgMult: 2.4 } },
  { id: 'isolde', name: 'Isolde', role: 'Bruxa', hp: 85, atk: 20, def: 4, tp: 130, vel: 4, color: '#63d9d1', glyph: 'I',
    special: { name: 'Colapso Arcano', dmgMult: 3.2 } },
  { id: 'bram', name: 'Bram', role: 'Vigia', hp: 100, atk: 13, def: 6, tp: 100, vel: 7, color: '#ffbe4d', glyph: 'B',
    special: { name: 'Corte Fantasma', dmgMult: 2.8 } },
];
const COLOR_OPTIONS = ['#ff5d73', '#63d9d1', '#ffbe4d', '#a484ff', '#7ee787', '#ffffff'];
const MAGIC_BASE_COST = 30;
const PATTERN_LABEL = { chuva: 'Chuva', espiral: 'Espiral', paredes: 'Paredes' };

/* ---------- sala (maior que a tela — a câmera acompanha o jogador) ---------- */
const ROOM = { w: 900, h: 680 };
const WALL_MARGIN = 34;

/* ---------- spritesheet do personagem ----------
   Caminho do arquivo: public/sprites/player.png
   Layout: 4 colunas (quadros de caminhada) x 4 linhas (direções: baixo, esquerda, direita, cima).
   Esta é arte finalizada (cores próprias) — desenhada como está, sem tingimento.
   Para usar outra arte, é só substituir o arquivo mantendo o mesmo tamanho de
   quadro (ou ajustar frameW/frameH abaixo) — se o arquivo não carregar, o
   jogo cai automaticamente de volta no círculo vetorial. */
const SPRITE = { src: 'sprites/player.png', frameW: 60, frameH: 113, footInset: 4, cols: 4, rows: 4, fps: 8 };
const DIR_ROW = { down: 0, left: 1, right: 2, up: 3 };

/* ---------- estado global ---------- */
const state = {
  screen: 'select',
  selectedColor: PRESETS[0].color,
  char: null,
  keys: {},
  joystick: { active: false, dx: 0, dy: 0 },
  player: { x: 0, y: 0, dir: 'down', animFrame: 0, animTimer: 0 },
  camera: { x0: 0, y0: 0 },
  room: null,
  battle: null,
  debug: { god: false, hitbox: false, pattern: 'auto', diff: 3, sound: true },
  logEntries: [],
  hitFlash: 0,
  bannerTimeout: null,
  nearBannerOn: false,
};

const VIEW = { w: 0, h: 0 };
const canvas = $('#game-canvas');
const ctx = canvas.getContext('2d');

/* ============================================================
   TELA DE SELEÇÃO
   ============================================================ */
function renderCharCards() {
  const wrap = $('#char-cards');
  wrap.innerHTML = '';
  PRESETS.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'char-card';
    card.style.setProperty('--card-color', p.color);
    card.dataset.id = p.id;
    card.innerHTML = `
      <div class="char-glyph">${p.glyph}</div>
      <div class="char-info">
        <div class="name">${p.name}</div>
        <div class="role">${p.role}</div>
        <div class="stats-line">
          <span>PV <b>${p.hp}</b></span>
          <span>ATQ <b>${p.atk}</b></span>
          <span>DEF <b>${p.def}</b></span>
          <span>PN <b>${p.tp}</b></span>
        </div>
      </div>`;
    card.addEventListener('pointerdown', () => selectPreset(p.id));
    wrap.appendChild(card);
  });
}

function selectPreset(id) {
  const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
  state.selectedPreset = p.id;
  $all('.char-card').forEach((c) => c.classList.toggle('selected', c.dataset.id === p.id));
  $('#in-name').value = p.name;
  $('#in-hp').value = p.hp;
  $('#in-atk').value = p.atk;
  $('#in-def').value = p.def;
  $('#in-tp').value = p.tp;
  $('#in-vel').value = p.vel;
  syncSliderLabels();
  state.selectedColor = p.color;
  renderColorSwatches();
}

function renderColorSwatches() {
  const wrap = $('#color-swatches');
  wrap.innerHTML = '';
  COLOR_OPTIONS.forEach((hex) => {
    const sw = document.createElement('div');
    sw.className = 'swatch' + (hex === state.selectedColor ? ' selected' : '');
    sw.style.background = hex;
    sw.style.color = hex;
    sw.addEventListener('pointerdown', () => {
      state.selectedColor = hex;
      renderColorSwatches();
    });
    wrap.appendChild(sw);
  });
}

function syncSliderLabels() {
  $('#val-hp').textContent = $('#in-hp').value;
  $('#val-atk').textContent = $('#in-atk').value;
  $('#val-def').textContent = $('#in-def').value;
  $('#val-tp').textContent = $('#in-tp').value;
  $('#val-vel').textContent = $('#in-vel').value;
}
['in-hp', 'in-atk', 'in-def', 'in-tp', 'in-vel'].forEach((id) => {
  $('#' + id).addEventListener('input', syncSliderLabels);
});

$('#btn-toggle-stats').addEventListener('pointerdown', () => {
  const box = $('#stat-editor');
  const open = box.classList.toggle('hidden');
  $('#btn-toggle-stats').textContent = open ? 'Ajustar atributos ▾' : 'Ajustar atributos ▴';
});

$('#btn-start').addEventListener('pointerdown', () => {
  const p = PRESETS.find((x) => x.id === state.selectedPreset) || PRESETS[0];
  const hpMax = Number($('#in-hp').value) || p.hp;
  const tpMax = Number($('#in-tp').value) || p.tp;
  state.char = {
    name: ($('#in-name').value || p.name).trim().slice(0, 16) || p.name,
    hp: hpMax, hpMax,
    tp: 0, tpMax,
    atk: Number($('#in-atk').value) || p.atk,
    def: Number($('#in-def').value) || p.def,
    vel: Number($('#in-vel').value) || p.vel,
    color: state.selectedColor,
    glyph: p.glyph,
    special: p.special,
    basePreset: p.id,
  };
  startOverworld();
});

/* ============================================================
   TRANSIÇÃO DE TELAS
   ============================================================ */
function startOverworld() {
  $('#screen-select').classList.remove('active');
  $('#screen-game').classList.add('active');
  state.screen = 'overworld';
  state.room = {
    dummies: [
      { x: 150, y: 170, pattern: 'chuva', label: 'Alvo A · Chuva' },
      { x: 750, y: 150, pattern: 'espiral', label: 'Alvo B · Espiral' },
      { x: 460, y: 560, pattern: 'paredes', label: 'Alvo C · Paredes' },
    ],
    nearDummy: null,
  };
  state.player.x = ROOM.w / 2;
  state.player.y = ROOM.h / 2 + 40;
  state.player.dir = 'down';
  state.player.animFrame = 0;
  state.player.animTimer = 0;
  resizeCanvas();
  updateCamera();
  showOverworldUI();
  updateHud();
  addLog(`Personagem "${state.char.name}" pronto para testes.`);
  syncDebugPanelFromState();
}

function showOverworldUI() {
  $('#joystick').classList.remove('hidden');
  $('#btn-interact').classList.remove('hidden');
  hideAllBattleUI();
}
function hideAllBattleUI() {
  $('#battle-menu').classList.add('hidden');
  $('#act-menu').classList.add('hidden');
  $('#timing-wrap').classList.add('hidden');
  $('#core-mode-select').classList.add('hidden');
}
function showBattleUI() {
  $('#joystick').classList.add('hidden');
  $('#btn-interact').classList.add('hidden');
  $('#act-menu').classList.add('hidden');
  $('#timing-wrap').classList.add('hidden');
  $('#core-mode-select').classList.add('hidden');
  $('#battle-menu').classList.remove('hidden');
}

/* ============================================================
   SPRITE DO PERSONAGEM
   ============================================================ */
const spriteImg = new Image();
let spriteReady = false;
spriteImg.onload = () => { spriteReady = true; };
spriteImg.onerror = () => { spriteReady = false; };
spriteImg.src = SPRITE.src;

function drawPlayerSprite(sx, sy) {
  // sombra de contato no chão
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, 12, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fill();
  ctx.restore();

  const dx = sx - SPRITE.frameW / 2;
  const dy = sy - (SPRITE.frameH - SPRITE.footInset);

  if (spriteReady) {
    const row = DIR_ROW[state.player.dir] ?? 0;
    const col = state.player.animFrame;
    ctx.save();
    // brilho suave com a cor do núcleo escolhida (a arte em si mantém as cores originais)
    ctx.shadowColor = state.char.color;
    ctx.shadowBlur = 8;
    ctx.drawImage(
      spriteImg, col * SPRITE.frameW, row * SPRITE.frameH, SPRITE.frameW, SPRITE.frameH,
      dx, dy, SPRITE.frameW, SPRITE.frameH
    );
    ctx.restore();
  } else {
    // reserva: até o sprite carregar (ou se o arquivo faltar), usa o círculo vetorial
    ctx.save();
    ctx.shadowColor = state.char.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    ctx.fillStyle = state.char.color;
    ctx.fill();
    ctx.restore();
  }
}

/* ============================================================
   OVERWORLD (sala maior que a tela — câmera segue o jogador)
   ============================================================ */
function viewport() {
  return { x0: 24, y0: 96, x1: VIEW.w - 24, y1: VIEW.h - 150 };
}
function cameraAxis(playerPos, viewSize, roomSize) {
  if (roomSize <= viewSize) return (roomSize - viewSize) / 2;
  return clamp(playerPos - viewSize / 2, 0, roomSize - viewSize);
}
function updateCamera() {
  const vp = viewport();
  state.camera.x0 = cameraAxis(state.player.x, vp.x1 - vp.x0, ROOM.w);
  state.camera.y0 = cameraAxis(state.player.y, vp.y1 - vp.y0, ROOM.h);
}
function worldToScreen(wx, wy) {
  const vp = viewport();
  return { x: vp.x0 + (wx - state.camera.x0), y: vp.y0 + (wy - state.camera.y0) };
}

function updateOverworld(dt) {
  let mvx = 0, mvy = 0;
  if (state.keys['ArrowLeft'] || state.keys['a']) mvx -= 1;
  if (state.keys['ArrowRight'] || state.keys['d']) mvx += 1;
  if (state.keys['ArrowUp'] || state.keys['w']) mvy -= 1;
  if (state.keys['ArrowDown'] || state.keys['s']) mvy += 1;
  if (state.joystick.active) { mvx += state.joystick.dx; mvy += state.joystick.dy; }
  const len = Math.hypot(mvx, mvy);
  const moving = len > 0.08;
  if (moving) {
    mvx /= len; mvy /= len;
    state.player.dir = Math.abs(mvx) > Math.abs(mvy) ? (mvx > 0 ? 'right' : 'left') : (mvy > 0 ? 'down' : 'up');
  }
  const speedPx = 46 + state.char.vel * 20;
  state.player.x = clamp(state.player.x + mvx * speedPx * dt, WALL_MARGIN, ROOM.w - WALL_MARGIN);
  state.player.y = clamp(state.player.y + mvy * speedPx * dt, WALL_MARGIN, ROOM.h - WALL_MARGIN);

  // ciclo de animação de caminhada (para quando parado)
  if (moving) {
    state.player.animTimer += dt;
    if (state.player.animTimer > 1 / SPRITE.fps) {
      state.player.animTimer = 0;
      state.player.animFrame = (state.player.animFrame + 1) % SPRITE.cols;
    }
  } else {
    state.player.animFrame = 0;
    state.player.animTimer = 0;
  }

  updateCamera();

  let near = null;
  for (const d of state.room.dummies) {
    if (dist(state.player.x, state.player.y, d.x, d.y) < 52) { near = d; break; }
  }
  state.room.nearDummy = near;
  if (near) {
    showPersistentBanner(`Toque em "Interagir" para testar contra ${near.label}`);
    state.nearBannerOn = true;
  } else if (state.nearBannerOn) {
    hidePersistentBanner();
    state.nearBannerOn = false;
  }
}

function drawOverworld() {
  const vp = viewport();
  const floorTL = worldToScreen(WALL_MARGIN, WALL_MARGIN);
  const floorBR = worldToScreen(ROOM.w - WALL_MARGIN, ROOM.h - WALL_MARGIN);
  const fx = floorTL.x, fy = floorTL.y, fw = floorBR.x - fx, fh = floorBR.y - fy;

  ctx.save();
  // recorta tudo da sala ao viewport — a sala é maior que a tela, então isso
  // evita que o piso/grade "vazem" por baixo da HUD e dos controles
  ctx.beginPath();
  ctx.rect(vp.x0, vp.y0, vp.x1 - vp.x0, vp.y1 - vp.y0);
  ctx.clip();

  // piso da câmara
  ctx.fillStyle = 'rgba(28,24,41,0.55)';
  roundRect(fx, fy, fw, fh, 18);
  ctx.fill();
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(148,141,168,0.55)';
  ctx.lineWidth = 2;
  roundRect(fx, fy, fw, fh, 18);
  ctx.stroke();
  ctx.setLineDash([]);

  // grade interna, alinhada ao mundo (acompanha a rolagem da câmera)
  ctx.save();
  roundRect(fx, fy, fw, fh, 18);
  ctx.clip();
  ctx.strokeStyle = 'rgba(148,141,168,0.14)';
  ctx.lineWidth = 1;
  const cell = 44;
  const offX = ((WALL_MARGIN - state.camera.x0) % cell + cell) % cell;
  const offY = ((WALL_MARGIN - state.camera.y0) % cell + cell) % cell;
  for (let x = vp.x0 + offX; x < vp.x1; x += cell) {
    ctx.beginPath(); ctx.moveTo(x, vp.y0); ctx.lineTo(x, vp.y1); ctx.stroke();
  }
  for (let y = vp.y0 + offY; y < vp.y1; y += cell) {
    ctx.beginPath(); ctx.moveTo(vp.x0, y); ctx.lineTo(vp.x1, y); ctx.stroke();
  }
  ctx.restore();

  // alvos de teste
  state.room.dummies.forEach((d) => {
    const s = worldToScreen(d.x, d.y);
    const isNear = state.room.nearDummy === d;
    ctx.save();
    if (isNear) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 30 + Math.sin(performance.now() / 180) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,190,77,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(164,132,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#a484ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e9e4fb';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.label.split(' · ')[0], s.x, s.y + 4);
    ctx.restore();
  });

  // jogador (sprite com direção/animação, recorrendo ao círculo se a imagem não carregar)
  const p = worldToScreen(state.player.x, state.player.y);
  drawPlayerSprite(p.x, p.y);

  ctx.restore();
}

function tryInteract() {
  if (state.screen !== 'overworld') return;
  if (state.room.nearDummy) startBattle(state.room.nearDummy);
  else showBanner('Aproxime-se de um alvo para iniciar um combate de teste.', 1800);
}

/* ============================================================
   BATALHA
   ============================================================ */
function startBattle(dummy) {
  state.screen = 'battle';
  state.char.hp = state.char.hpMax;
  state.char.tp = 0;
  const diff = state.debug.diff;
  state.battle = {
    originLabel: dummy.label,
    enemy: { name: dummy.label, hp: 70 + diff * 16, hpMax: 70 + diff * 16, def: 2 + Math.floor(diff / 2), mercy: 0, aggro: 1 },
    phase: 'menu',
    patternIndex: 0,
    dodge: null,
    timing: null,
    timer: 0,
    onTimerEnd: null,
  };
  showBattleUI();
  addLog(`Batalha de teste iniciada — ${dummy.label}. PV/PN restaurados.`);
  updateBattleMenuUI();
}

function currentDiff() {
  const aggro = state.battle && state.battle.enemy ? state.battle.enemy.aggro : 1;
  return clamp(state.debug.diff + (aggro - 1), 1, 7);
}

function updateBattleMenuUI() {
  if (!state.battle) return;
  const spareReady = state.battle.enemy.mercy >= 100;
  const atkBtn = document.querySelector('.bmenu-btn[data-action="attack"]');
  atkBtn.innerHTML = spareReady ? '<span class="ic">🕊</span>Poupar' : '<span class="ic">⚔</span>Lutar';
  const magicBtn = document.querySelector('.bmenu-btn[data-action="magic"]');
  magicBtn.disabled = state.char.tp < MAGIC_BASE_COST;
  magicBtn.innerHTML = state.char.tp >= state.char.tpMax
    ? `<span class="ic">✦</span>${state.char.special.name}`
    : '<span class="ic">✦</span>Magia';
}

function onAttackClick() {
  if (!state.battle || state.battle.phase !== 'menu') return;
  if (state.battle.enemy.mercy >= 100) {
    addLog('Poupado com sucesso — fim pacífico do combate de teste.');
    enterWonState();
    return;
  }
  startTiming();
}

function onMagicClick() {
  if (!state.battle || state.battle.phase !== 'menu') return;
  if (state.char.tp < MAGIC_BASE_COST) { showBanner('PN insuficiente.', 1200); return; }
  let dmg;
  if (state.char.tp >= state.char.tpMax) {
    dmg = Math.max(1, Math.round(state.char.atk * state.char.special.dmgMult) - state.battle.enemy.def);
    state.char.tp = 0;
    addLog(`${state.char.special.name}! ${dmg} de dano.`);
  } else {
    dmg = Math.max(1, Math.round(state.char.atk * 1.6) - state.battle.enemy.def);
    state.char.tp -= MAGIC_BASE_COST;
    addLog(`Magia: ${dmg} de dano.`);
  }
  resolvePlayerAction(dmg, {});
}

function onDefendClick() {
  if (!state.battle || state.battle.phase !== 'menu') return;
  addLog('Postura defensiva: dano reduzido pela metade nesta esquiva.');
  resolvePlayerAction(0, { defending: true });
}

const ACT_OPTIONS = [
  { key: 'observar', label: 'Observar', desc: 'estuda o alvo com calma' },
  { key: 'provocar', label: 'Provocar', desc: 'aumenta a agressividade do alvo' },
  { key: 'acalmar', label: 'Acalmar', desc: 'reduz a agressividade e gera empatia' },
];
function buildActMenu() {
  const wrap = $('#act-menu');
  wrap.innerHTML = '';
  ACT_OPTIONS.forEach((o) => {
    const b = document.createElement('button');
    b.textContent = `${o.label} — ${o.desc}`;
    b.addEventListener('pointerdown', () => chooseAct(o.key));
    wrap.appendChild(b);
  });
}
function showActMenu() {
  if (!state.battle || state.battle.phase !== 'menu') return;
  $('#battle-menu').classList.add('hidden');
  $('#act-menu').classList.remove('hidden');
}
function hideActMenu() {
  $('#act-menu').classList.add('hidden');
  $('#battle-menu').classList.remove('hidden');
}
function chooseAct(key) {
  const e = state.battle.enemy;
  if (key === 'observar') { e.mercy = Math.min(100, e.mercy + 10); addLog('Você observa o alvo com atenção.'); }
  else if (key === 'provocar') { e.aggro = Math.min(3, e.aggro + 1); addLog('Você provoca o alvo — ele fica mais agressivo.'); }
  else if (key === 'acalmar') { e.aggro = Math.max(0, e.aggro - 1); e.mercy = Math.min(100, e.mercy + 15); addLog('Você tenta acalmar o alvo.'); }
  hideActMenu();
  resolvePlayerAction(0, {});
}

function resolvePlayerAction(dmg, opts) {
  if (dmg > 0) state.battle.enemy.hp = Math.max(0, state.battle.enemy.hp - dmg);
  updateBattleMenuUI();
  if (state.battle.enemy.hp <= 0) { enterWonState(); return; }
  startDodgePhase(!!opts.defending);
}

/* ---------- ataque: barra de tempo ---------- */
function startTiming() {
  $('#battle-menu').classList.add('hidden');
  const targetW = rand(14, 22);
  const targetX = rand(4, 96 - targetW);
  state.battle.timing = { pos: 0, dir: 1, speed: 0.7 + state.debug.diff * 0.16, targetX, targetW };
  state.battle.phase = 'timing';
  $('#timing-target').style.left = targetX + '%';
  $('#timing-target').style.width = targetW + '%';
  $('#timing-wrap').classList.remove('hidden');
}
function updateTiming(dt) {
  const t = state.battle.timing;
  t.pos += t.dir * t.speed * dt;
  if (t.pos > 1) { t.pos = 1; t.dir = -1; }
  if (t.pos < 0) { t.pos = 0; t.dir = 1; }
  $('#timing-marker').style.left = (t.pos * 100) + '%';
}
function resolveTiming() {
  if (!state.battle || state.battle.phase !== 'timing') return;
  const t = state.battle.timing;
  const posPct = t.pos * 100;
  const center = t.targetX + t.targetW / 2;
  const distC = Math.abs(posPct - center);
  let mult, grade;
  if (distC < t.targetW * 0.22) { mult = 1.6; grade = 'Perfeito'; }
  else if (distC < t.targetW / 2) { mult = 1.15; grade = 'Acerto'; }
  else { mult = 0.5; grade = 'Errou'; }
  const dmg = Math.max(1, Math.round(state.char.atk * mult) - state.battle.enemy.def);
  addLog(`Lutar (${grade}): ${dmg} de dano.`);
  $('#timing-wrap').classList.add('hidden');
  state.battle.phase = 'menu';
  resolvePlayerAction(dmg, {});
}
$('#btn-timing-hit').addEventListener('pointerdown', resolveTiming);

/* ---------- fase de esquiva (turno do alvo) ---------- */
function pickPattern() {
  if (state.debug.pattern !== 'auto') return state.debug.pattern;
  const order = ['chuva', 'espiral', 'paredes'];
  const idx = state.battle.patternIndex % order.length;
  state.battle.patternIndex++;
  return order[idx];
}
function startDodgePhase(defending) {
  hideAllBattleUI();
  const pattern = pickPattern();
  const diff = currentDiff();
  const prevMode = state.battle.dodge ? state.battle.dodge.mode : 'livre';
  state.battle.dodge = {
    pattern, mode: prevMode,
    heart: { x: 0.5, y: 0.5 }, vel: { x: 0, y: 0 },
    rails: [0.2, 0.5, 0.8], railIdx: 1,
    bullets: [], spawnTimer: 0.3,
    timeLeft: 5.5 + diff * 0.8, duration: 5.5 + diff * 0.8,
    hitsTaken: 0, invuln: 0, defending: !!defending, totalDamage: 0,
    spiralAngle: 0,
  };
  state.battle.phase = 'dodge';
  $('#core-mode-select').classList.remove('hidden');
  syncCoreModeButtons();
}

function spawnStep(dg, dt) {
  const diff = currentDiff();
  const diffFactor = 0.7 + diff * 0.22;
  dg.spawnTimer -= dt;
  if (dg.spawnTimer > 0) return;
  if (dg.pattern === 'chuva') {
    dg.spawnTimer = clamp(0.55 / diffFactor, 0.12, 1);
    dg.bullets.push({ x: Math.random(), y: -0.05, vx: 0, vy: 0.34 * diffFactor, r: 0.026, color: '#63d9d1' });
  } else if (dg.pattern === 'espiral') {
    dg.spawnTimer = clamp(0.1 / diffFactor, 0.045, 0.3);
    dg.spiralAngle += 0.55;
    const speed = 0.30 * diffFactor;
    dg.bullets.push({ x: 0.5, y: 0.5, vx: Math.cos(dg.spiralAngle) * speed, vy: Math.sin(dg.spiralAngle) * speed, r: 0.02, color: '#ffbe4d' });
  } else if (dg.pattern === 'paredes') {
    dg.spawnTimer = clamp(1.5 / diffFactor, 0.7, 2.2);
    const gapStart = rand(0.06, 0.72);
    const gapW = 0.22;
    const cols = 13;
    for (let i = 0; i < cols; i++) {
      const cx = i / (cols - 1);
      if (cx > gapStart && cx < gapStart + gapW) continue;
      dg.bullets.push({ x: cx, y: -0.05, vx: 0, vy: 0.27 * diffFactor, r: 0.024, color: '#ff5d73' });
    }
  }
}

function handleDodgePointer(px, py, isDown) {
  const dg = state.battle && state.battle.dodge;
  if (!dg) return;
  const box = battleBoxArea();
  const relX = clamp((px - box.x0) / (box.x1 - box.x0), 0, 1);
  const relY = clamp((py - box.y0) / (box.y1 - box.y0), 0, 1);
  if (dg.mode === 'trilho') {
    if (isDown) {
      if (relY < 0.33) dg.railIdx = Math.max(0, dg.railIdx - 1);
      else if (relY > 0.66) dg.railIdx = Math.min(dg.rails.length - 1, dg.railIdx + 1);
    }
    dg.heart.x = relX;
  } else if (dg.mode === 'peso') {
    if (isDown) dg.vel.y = -0.95;
    dg.heart.x = relX;
  } else {
    dg.heart.x = relX;
    dg.heart.y = relY;
  }
}

function updateDodgeInputKeyboard(dg, dt) {
  let kx = 0;
  if (state.keys['ArrowLeft'] || state.keys['a']) kx -= 1;
  if (state.keys['ArrowRight'] || state.keys['d']) kx += 1;
  if (dg.mode === 'livre') {
    let ky = 0;
    if (state.keys['ArrowUp'] || state.keys['w']) ky -= 1;
    if (state.keys['ArrowDown'] || state.keys['s']) ky += 1;
    if (kx || ky) {
      const l = Math.hypot(kx, ky) || 1;
      dg.heart.x = clamp(dg.heart.x + (kx / l) * 1.1 * dt, 0, 1);
      dg.heart.y = clamp(dg.heart.y + (ky / l) * 1.1 * dt, 0, 1);
    }
  } else if (dg.mode === 'peso') {
    if (kx) dg.heart.x = clamp(dg.heart.x + kx * 1.1 * dt, 0, 1);
    if (state.keys['ArrowUp'] || state.keys['w'] || state.keys[' ']) dg.vel.y = -0.95;
  } else if (dg.mode === 'trilho') {
    if (kx) dg.heart.x = clamp(dg.heart.x + kx * 1.1 * dt, 0, 1);
    if (state.keys['ArrowUp']) { dg.railIdx = Math.max(0, dg.railIdx - 1); state.keys['ArrowUp'] = false; }
    if (state.keys['ArrowDown']) { dg.railIdx = Math.min(dg.rails.length - 1, dg.railIdx + 1); state.keys['ArrowDown'] = false; }
  }
}

function updateDodge(dt) {
  const dg = state.battle.dodge;
  if (!dg) return;
  updateDodgeInputKeyboard(dg, dt);

  if (dg.mode === 'peso') {
    dg.vel.y += 2.1 * dt;
    dg.heart.y = clamp(dg.heart.y + dg.vel.y * dt, 0, 1);
    if (dg.heart.y === 0 || dg.heart.y === 1) dg.vel.y = 0;
  } else if (dg.mode === 'trilho') {
    dg.heart.y = lerp(dg.heart.y, dg.rails[dg.railIdx], Math.min(1, 10 * dt));
  }

  spawnStep(dg, dt);
  for (let i = dg.bullets.length - 1; i >= 0; i--) {
    const b = dg.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > 1.15 || b.y < -0.2 || b.x < -0.2 || b.x > 1.2) dg.bullets.splice(i, 1);
  }

  if (dg.invuln > 0) dg.invuln -= dt;
  const box = battleBoxArea();
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const hx = box.x0 + dg.heart.x * bw, hy = box.y0 + dg.heart.y * bh;
  const heartR = 9;
  if (dg.invuln <= 0 && !state.debug.god) {
    for (const b of dg.bullets) {
      const bx = box.x0 + b.x * bw, by = box.y0 + b.y * bh;
      const br = b.r * Math.min(bw, bh);
      if (dist(hx, hy, bx, by) < br + heartR) {
        dg.invuln = 0.85;
        dg.hitsTaken++;
        const dmg = Math.round((6 + currentDiff() * 1.4) * (dg.defending ? 0.5 : 1));
        state.char.hp = Math.max(0, state.char.hp - dmg);
        dg.totalDamage += dmg;
        state.hitFlash = 0.8;
        playHitSound();
        break;
      }
    }
  }

  dg.timeLeft -= dt;
  if (state.char.hp <= 0) { enterLostState(); return; }
  if (dg.timeLeft <= 0) endDodgePhase();
}

function endDodgePhase() {
  const dg = state.battle.dodge;
  let tpGain = 8 + Math.round(currentDiff() * 1.2);
  if (dg.hitsTaken === 0) tpGain += 8;
  if (dg.defending) tpGain += 10;
  state.char.tp = Math.min(state.char.tpMax, state.char.tp + tpGain);
  addLog(`Esquiva (${PATTERN_LABEL[dg.pattern]}): ${dg.hitsTaken} acerto(s), ${dg.totalDamage} dano recebido, +${tpGain} PN.`);
  state.battle.dodge = null;
  state.battle.phase = 'menu';
  $('#core-mode-select').classList.add('hidden');
  showBattleUI();
  updateBattleMenuUI();
}

function syncCoreModeButtons() {
  $all('.cmode-btn').forEach((b) => {
    b.classList.toggle('active', state.battle && state.battle.dodge && b.dataset.mode === state.battle.dodge.mode);
  });
}
$all('.cmode-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', () => {
    if (!state.battle || !state.battle.dodge) return;
    state.battle.dodge.mode = btn.dataset.mode;
    syncCoreModeButtons();
  });
});

/* ---------- fim de batalha ---------- */
function enterWonState() {
  state.battle.phase = 'won';
  hideAllBattleUI();
  showBanner('Alvo neutralizado! Retornando à câmara...', 2200);
  state.battle.timer = 2.2;
  state.battle.onTimerEnd = endBattleReturnOverworld;
}
function enterLostState() {
  state.battle.phase = 'lost';
  hideAllBattleUI();
  showBanner('PV zerado. Reiniciando personagem para novo teste...', 2400);
  state.battle.timer = 2.4;
  state.battle.onTimerEnd = () => {
    state.char.hp = state.char.hpMax;
    state.char.tp = 0;
    endBattleReturnOverworld();
  };
}
function endBattleReturnOverworld() {
  state.screen = 'overworld';
  state.battle = null;
  showOverworldUI();
  updateHud();
}

/* ---------- geometria da caixa de batalha ---------- */
function battleBoxArea() {
  const top = 96;
  const bottom = VIEW.h - 186;
  const maxW = Math.min(VIEW.w - 32, 420);
  const x0 = (VIEW.w - maxW) / 2;
  const y0 = top;
  const y1 = Math.max(y0 + 170, bottom);
  return { x0, y0, x1: x0 + maxW, y1 };
}

function drawBattle() {
  const box = battleBoxArea();
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const b = state.battle;

  ctx.save();
  ctx.fillStyle = 'rgba(15,13,22,0.6)';
  roundRect(box.x0, box.y0, bw, bh, 16);
  ctx.fill();
  ctx.setLineDash(b.phase === 'dodge' ? [] : [6, 6]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = state.hitFlash > 0 ? `rgba(255,93,115,${0.4 + state.hitFlash * 0.5})` : 'rgba(164,132,255,0.5)';
  roundRect(box.x0, box.y0, bw, bh, 16);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  drawCornerBrackets(box.x0, box.y0, box.x1, box.y1, 16,
    state.hitFlash > 0 ? 'rgba(255,93,115,0.9)' : 'rgba(164,132,255,0.85)');

  // inimigo
  const ex = box.x0 + bw / 2, ey = box.y0 + bh * 0.28;
  ctx.save();
  const aggroColor = b.enemy.aggro >= 2 ? '#ff5d73' : '#a484ff';
  ctx.translate(ex, ey);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(164,132,255,0.16)';
  ctx.fillRect(-22, -22, 44, 44);
  ctx.strokeStyle = aggroColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(-22, -22, 44, 44);
  ctx.restore();

  // barra de PV do inimigo
  const barW = Math.min(bw * 0.7, 220);
  const barX = ex - barW / 2, barY = ey + 40;
  ctx.fillStyle = 'rgba(56,49,90,0.6)';
  ctx.fillRect(barX, barY, barW, 8);
  ctx.fillStyle = '#ff5d73';
  ctx.fillRect(barX, barY, barW * clamp(b.enemy.hp / b.enemy.hpMax, 0, 1), 8);
  ctx.fillStyle = 'rgba(56,49,90,0.6)';
  ctx.fillRect(barX, barY + 11, barW, 4);
  ctx.fillStyle = '#a484ff';
  ctx.fillRect(barX, barY + 11, barW * clamp(b.enemy.mercy / 100, 0, 1), 4);
  ctx.fillStyle = '#948da8';
  ctx.font = '10.5px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.enemy.name + '  ·  PV ' + Math.max(0, b.enemy.hp) + '/' + b.enemy.hpMax, ex, barY - 6);

  if (b.phase === 'dodge' && b.dodge) {
    const dg = b.dodge;
    // barra de tempo restante
    const tw = bw - 24;
    ctx.fillStyle = 'rgba(56,49,90,0.6)';
    ctx.fillRect(box.x0 + 12, box.y1 - 14, tw, 5);
    ctx.fillStyle = '#63d9d1';
    ctx.fillRect(box.x0 + 12, box.y1 - 14, tw * clamp(dg.timeLeft / dg.duration, 0, 1), 5);

    for (const bl of dg.bullets) {
      const bx = box.x0 + bl.x * bw, by = box.y0 + bl.y * bh;
      const br = bl.r * Math.min(bw, bh);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = bl.color;
      ctx.shadowColor = bl.color;
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.shadowBlur = 0;
      if (state.debug.hitbox) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); }
    }

    const hx = box.x0 + dg.heart.x * bw, hy = box.y0 + dg.heart.y * bh;
    ctx.save();
    const flick = dg.invuln > 0 ? (Math.floor(performance.now() / 80) % 2 === 0) : true;
    if (flick) {
      ctx.shadowColor = state.char.color;
      ctx.shadowBlur = 14;
      drawHeart(hx, hy, 10, state.char.color);
    }
    ctx.restore();
    if (state.debug.hitbox) {
      ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2);
      ctx.strokeStyle = '#7ee787'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

function drawHeart(x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(x, y, x - size, y, x - size, y + size * 0.3);
  ctx.bezierCurveTo(x - size, y + size * 0.75, x, y + size * 1.1, x, y + size * 1.4);
  ctx.bezierCurveTo(x, y + size * 1.1, x + size, y + size * 0.75, x + size, y + size * 0.3);
  ctx.bezierCurveTo(x + size, y, x, y, x, y + size * 0.3);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// cantos em "L" (estilo mira/HUD) para dar acabamento à caixa de batalha —
// um acabamento próprio do jogo, diferente de qualquer referência externa.
function drawCornerBrackets(x0, y0, x1, y1, len, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0 + len); ctx.lineTo(x0, y0); ctx.lineTo(x0 + len, y0);
  ctx.moveTo(x1 - len, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + len);
  ctx.moveTo(x1, y1 - len); ctx.lineTo(x1, y1); ctx.lineTo(x1 - len, y1);
  ctx.moveTo(x0 + len, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - len);
  ctx.stroke();
  ctx.restore();
}

/* ============================================================
   HUD / BANNER / LOG
   ============================================================ */
function updateHud() {
  if (!state.char) return;
  $('#hud-name').textContent = state.char.name;
  $('#hud-hp-fill').style.width = clamp((state.char.hp / state.char.hpMax) * 100, 0, 100) + '%';
  $('#hud-tp-fill').style.width = clamp((state.char.tp / state.char.tpMax) * 100, 0, 100) + '%';
}
function showBanner(msg, ms) {
  const el = $('#banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(state.bannerTimeout);
  state.bannerTimeout = setTimeout(() => el.classList.add('hidden'), ms);
}
function showPersistentBanner(msg) {
  const el = $('#banner');
  clearTimeout(state.bannerTimeout);
  el.textContent = msg;
  el.classList.remove('hidden');
}
function hidePersistentBanner() {
  $('#banner').classList.add('hidden');
}
function addLog(msg) {
  state.logEntries.unshift(msg);
  if (state.logEntries.length > 30) state.logEntries.length = 30;
  const box = $('#dbg-log');
  box.innerHTML = state.logEntries.slice(0, 10).map((m) => `<div>${m}</div>`).join('');
}

/* ============================================================
   PAINEL DE DEBUG
   ============================================================ */
function syncDebugPanelFromState() {
  if (!state.char) return;
  $('#dbg-hp').max = state.char.hpMax; $('#dbg-hp').value = state.char.hp;
  $('#dbg-tp').max = state.char.tpMax; $('#dbg-tp').value = state.char.tp;
  $('#dbg-atk').value = state.char.atk;
  $('#dbg-def').value = state.char.def;
  $('#dbg-god').checked = state.debug.god;
  $('#dbg-hitbox').checked = state.debug.hitbox;
  $('#dbg-sound').checked = state.debug.sound;
  $('#dbg-pattern').value = state.debug.pattern;
  $('#dbg-diff').value = state.debug.diff;
}
$('#btn-debug').addEventListener('pointerdown', () => {
  syncDebugPanelFromState();
  $('#debug-panel').classList.remove('hidden');
});
$('#btn-debug-close').addEventListener('pointerdown', () => $('#debug-panel').classList.add('hidden'));
$('#dbg-hp').addEventListener('input', (e) => { state.char.hp = clamp(Number(e.target.value), 0, state.char.hpMax); updateHud(); });
$('#dbg-tp').addEventListener('input', (e) => { state.char.tp = clamp(Number(e.target.value), 0, state.char.tpMax); updateHud(); if (state.battle) updateBattleMenuUI(); });
$('#dbg-atk').addEventListener('input', (e) => { state.char.atk = Number(e.target.value); });
$('#dbg-def').addEventListener('input', (e) => { state.char.def = Number(e.target.value); });
$('#dbg-god').addEventListener('change', (e) => { state.debug.god = e.target.checked; });
$('#dbg-hitbox').addEventListener('change', (e) => { state.debug.hitbox = e.target.checked; });
$('#dbg-sound').addEventListener('change', (e) => { state.debug.sound = e.target.checked; });
$('#dbg-pattern').addEventListener('change', (e) => { state.debug.pattern = e.target.value; });
$('#dbg-diff').addEventListener('input', (e) => { state.debug.diff = Number(e.target.value); });
$('#btn-force-battle').addEventListener('pointerdown', () => {
  if (state.screen === 'overworld') startBattle(state.room.dummies[0]);
});
$('#btn-reset').addEventListener('pointerdown', () => {
  const p = PRESETS.find((x) => x.id === state.char.basePreset) || PRESETS[0];
  state.char.hp = state.char.hpMax;
  state.char.tp = 0;
  state.char.atk = p.atk;
  state.char.def = p.def;
  addLog('Personagem reiniciado para os valores base.');
  syncDebugPanelFromState();
  updateHud();
  if (state.battle) updateBattleMenuUI();
});

/* ============================================================
   SOM (sintetizado via Web Audio API — sem arquivos externos)
   ============================================================ */
let audioCtx = null;
function ensureAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  return audioCtx;
}
function playHitSound() {
  if (!state.debug.sound) return;
  const ac = ensureAudioCtx();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const now = ac.currentTime;

  // tom curto e descendente (o "impacto")
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.17);

  // rajada curta de ruído para dar "peso" ao golpe
  const bufferSize = Math.floor(ac.sampleRate * 0.06);
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const noise = ac.createBufferSource();
  noise.buffer = buffer;
  const noiseGain = ac.createGain();
  noiseGain.gain.setValueAtTime(0.18, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  noise.connect(noiseGain).connect(ac.destination);
  noise.start(now);
}
// navegadores exigem um gesto do usuário para liberar áudio — destrava no primeiro toque
function unlockAudioOnce() {
  const ac = ensureAudioCtx();
  if (ac && ac.state === 'suspended') ac.resume();
  document.removeEventListener('pointerdown', unlockAudioOnce);
}
document.addEventListener('pointerdown', unlockAudioOnce, { once: true });

/* ============================================================
   ENTRADA: TECLADO, JOYSTICK, PONTEIRO
   ============================================================ */
document.addEventListener('keydown', (e) => {
  state.keys[e.key] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
});
document.addEventListener('keyup', (e) => { state.keys[e.key] = false; });

const joyBase = $('#joystick-base'), joyKnob = $('#joystick-knob');
let joyId = null, joyCenter = { x: 0, y: 0 };
joyBase.addEventListener('pointerdown', (e) => {
  joyId = e.pointerId;
  joyBase.setPointerCapture(joyId);
  const r = joyBase.getBoundingClientRect();
  joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  updateJoy(e);
});
joyBase.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) updateJoy(e); });
function endJoy(e) {
  if (e.pointerId === joyId) {
    joyId = null;
    state.joystick.active = false;
    state.joystick.dx = 0; state.joystick.dy = 0;
    joyKnob.style.transform = 'translate(0,0)';
  }
}
joyBase.addEventListener('pointerup', endJoy);
joyBase.addEventListener('pointercancel', endJoy);
function updateJoy(e) {
  let dx = e.clientX - joyCenter.x, dy = e.clientY - joyCenter.y;
  const d = Math.hypot(dx, dy), max = 36;
  if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
  joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  state.joystick.active = true;
  state.joystick.dx = dx / max; state.joystick.dy = dy / max;
}

$('#btn-interact').addEventListener('pointerdown', tryInteract);

$all('.bmenu-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', () => {
    if (!state.battle || state.battle.phase !== 'menu') return;
    const action = btn.dataset.action;
    if (action === 'attack') onAttackClick();
    else if (action === 'act') showActMenu();
    else if (action === 'magic') onMagicClick();
    else if (action === 'defend') onDefendClick();
  });
});

let dragging = false;
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left, py = e.clientY - rect.top;
  if (state.screen === 'overworld' && state.room) {
    for (const d of state.room.dummies) {
      const s = worldToScreen(d.x, d.y);
      if (dist(px, py, s.x, s.y) < 30) { startBattle(d); return; }
    }
  } else if (state.screen === 'battle' && state.battle && state.battle.phase === 'dodge') {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    handleDodgePointer(px, py, true);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (dragging && state.battle && state.battle.phase === 'dodge') {
    const rect = canvas.getBoundingClientRect();
    handleDodgePointer(e.clientX - rect.left, e.clientY - rect.top, false);
  }
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });

$('#screen-game').addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

/* ============================================================
   REDIMENSIONAMENTO DE CANVAS
   ============================================================ */
function resizeCanvas() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  VIEW.w = rect.width; VIEW.h = rect.height;
}
window.addEventListener('resize', () => { if (state.screen !== 'select') resizeCanvas(); });
window.addEventListener('orientationchange', () => setTimeout(() => { if (state.screen !== 'select') resizeCanvas(); }, 300));

/* ============================================================
   LOOP PRINCIPAL
   ============================================================ */
function update(dt) {
  if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt * 1.6);
  if (state.screen === 'overworld') updateOverworld(dt);
  else if (state.screen === 'battle') updateBattle(dt);
}
function updateBattle(dt) {
  const b = state.battle;
  if (!b) return;
  if (b.phase === 'timing') updateTiming(dt);
  else if (b.phase === 'dodge') updateDodge(dt);
  else if (b.phase === 'won' || b.phase === 'lost') {
    b.timer -= dt;
    if (b.timer <= 0) { const fn = b.onTimerEnd; b.onTimerEnd = null; if (fn) fn(); }
  }
  updateHud();
}
function render() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (state.screen === 'overworld') drawOverworld();
  else if (state.screen === 'battle') drawBattle();
}
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

/* ============================================================
   INICIALIZAÇÃO
   ============================================================ */
renderCharCards();
selectPreset(PRESETS[0].id);
buildActMenu();
requestAnimationFrame(loop);
