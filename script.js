/**
 * ═══════════════════════════════════════════════════════════════════
 * FURRY ESCAPADES: OUTSMART THE VET  ·  script.js (v15)
 *
 * CAMBIOS vs v14:
 *  ✅ Audio: motor nuevo con secuenciador en bucle (la música ya no se
 *     apaga ni se queda en una nota). Se desbloquea con el primer clic
 *     o tecla (pantalla de carga con botón "PRESS START").
 *  ✅ Escondites: E (o botón HIDE) alterna esconderse. Escondido, la
 *     veterinaria no puede verte ni atraparte; te busca y se rinde.
 *  ✅ Veterinaria siempre localizable: flecha en el borde + minimapa.
 *  ✅ Pausa con RESUME / MENU para cambiar de personaje sin recargar.
 *  ✅ Personajes nítidos: canvas con devicePixelRatio, sprites recortados
 *     y escalados en alta calidad, más grandes.
 *  ✅ Escenarios detallados y animados para los 4 mapas.
 *  ✅ Reto nuevo: bolas de lana que caen apuntando al personaje (3 vidas).
 *  ✅ Velocidad igual en pantallas de 60/120/144 Hz.
 * ═══════════════════════════════════════════════════════════════════
 */
'use strict';

/* ═══════════════════════════════════════════════════════════════════
   §1  DATOS PERSONAJES
═══════════════════════════════════════════════════════════════════ */
const CHARACTERS = {
  molly: {
    id:'molly', name:'MOLLY', type:'🐶 DOG WARRIOR',
    mission:'Stash clothes & dodge the Vet!', mapName:'THE HOUSE',
    reward:'🦴 BONE', imgPath:'assets/images/Molly.png', speed:4.2, sprintMul:1.5,
    colors:{primary:'#c860ff',secondary:'rgba(200,96,255,0.2)'}
  },
  agata: {
    id:'agata', name:'AGATA', type:'🐱 FOREST MAGE',
    mission:"Flee the Vet's nail clippers!", mapName:'THE FOREST',
    reward:'🐟 FISH', imgPath:'assets/images/Agata.png', speed:4.5, sprintMul:1.4,
    colors:{primary:'#00e86a',secondary:'rgba(0,232,106,0.2)'}
  },
  martin: {
    id:'martin', name:'MARTÍN', type:'🐱 DESERT KNIGHT',
    mission:'Reach the well. Thirst is rising!', mapName:'THE DESERT',
    reward:'🐟 FISH', imgPath:'assets/images/Martin.png', speed:3.9, sprintMul:1.6,
    colors:{primary:'#ff9020',secondary:'rgba(255,144,32,0.2)'}
  },
  michi: {
    id:'michi', name:'MICHI', type:'🐱 ROGUE ALCHEMIST',
    mission:'Avoid soap, towel & wet doom!', mapName:'THE BATHROOM',
    reward:'🐟 FISH', imgPath:'assets/images/Michi.png', speed:4.8, sprintMul:1.3,
    colors:{primary:'#00b8ff',secondary:'rgba(0,184,255,0.2)'}
  }
};

/* ═══════════════════════════════════════════════════════════════════
   §2  ESTADO GLOBAL + resetGameState()
═══════════════════════════════════════════════════════════════════ */
const ROUND_SECONDS = 30;   // duración de la partida
const MAX_LIVES     = 3;    // golpes de lana permitidos

const GS = {
  screen:'loading',
  char:null,
  images:{},
  isPaused:false,
  gameLoopId:null,
  keys:{},
  player:{ x:150, y:150, vx:0, vy:0, isHidden:false, hideSpot:null, moving:false, face:1 },
  vet:{ x:1100, y:820, angle:Math.PI, mode:'patrol', target:null, lastSeen:null, searchT:0, retargetT:0, alertT:0, moving:false },
  map:{ width:1600, height:1200 },
  hidingObjects:[],
  goal:{ x:1430, y:110, radius:52 },
  gameResult:null,
  proximity:0,
  particles:[],
  explosion:{ active:false, timer:0, duration:100, shakeFrames:0 },
  touch:{ active:false, startX:0, startY:0, dx:0, dy:0, id:null },
  timer:{ seconds:ROUND_SECONDS, msAcc:0, lastMs:0, running:false },
  elapsed:0,
  lives:MAX_LIVES, invuln:0, stun:0,
  yarns:[], yarnTimer:1.6,
  fx:{},               // estado de animaciones del escenario
  cam:{ x:800, y:600, zoom:1 },
  dt:1, lastFrameMs:0,
  t:0                  // reloj de animación en segundos
};

function resetGameState(fullReset = false) {
  if (GS.gameLoopId) { cancelAnimationFrame(GS.gameLoopId); GS.gameLoopId = null; }
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup',   onKeyUp);
  stopMusic();

  const ov = document.getElementById('resultOverlay'); if (ov) ov.remove();
  showPausePanel(false);

  Object.assign(GS.player, { x:150, y:150, vx:0, vy:0, isHidden:false, hideSpot:null, moving:false, face:1 });
  Object.assign(GS.vet, { x:1100, y:820, angle:Math.PI, mode:'patrol', target:null, lastSeen:null, searchT:0, retargetT:0, alertT:0, moving:false });
  GS.timer = { seconds:ROUND_SECONDS, msAcc:0, lastMs:0, running:false };
  GS.elapsed = 0;
  GS.lives = MAX_LIVES; GS.invuln = 0; GS.stun = 0;
  GS.yarns = []; GS.yarnTimer = 1.6;
  GS.hidingObjects = [];
  GS.particles = [];
  GS.fx = {};
  GS.gameResult = null;
  GS.proximity = 0;
  GS.isPaused = false;
  GS.keys = {};
  GS.touch = { active:false, startX:0, startY:0, dx:0, dy:0, id:null };
  GS.explosion = { active:false, timer:0, duration:100, shakeFrames:0 };
  GS.goal = { x:1430, y:110, radius:52 };
  GS.dt = 1; GS.lastFrameMs = 0;

  const btn = document.getElementById('btnPause'); if (btn) btn.textContent = '⏸ PAUSE';
  updateHideButton();
  if (fullReset) GS.char = null;
}

const IMAGE_ASSETS = {
  molly:'assets/images/Molly.png',
  agata:'assets/images/Agata.png',
  martin:'assets/images/Martin.png',
  michi:'assets/images/Michi.png',
  vet:'assets/images/Veterinaria.png'
};

/* ═══════════════════════════════════════════════════════════════════
   §2b  PRELOADER
═══════════════════════════════════════════════════════════════════ */
function setLoadBar(pct) {
  const bar=document.getElementById('loadBar'), txt=document.getElementById('loadPct');
  if(bar) bar.style.width=pct+'%';
  if(txt) txt.textContent=Math.round(pct)+'%';
}
async function preloadImages() {
  const keys=Object.keys(IMAGE_ASSETS), total=keys.length; let n=0;
  const promises=keys.map(key=>new Promise(resolve=>{
    const img=new Image();
    const done=()=>{GS.images[key]=img;n++;setLoadBar((n/total)*100);resolve();};
    img.onload=done; img.onerror=done;
    img.src=IMAGE_ASSETS[key];
  }));
  // Esperamos las imágenes (máx. 8 s en conexiones lentas)
  await Promise.race([Promise.all(promises),new Promise(r=>setTimeout(r,8000))]);
}

/* ═══════════════════════════════════════════════════════════════════
   §3  AUDIO ENGINE — Web Audio con secuenciador en bucle
   - Los navegadores bloquean el sonido hasta el primer clic/tecla.
     unlockAudio() se llama en cada gesto y, si la música que debería
     sonar no está sonando, la arranca.
   - La música se programa por pasos con anticipación (look-ahead),
     así nunca se acaba ni se queda en una nota.
═══════════════════════════════════════════════════════════════════ */
const AUDIO = { ctx:null, master:null, music:null, wanted:null, noise:null };

function ensureAudio() {
  try {
    if (!AUDIO.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      AUDIO.ctx = new AC();
      AUDIO.master = AUDIO.ctx.createGain();
      AUDIO.master.gain.value = 0.55;
      AUDIO.master.connect(AUDIO.ctx.destination);
      const len = AUDIO.ctx.sampleRate * 0.5;
      AUDIO.noise = AUDIO.ctx.createBuffer(1, len, AUDIO.ctx.sampleRate);
      const d = AUDIO.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AUDIO.ctx.state !== 'running') {
      AUDIO.ctx.resume().then(() => { if (AUDIO.wanted && !AUDIO.music) startMusic(AUDIO.wanted); }).catch(()=>{});
    }
  } catch (e) {}
}
function unlockAudio() {
  ensureAudio();
  if (AUDIO.ctx && AUDIO.ctx.state === 'running' && AUDIO.wanted && !AUDIO.music) startMusic(AUDIO.wanted);
}
['pointerdown','keydown','touchend'].forEach(ev => window.addEventListener(ev, unlockAudio, { passive:true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockAudio(); });

/* ── Instrumentos ── */
function tone(dest, freq, t, dur, type, vol, attack = 0.01, release = 0.08) {
  const c = AUDIO.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function kick(dest, t, vol = 0.5, f0 = 160, f1 = 45) {
  const c = AUDIO.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.18);
}
function hat(dest, t, vol = 0.06, dur = 0.03, hp = 7000) {
  const c = AUDIO.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = AUDIO.noise; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.01);
}
function tap(dest, t, freq, vol, dur = 0.06) {
  const c = AUDIO.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
const N = n => 440 * Math.pow(2, (n - 69) / 12);  // nota MIDI → Hz

/* ── Pistas: cada una programa un "paso" (corchea/semicorchea) ── */
const TRACKS = {
  // Menú: pad suave + arpegio tranquilo (Dm – Bb – F – C)
  menu: {
    stepDur: 60 / 92 / 2,
    play(dest, step, t, sd) {
      const CH = [[50,53,57],[46,50,53],[41,45,48],[48,52,55]];
      const ch = CH[Math.floor(step / 16) % 4];
      if (step % 16 === 0) ch.forEach(n => tone(dest, N(n), t, sd * 16, 'sine', 0.06, 0.6, 1.2));
      if (step % 16 === 0) tone(dest, N(ch[0] - 12), t, sd * 16, 'triangle', 0.08, 0.3, 1.0);
      const arp = [0,1,2,1,2,0,1,2];
      if (step % 2 === 0) tone(dest, N(ch[arp[(step / 2) % 8]] + 12), t, sd * 1.8, 'triangle', 0.05, 0.01, 0.3);
      if (step % 32 === 28) tone(dest, N(ch[2] + 24), t, sd * 4, 'sine', 0.03, 0.02, 0.5);
    }
  },
  // Selección de personaje: rápido y alegre (C – Am – F – G)
  cs: {
    stepDur: 60 / 150 / 2,
    play(dest, step, t, sd) {
      const CH = [[60,64,67],[57,60,64],[53,57,60],[55,59,62]];
      const ch = CH[Math.floor(step / 8) % 4];
      const arp = [0,1,2,1];
      tone(dest, N(ch[arp[step % 4]] + 12), t, sd * 0.9, 'square', 0.035, 0.005, 0.05);
      if (step % 2 === 0) tone(dest, N(ch[0] - 24), t, sd * 1.8, 'sawtooth', 0.05, 0.005, 0.1);
      if (step % 4 === 0) kick(dest, t, 0.45);
      if (step % 4 === 2) hat(dest, t, 0.08, 0.08, 2500);
      hat(dest, t, 0.035);
    }
  },
  // En juego: maqam hijaz + darbuka; se intensifica cuando la veterinaria persigue
  game: {
    stepDur: 60 / 140 / 2,
    play(dest, step, t, sd) {
      const SC = [62,63,66,67,69,70,73,74];
      const MOT = [0,2,3,2,1,0,4,3, 2,3,5,4,3,2,1,0, 6,5,4,3,2,1,0,7, 4,3,2,1,2,1,0,0];
      const n = SC[MOT[step % 32]];
      if (step % 2 === 0 || step % 8 === 7) tone(dest, N(n), t, sd * 0.95, 'sawtooth', 0.035, 0.01, 0.05);
      if (step % 4 === 0) tone(dest, N(50), t, sd * 3.8, 'triangle', 0.07, 0.01, 0.2);
      if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6) kick(dest, t, 0.4, 210, 55);   // dum
      if (step % 8 === 2 || step % 8 === 5) tap(dest, t, 900, 0.12);                        // tek
      if (step % 2 === 1) hat(dest, t, 0.025);
      const chase = GS.vet && GS.vet.mode === 'chase' && !GS.gameResult;
      if (chase) { hat(dest, t + sd / 2, 0.04); if (step % 2 === 0) tone(dest, N(n + 12), t, sd * 0.5, 'square', 0.02, 0.005, 0.04); }
    }
  }
};

function startMusic(name) {
  const c = AUDIO.ctx; if (!c || c.state !== 'running' || !TRACKS[name]) return;
  stopMusic(true);
  const tr = TRACKS[name];
  const bus = c.createGain();
  bus.gain.setValueAtTime(0.0001, c.currentTime);
  bus.gain.linearRampToValueAtTime(1, c.currentTime + 0.4);
  bus.connect(AUDIO.master);
  const m = { name, bus, step:0, next:c.currentTime + 0.05, timer:null };
  const schedule = () => {
    if (AUDIO.music !== m) return;
    while (m.next < c.currentTime + 0.25) {
      try { tr.play(bus, m.step, m.next, tr.stepDur); } catch (e) {}
      m.step++; m.next += tr.stepDur;
    }
  };
  AUDIO.music = m;
  schedule();
  m.timer = setInterval(schedule, 40);
}
function stopMusic(keepWanted = false) {
  const m = AUDIO.music; AUDIO.music = null;
  if (!keepWanted) AUDIO.wanted = null;
  if (!m) return;
  clearInterval(m.timer);
  try {
    const c = AUDIO.ctx;
    m.bus.gain.cancelScheduledValues(c.currentTime);
    m.bus.gain.setValueAtTime(m.bus.gain.value, c.currentTime);
    m.bus.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.15);
    setTimeout(() => { try { m.bus.disconnect(); } catch (e) {} }, 400);
  } catch (e) {}
}
/** Pide una pista. Si el audio aún está bloqueado, sonará en el primer clic. */
function playMusic(name) {
  if (AUDIO.wanted === name && AUDIO.music && AUDIO.music.name === name) return;
  AUDIO.wanted = name;
  ensureAudio();
  if (AUDIO.ctx && AUDIO.ctx.state === 'running') startMusic(name);
}
function stopAll() { stopMusic(); }

/* ── Efectos ── */
function playSynthSFX(type) {
  ensureAudio(); const c = AUDIO.ctx; if (!c || c.state !== 'running') return;
  const t = c.currentTime, d = AUDIO.master;
  try {
    switch (type) {
      case 'bark': {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.14);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.2);
        break;
      }
      case 'meow': {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(500, t); o.frequency.linearRampToValueAtTime(820, t + 0.15); o.frequency.linearRampToValueAtTime(560, t + 0.4);
        g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.45);
        break;
      }
      case 'hide':   [700,520,380].forEach((f,i)=>tone(d,f,t+i*0.05,0.08,'sine',0.12)); hat(d,t,0.08,0.15,1500); break;
      case 'unhide': [380,520,700].forEach((f,i)=>tone(d,f,t+i*0.05,0.08,'sine',0.10)); break;
      case 'alert':  tone(d,880,t,0.09,'square',0.08); tone(d,1320,t+0.1,0.14,'square',0.08); break;
      case 'thud':   kick(d,t,0.35,120,50); hat(d,t,0.05,0.08,900); break;
      case 'hit':    tone(d,520,t,0.12,'sawtooth',0.15); tone(d,260,t+0.08,0.25,'sawtooth',0.15); hat(d,t,0.12,0.2,1200); break;
      case 'click':  tone(d,1200,t,0.04,'square',0.05); break;
    }
  } catch (e) {}
}
function playWinJingle() {
  ensureAudio(); const c = AUDIO.ctx; if (!c || c.state !== 'running') return;
  [523.25,659.25,783.99,1046.5,1318.5].forEach((f,i)=>tone(AUDIO.master,f,c.currentTime+i*0.13,0.3,'square',0.09,0.005,0.15));
}
function playLoseJingle() {
  ensureAudio(); const c = AUDIO.ctx; if (!c || c.state !== 'running') return;
  [440,392,349.23,261.63].forEach((f,i)=>tone(AUDIO.master,f,c.currentTime+i*0.26,0.34,'sawtooth',0.1,0.005,0.15));
}

/* ═══════════════════════════════════════════════════════════════════
   §4  ROUTER
═══════════════════════════════════════════════════════════════════ */
function changeScreen(screenId) {
  const ov=document.getElementById('resultOverlay'); if(ov) ov.remove();

  if (GS.screen === 'game' && screenId !== 'game') {
    if (GS.gameLoopId) { cancelAnimationFrame(GS.gameLoopId); GS.gameLoopId=null; }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup',   onKeyUp);
    showPausePanel(false);
  }

  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const target=document.getElementById(`screen-${screenId}`);
  if(target) target.classList.add('active');
  GS.screen=screenId;

  if (screenId==='mainmenu' || screenId==='howtoplay') playMusic('menu');
  else if (screenId==='charselect' || screenId==='confirm') playMusic('cs');
  else if (screenId==='game') startGameplay();
}

/* ═══════════════════════════════════════════════════════════════════
   §5  SELECCIÓN DE PERSONAJE + CARTA TIPO PvZ
═══════════════════════════════════════════════════════════════════ */

/**
 * Datos extendidos por personaje para la carta:
 * stats (0-100) y array de weaknesses.
 * Se mantiene separado de CHARACTERS para no violar la regla de preservación.
 */
const CHAR_CARD_DATA = {
  molly:  {
    num: '01',
    stats: [
      { icon:'⚡', label:'SPEED',   val: 78 },
      { icon:'🙈', label:'STEALTH', val: 55 },
      { icon:'💨', label:'SPRINT',  val: 88 },
      { icon:'🐾', label:'AGILITY', val: 70 },
    ],
    strengths: ['FAST SPRINTER','HIGH STAMINA'],
    weaknesses: ['LOUD PAWS','LOW STEALTH','LOVES CLOTHES'],
    accentH: '280',   // hue del halo HSL
  },
  agata: {
    num: '02',
    stats: [
      { icon:'⚡', label:'SPEED',   val: 82 },
      { icon:'🙈', label:'STEALTH', val: 90 },
      { icon:'💨', label:'SPRINT',  val: 72 },
      { icon:'🐾', label:'AGILITY', val: 85 },
    ],
    strengths: ['MAX STEALTH','AGILE CLIMBER'],
    weaknesses: ['NAIL CLIPPER FEAR','FREEZES IN OPEN'],
    accentH: '140',
  },
  martin: {
    num: '03',
    stats: [
      { icon:'⚡', label:'SPEED',   val: 65 },
      { icon:'🙈', label:'STEALTH', val: 72 },
      { icon:'💨', label:'SPRINT',  val: 95 },
      { icon:'🐾', label:'AGILITY', val: 60 },
    ],
    strengths: ['BURST SPRINT','DESERT BORN'],
    weaknesses: ['DEHYDRATES FAST','SLOW BASE SPEED'],
    accentH: '32',
  },
  michi: {
    num: '04',
    stats: [
      { icon:'⚡', label:'SPEED',   val: 92 },
      { icon:'🙈', label:'STEALTH', val: 80 },
      { icon:'💨', label:'SPRINT',  val: 68 },
      { icon:'🐾', label:'AGILITY', val: 95 },
    ],
    strengths: ['TOP SPEED','HYPER AGILE'],
    weaknesses: ['HATES WATER','SOAP PHOBIA'],
    accentH: '200',
  },
};

/**
 * showCharacterCard(charId)
 * Muestra la carta estilo Plants vs. Zombies durante 2.8 s
 * con halo de luz, stats, fortalezas y debilidades.
 * Usa la imagen ya cargada en GS.images[charId].
 * Al completarse llama a changeScreen('confirm').
 */
function showCharacterCard(charId) {
  const data   = CHARACTERS[charId];
  const extra  = CHAR_CARD_DATA[charId];
  if (!data || !extra) { changeScreen('confirm'); return; }

  // Eliminar carta previa si hubiera
  const existing = document.getElementById('charCardOverlay');
  if (existing) existing.remove();

  const H      = extra.accentH;                    // hue para el color del personaje
  const col    = `hsl(${H},80%,70%)`;              // color de acento
  const colDim = `hsla(${H},70%,55%,0.5)`;
  const colBg  = `hsla(${H},80%,8%,0.92)`;
  const colBorder = `hsla(${H},80%,65%,0.75)`;

  /* ── Overlay de pantalla completa ── */
  const overlay = document.createElement('div');
  overlay.id = 'charCardOverlay';
  Object.assign(overlay.style, {
    position:        'fixed',
    inset:           '0',
    zIndex:          '10000',
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'center',
    background:      'rgba(4,6,14,0.88)',
    fontFamily:      "'Press Start 2P', monospace",
    animation:       'ccFadeIn 0.35s ease-out both',
  });

  /* ── Halo de luz detrás de la carta ── */
  const halo = document.createElement('div');
  Object.assign(halo.style, {
    position:   'absolute',
    width:       '340px',
    height:      '480px',
    borderRadius:'50%',
    background:  `radial-gradient(ellipse at 50% 55%,
                    hsla(${H},80%,55%,0.50) 0%,
                    hsla(${H},70%,45%,0.18) 45%,
                    transparent 72%)`,
    animation:   'ccPulse 2.2s ease-in-out infinite',
    pointerEvents:'none',
  });

  /* ── Carta principal ── */
  const card = document.createElement('div');
  Object.assign(card.style, {
    position:     'relative',
    width:        '230px',
    background:   `linear-gradient(165deg,
                    hsla(${H},60%,6%,1) 0%,
                    hsla(${H},55%,14%,1) 42%,
                    hsla(${H},60%,6%,1) 100%)`,
    border:       `2px solid ${colBorder}`,
    borderRadius: '14px',
    boxShadow:    `0 0 32px hsla(${H},80%,55%,0.45),
                   0 0 70px hsla(${H},80%,45%,0.15),
                   inset 0 1px 0 rgba(255,255,255,0.10)`,
    overflow:     'hidden',
    animation:    'ccFloat 3s ease-in-out infinite, ccSlideUp 0.4s ease-out both',
    zIndex:       '1',
  });

  /* ── Brillo de barrido ("shine") ── */
  const shine = document.createElement('div');
  Object.assign(shine.style, {
    position:   'absolute',
    top:        '0',
    left:       '-60%',
    width:      '38%',
    height:     '100%',
    background: 'linear-gradient(105deg,transparent 38%,rgba(255,255,255,0.08) 50%,transparent 62%)',
    animation:  'ccShine 3.5s ease-in-out infinite',
    pointerEvents: 'none',
    zIndex:     '10',
  });

  /* ── Línea de brillo en el borde superior ── */
  const topGlow = document.createElement('div');
  Object.assign(topGlow.style, {
    position:    'absolute',
    top:         '-1px',
    left:        '18%',
    right:       '18%',
    height:      '2px',
    background:  `linear-gradient(90deg,transparent,${col},transparent)`,
    borderRadius:'50%',
  });

  /* ── Helper para construir texto ── */
  function mkTxt(tag, text, styles) {
    const el = document.createElement(tag);
    el.textContent = text;
    Object.assign(el.style, styles);
    return el;
  }

  /* ── Cabecera: badge tipo + número ── */
  const header = document.createElement('div');
  Object.assign(header.style, {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    padding:        '10px 13px 5px',
    position:       'relative',
    zIndex:         '2',
  });
  const badge = mkTxt('span', data.type, {
    fontSize:        '5px',
    color:           col,
    background:      `hsla(${H},80%,40%,0.18)`,
    border:          `1px solid hsla(${H},70%,55%,0.38)`,
    padding:         '3px 7px',
    borderRadius:    '4px',
    letterSpacing:   '0.07em',
  });
  const num = mkTxt('span', '#' + extra.num, {
    fontSize: '6px',
    color:    colDim,
  });
  header.appendChild(badge);
  header.appendChild(num);

  /* ── Área de retrato (imagen del personaje) ── */
  const portrait = document.createElement('div');
  Object.assign(portrait.style, {
    width:      '100%',
    height:     '148px',
    display:    'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    background: `radial-gradient(ellipse at 50% 85%, hsla(${H},80%,40%,0.22) 0%, transparent 68%)`,
    position:   'relative',
    zIndex:     '2',
  });

  const img = GS.images[charId];
  if (img && img.complete && img.naturalWidth > 0) {
    // Imagen real del personaje ya cargada
    const imgEl = document.createElement('img');
    imgEl.src   = img.src;
    Object.assign(imgEl.style, {
      height:       '130px',
      width:        'auto',
      objectFit:    'contain',
      mixBlendMode: 'lighten',          // elimina el fondo negro de la foto
      marginBottom: '6px',
      filter:       `drop-shadow(0 0 14px hsla(${H},80%,60%,0.7))`,
    });
    portrait.appendChild(imgEl);
  } else {
    // Fallback: emoji + nombre si la imagen no cargó
    const fb = document.createElement('div');
    Object.assign(fb.style, {
      fontSize:    '52px',
      marginBottom:'10px',
      filter:      `drop-shadow(0 0 10px hsla(${H},80%,60%,0.7))`,
    });
    fb.textContent = data.type.slice(0,2);
    portrait.appendChild(fb);
  }

  /* ── Nombre y mapa ── */
  const nameRow = document.createElement('div');
  Object.assign(nameRow.style, { padding:'6px 13px 4px', position:'relative', zIndex:'2' });
  nameRow.appendChild(mkTxt('div', data.name, {
    fontSize:    '12px',
    color:       col,
    textShadow:  `0 0 14px hsla(${H},80%,60%,0.8)`,
    letterSpacing:'0.1em',
  }));
  nameRow.appendChild(mkTxt('div', `📍 ${data.mapName}  ·  ${data.reward}`, {
    fontSize:  '5.5px',
    color:     colDim,
    marginTop: '3px',
    letterSpacing: '0.05em',
  }));

  /* ── Divisor ── */
  function mkDivider() {
    const d = document.createElement('div');
    Object.assign(d.style, {
      height:     '1px',
      background: `linear-gradient(90deg,transparent,hsla(${H},70%,55%,0.38),transparent)`,
      margin:     '4px 13px',
    });
    return d;
  }

  /* ── Stats ── */
  const statsWrap = document.createElement('div');
  Object.assign(statsWrap.style, {
    padding:  '5px 13px',
    display:  'flex',
    flexDirection: 'column',
    gap:      '4px',
    position: 'relative',
    zIndex:   '2',
  });
  extra.stats.forEach(s => {
    const row = document.createElement('div');
    Object.assign(row.style, { display:'flex', alignItems:'center', gap:'6px' });

    const icon = mkTxt('span', s.icon, { fontSize:'8px', width:'14px', textAlign:'center' });

    const lbl = mkTxt('span', s.label, {
      fontSize:    '5px',
      color:       colDim,
      width:       '48px',
      letterSpacing:'0.04em',
    });

    const barWrap = document.createElement('div');
    Object.assign(barWrap.style, {
      flex:'1', height:'5px',
      background:`hsla(${H},60%,30%,0.25)`,
      borderRadius:'3px', overflow:'hidden',
    });
    const barFill = document.createElement('div');
    Object.assign(barFill.style, {
      width:        '0%',
      height:       '100%',
      borderRadius: '3px',
      background:   `linear-gradient(90deg, hsla(${H},70%,35%,1), hsla(${H},90%,65%,1))`,
      transition:   `width 0.6s cubic-bezier(0.4,0,0.2,1)`,
    });
    barWrap.appendChild(barFill);

    const valEl = mkTxt('span', s.val, {
      fontSize:'5px', color:col, width:'18px', textAlign:'right',
    });

    row.appendChild(icon); row.appendChild(lbl);
    row.appendChild(barWrap); row.appendChild(valEl);
    statsWrap.appendChild(row);

    // Animar barra después de un frame
    requestAnimationFrame(() => requestAnimationFrame(() => {
      barFill.style.width = s.val + '%';
    }));
  });

  /* ── Strengths ── */
  const strWrap = document.createElement('div');
  Object.assign(strWrap.style, { padding:'4px 13px 0', position:'relative', zIndex:'2' });
  strWrap.appendChild(mkTxt('div', '✦ STRENGTHS', {
    fontSize:'5px', color:`hsla(${H},80%,68%,0.75)`,
    letterSpacing:'0.07em', marginBottom:'3px',
  }));
  const strTags = document.createElement('div');
  Object.assign(strTags.style, { display:'flex', flexWrap:'wrap', gap:'3px' });
  extra.strengths.forEach(t => {
    strTags.appendChild(mkTxt('span', t, {
      fontSize:'4.5px', padding:'2px 5px',
      borderRadius:'3px',
      background:`hsla(${H},80%,40%,0.18)`,
      border:`1px solid hsla(${H},70%,55%,0.38)`,
      color:col,
    }));
  });
  strWrap.appendChild(strTags);

  /* ── Weaknesses ── */
  const weakWrap = document.createElement('div');
  Object.assign(weakWrap.style, { padding:'4px 13px 10px', position:'relative', zIndex:'2' });
  weakWrap.appendChild(mkTxt('div', '⚠ WEAKNESSES', {
    fontSize:'5px', color:'rgba(255,120,100,0.75)',
    letterSpacing:'0.07em', marginBottom:'3px',
  }));
  const weakTags = document.createElement('div');
  Object.assign(weakTags.style, { display:'flex', flexWrap:'wrap', gap:'3px' });
  extra.weaknesses.forEach(t => {
    weakTags.appendChild(mkTxt('span', t, {
      fontSize:'4.5px', padding:'2px 5px',
      borderRadius:'3px',
      background:'rgba(255,60,60,0.12)',
      border:'1px solid rgba(255,80,80,0.32)',
      color:'rgba(255,160,150,0.9)',
    }));
  });
  weakWrap.appendChild(weakTags);

  /* ── Label de cuenta regresiva ── */
  const cntLabel = mkTxt('div', '▶ BATTLE STARTS IN 2s...', {
    position:       'absolute',
    bottom:         '-38px',
    left:           '50%',
    transform:      'translateX(-50%)',
    fontSize:       '6px',
    color:          `hsla(${H},70%,65%,0.7)`,
    letterSpacing:  '0.08em',
    whiteSpace:     'nowrap',
    animation:      'ccBlink 1s step-end infinite',
    zIndex:         '2',
  });

  /* ── Inyectar @keyframes una sola vez en <head> ── */
  if (!document.getElementById('charCardStyles')) {
    const st = document.createElement('style');
    st.id = 'charCardStyles';
    st.textContent = `
      @keyframes ccFadeIn   { from{opacity:0} to{opacity:1} }
      @keyframes ccSlideUp  { from{opacity:0;transform:translateY(28px) scale(0.93)} to{opacity:1;transform:translateY(0) scale(1)} }
      @keyframes ccFloat    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
      @keyframes ccPulse    { 0%,100%{transform:scale(1);opacity:0.82} 50%{transform:scale(1.09);opacity:1} }
      @keyframes ccShine    { 0%{left:-60%} 100%{left:145%} }
      @keyframes ccBlink    { 0%,100%{opacity:1} 50%{opacity:0.25} }
      @keyframes ccFadeOut  { from{opacity:1;transform:scale(1)} to{opacity:0;transform:scale(1.06)} }
    `;
    document.head.appendChild(st);
  }

  /* ── Montar todo ── */
  card.appendChild(shine);
  card.appendChild(topGlow);
  card.appendChild(header);
  card.appendChild(portrait);
  card.appendChild(nameRow);
  card.appendChild(mkDivider());
  card.appendChild(statsWrap);
  card.appendChild(mkDivider());
  card.appendChild(strWrap);
  card.appendChild(mkDivider());
  card.appendChild(weakWrap);
  card.appendChild(cntLabel);

  overlay.appendChild(halo);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  /* ── Auto-dismiss tras 2.8 s con fade-out ── */
  const SHOW_MS = 2800;
  setTimeout(() => {
    // Fade-out de la carta
    overlay.style.animation = 'ccFadeOut 0.35s ease-in both';
    setTimeout(() => {
      overlay.remove();
      // Rellenar pantalla de confirmación y cambiar
      const av = document.getElementById('confirmAvatar');
      if (av) av.src = data.imgPath;
      document.getElementById('confirmName').textContent = data.name;
      document.getElementById('confirmName').className   = `confirm-name ${charId}-text`;
      document.getElementById('confirmLevel').textContent = data.type;
      document.getElementById('confirmObj').textContent  =
        `LOCATION: ${data.mapName}\n• OBJECTIVE: ${data.mission}`;
      changeScreen('confirm');
    }, 360);
  }, SHOW_MS);
}

function selectCharacter(charId){
  const data = CHARACTERS[charId]; if (!data) return;
  // Evita que un segundo clic mientras se muestra la carta mezcle personajes
  if (document.getElementById('charCardOverlay')) return;
  GS.char = data;
  playSynthSFX(charId === 'molly' ? 'bark' : 'meow');
  // Mostrar carta antes de la pantalla de confirmación
  showCharacterCard(charId);
}

function bindCharCards(){
  document.querySelectorAll('.quad').forEach(card=>{
    const id=card.getAttribute('data-char');
    card.addEventListener('click',()=>{ ensureAudio(); selectCharacter(id); });
  });
}


/* ═══════════════════════════════════════════════════════════════════
   §6  MAPA: escondites por personaje
═══════════════════════════════════════════════════════════════════ */
const HIDING_LAYOUTS = {
  molly:[
    {x:190,y:190,w:280,h:145,label:'BED',      color:'#8a5cf6',type:'bed'    },
    {x:670,y:405,w:320,h:125,label:'SOFA',     color:'#7c4dff',type:'couch'  },
    {x:1080,y:195,w:155,h:215,label:'CABINET', color:'#5e35b1',type:'cabinet'},
    {x:375,y:675,w:215,h:135,label:'BED 2',    color:'#8a5cf6',type:'bed'    },
    {x:875,y:835,w:280,h:125,label:'SOFA 2',   color:'#7c4dff',type:'couch'  },
    {x:190,y:875,w:155,h:195,label:'WARDROBE', color:'#5e35b1',type:'cabinet'},
  ],
  agata:[
    {x:265,y:225,w:100,h:250,label:'TRUNK', color:'#5d4037',type:'trunk'},
    {x:600,y:365,w:240,h:115,label:'BUSH',  color:'#2e7d32',type:'bush' },
    {x:1010,y:235,w:110,h:255,label:'TRUNK',color:'#5d4037',type:'trunk'},
    {x:385,y:685,w:255,h:125,label:'BUSH',  color:'#388e3c',type:'bush' },
    {x:1135,y:625,w:95,h:245,label:'TRUNK', color:'#4e342e',type:'trunk'},
    {x:685,y:835,w:215,h:115,label:'BUSH',  color:'#2e7d32',type:'bush' },
  ],
  martin:[
    {x:235,y:225,w:320,h:95, label:'WALL',  color:'#795548',type:'wall'  },
    {x:735,y:305,w:80,h:240, label:'COLUMN',color:'#8d6e63',type:'column'},
    {x:935,y:215,w:80,h:240, label:'COLUMN',color:'#8d6e63',type:'column'},
    {x:1175,y:405,w:145,h:145,label:'WELL', color:'#6d4c41',type:'well'  },
    {x:335,y:685,w:300,h:95, label:'WALL 2',color:'#795548',type:'wall'  },
    {x:785,y:835,w:175,h:90, label:'DUNE',  color:'#c8a165',type:'dune'  },
  ],
  michi:[
    {x:165,y:195,w:340,h:145,label:'BATHTUB', color:'#0288d1',type:'tub'   },
    {x:685,y:335,w:145,h:185,label:'BASKET',  color:'#00838f',type:'basket'},
    {x:1035,y:225,w:275,h:95,label:'SHELF',   color:'#006064',type:'shelf' },
    {x:335,y:705,w:320,h:135,label:'BATHTUB 2',color:'#0288d1',type:'tub'  },
    {x:885,y:785,w:145,h:185,label:'BASKET 2',color:'#00838f',type:'basket'},
    {x:1135,y:585,w:275,h:95,label:'SHELF 2', color:'#006064',type:'shelf' },
  ]
};

function setupGameMap(){
  resetGameState(false);
  const id = GS.char ? GS.char.id : 'molly';
  GS.hidingObjects = HIDING_LAYOUTS[id].map(o => ({...o}));
  initSceneFx(id);
}

/* ── utilidades ── */
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const lerp  = (a,b,t) => a + (b - a) * t;
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function rrect(c,x,y,w,h,r){ c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,h,r); else c.rect(x,y,w,h); }
function charId(){ return GS.char ? GS.char.id : 'molly'; }

/* ═══════════════════════════════════════════════════════════════════
   §7  CANVAS NÍTIDO + SPRITES DE ALTA CALIDAD
═══════════════════════════════════════════════════════════════════ */
const VIEW = { cW:0, cH:0, dpr:1, zoom:1, scale:0 };
const STATIC = { layer:null, id:null, scale:0 };
let SPRITE_CACHE = {};

function resizeCanvas(){
  const canvas = document.getElementById('gameCanvas'); if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cW = window.innerWidth, cH = window.innerHeight;
  canvas.width = Math.round(cW * dpr); canvas.height = Math.round(cH * dpr);
  VIEW.cW = cW; VIEW.cH = cH; VIEW.dpr = dpr;
  // En pantallas pequeñas alejamos un poco la cámara para ver más mapa
  VIEW.zoom = clamp(Math.min(cW / 1000, cH / 680), 0.55, 1);
  const scale = dpr * VIEW.zoom;
  if (Math.abs(scale - VIEW.scale) > 0.01) { VIEW.scale = scale; SPRITE_CACHE = {}; STATIC.layer = null; }
}

// Caja visible de cada PNG (las imágenes tienen mucho margen transparente)
const KNOWN_BOX = { agata:[36,74,449,422], martin:[50,94,440,453], michi:[112,60,350,440], molly:[141,59,357,446], vet:[152,42,337,473] };
const SPRITE_BOX = {};
function spriteBox(key, img){
  if (SPRITE_BOX[key]) return SPRITE_BOX[key];
  let box = null;
  try {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let x0=c.width, y0=c.height, x1=0, y1=0;
    for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) {
      if (d[(y * c.width + xx) * 4 + 3] > 20) { if(xx<x0)x0=xx; if(xx>x1)x1=xx; if(y<y0)y0=y; if(y>y1)y1=y; }
    }
    if (x1 > x0) box = [x0, y0, x1 + 2, y1 + 2];
  } catch (e) {}
  if (!box) box = KNOWN_BOX[key] || [0, 0, img.naturalWidth, img.naturalHeight];
  return (SPRITE_BOX[key] = { x:box[0], y:box[1], w:box[2]-box[0], h:box[3]-box[1] });
}
/** Devuelve un canvas ya escalado al tamaño exacto en pantalla (reducción por pasos = nítido). */
function getSprite(key, worldH){
  const ck = key + '_' + worldH;
  if (SPRITE_CACHE[ck]) return SPRITE_CACHE[ck];
  const img = GS.images[key];
  if (!img || !img.complete || !img.naturalWidth) return null;
  const b = spriteBox(key, img);
  const worldW = worldH * b.w / b.h;
  const tH = Math.max(1, Math.round(worldH * VIEW.scale)), tW = Math.max(1, Math.round(worldW * VIEW.scale));
  let cur = document.createElement('canvas'); cur.width = b.w; cur.height = b.h;
  let cx = cur.getContext('2d'); cx.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  while (cur.height / 2 >= tH * 1.4) {
    const nx = document.createElement('canvas'); nx.width = Math.round(cur.width / 2); nx.height = Math.round(cur.height / 2);
    const nc = nx.getContext('2d'); nc.imageSmoothingQuality = 'high'; nc.drawImage(cur, 0, 0, nx.width, nx.height); cur = nx;
  }
  const out = document.createElement('canvas'); out.width = tW; out.height = tH;
  const oc = out.getContext('2d'); oc.imageSmoothingQuality = 'high'; oc.drawImage(cur, 0, 0, tW, tH);
  return (SPRITE_CACHE[ck] = { cv:out, w:worldW, h:worldH });
}

/* ═══════════════════════════════════════════════════════════════════
   §7A  ESCENARIOS — capa estática (se dibuja una vez) + capa animada
═══════════════════════════════════════════════════════════════════ */
function getStaticLayer(){
  const id = charId();
  if (STATIC.layer && STATIC.id === id) return STATIC.layer;
  const W = GS.map.width, H = GS.map.height;
  const S = clamp(VIEW.scale || 1, 0.6, 2);
  const cv = document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(H * S);
  const g = cv.getContext('2d'); g.scale(S, S);
  g.imageSmoothingQuality = 'high';
  const R = rng({molly:11,agata:23,martin:37,michi:51}[id]);
  STATIC_DRAW[id](g, R, W, H, S);
  GS.hidingObjects.forEach(o => { drawObjectShadow(g, o, S); renderHidingObject(g, o); });
  if (STATIC_TOP[id]) STATIC_TOP[id](g, R, W, H);
  STATIC.layer = cv; STATIC.id = id; STATIC.scale = S;
  return cv;
}

function drawObjectShadow(g, o, S){
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 20 * S; g.shadowOffsetX = 6 * S; g.shadowOffsetY = 10 * S;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  if (o.type === 'bush' || o.type === 'well' || o.type === 'dune') {
    g.beginPath(); g.ellipse(o.x + o.w/2, o.y + o.h*0.6, o.w*0.5, o.h*0.45, 0, 0, Math.PI*2); g.fill();
  } else if (o.type === 'trunk') {
    g.beginPath(); g.ellipse(o.x + o.w/2 + 20, o.y + o.h*0.4, o.w*1.1, o.h*0.55, 0, 0, Math.PI*2); g.fill();
  } else { rrect(g, o.x, o.y, o.w, o.h, 8); g.fill(); }
  g.restore();
}

/* ── Helpers de dibujo compartidos ── */
function woodPlanks(g, R, x0, y0, W, H, PH, hue){
  for (let y = y0; y < y0 + H; y += PH) {
    let x = x0 - R() * 200;
    while (x < x0 + W) {
      const len = 150 + R() * 190, l = 28 + R() * 9;
      const gr = g.createLinearGradient(0, y, 0, y + PH);
      gr.addColorStop(0, `hsl(${hue + R()*6},${40 + R()*12}%,${l + 3}%)`);
      gr.addColorStop(1, `hsl(${hue + R()*6},${40 + R()*12}%,${l - 2}%)`);
      g.fillStyle = gr; g.fillRect(x, y, len, PH);
      g.strokeStyle = `rgba(45,22,8,${0.12 + R()*0.12})`; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const yy = y + 6 + R() * (PH - 12);
        g.beginPath(); g.moveTo(x + 4, yy);
        g.bezierCurveTo(x + len*0.3, yy + (R()-0.5)*8, x + len*0.6, yy + (R()-0.5)*8, x + len - 4, yy + (R()-0.5)*4); g.stroke();
      }
      if (R() < 0.25) { // nudo de madera
        const kx = x + 20 + R()*(len-40), ky = y + PH/2;
        g.strokeStyle = 'rgba(50,25,10,0.3)';
        for (let r = 2; r < 9; r += 3) { g.beginPath(); g.ellipse(kx, ky, r*1.8, r*0.8, 0, 0, Math.PI*2); g.stroke(); }
      }
      g.fillStyle = 'rgba(25,12,4,0.6)'; g.fillRect(x + len - 1.5, y, 1.5, PH);
      x += len;
    }
    g.fillStyle = 'rgba(25,12,4,0.55)'; g.fillRect(x0, y + PH - 1.5, W, 1.5);
    g.fillStyle = 'rgba(255,225,180,0.07)'; g.fillRect(x0, y, W, 2);
  }
}
function plantPot(g, x, y, R, s = 1){
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(6, 10, 34, 14, 0, 0, Math.PI*2); g.fill();
  const pg = g.createRadialGradient(-8, -8, 4, 0, 0, 30); pg.addColorStop(0,'#e0825a'); pg.addColorStop(1,'#9c4321');
  g.fillStyle = pg; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI*2); g.fill();
  g.fillStyle = '#4a2c1a'; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI*2); g.fill();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + R()*0.3, L = 34 + R()*18;
    g.save(); g.rotate(a);
    const lg = g.createLinearGradient(0, 0, L, 0); lg.addColorStop(0,'#1f6b2e'); lg.addColorStop(1,'#4cb35a');
    g.fillStyle = lg; g.beginPath(); g.ellipse(L/2, 0, L/2, 8 + R()*4, 0, 0, Math.PI*2); g.fill();
    g.strokeStyle = 'rgba(200,255,200,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(4, 0); g.lineTo(L - 4, 0); g.stroke();
    g.restore();
  }
  g.restore();
}
function sunGlow(g, x, y, r, col){
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI*2); g.fill();
}

/* ══ CASA (Molly) ══ */
const HOUSE_WINDOWS = [300, 760, 1240];
function drawHouse(g, R, W, H){
  woodPlanks(g, R, 0, 0, W, H, 46, 26);
  // Alfombra principal
  const rx = 290, ry = 560, rw = 560, rh = 230;
  g.fillStyle = 'rgba(0,0,0,0.25)'; rrect(g, rx+6, ry+8, rw, rh, 10); g.fill();
  g.fillStyle = '#6b1b2a'; rrect(g, rx, ry, rw, rh, 10); g.fill();
  g.fillStyle = '#8e2436'; g.fillRect(rx+14, ry+14, rw-28, rh-28);
  g.strokeStyle = '#e8c27a'; g.lineWidth = 4; g.strokeRect(rx+22, ry+22, rw-44, rh-44);
  g.strokeStyle = '#2a3e6b'; g.lineWidth = 8; g.strokeRect(rx+34, ry+34, rw-68, rh-68);
  for (let i = 0; i < 7; i++) {
    const cx = rx + 80 + i * (rw-160)/6, cy = ry + rh/2;
    g.fillStyle = i % 2 ? '#e8c27a' : '#2a3e6b';
    g.beginPath(); g.moveTo(cx, cy-34); g.lineTo(cx+22, cy); g.lineTo(cx, cy+34); g.lineTo(cx-22, cy); g.closePath(); g.fill();
    g.fillStyle = '#8e2436'; g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI*2); g.fill();
  }
  g.strokeStyle = '#efe2c4'; g.lineWidth = 2;
  for (let y = ry + 6; y < ry + rh - 4; y += 7) {
    g.beginPath(); g.moveTo(rx, y); g.lineTo(rx - 10, y + 2); g.stroke();
    g.beginPath(); g.moveTo(rx + rw, y); g.lineTo(rx + rw + 10, y + 2); g.stroke();
  }
  // Alfombra redonda junto a la salida
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(1436, 168, 110, 60, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#3f7f8f'; g.beginPath(); g.ellipse(1430, 160, 110, 60, 0, 0, Math.PI*2); g.fill();
  g.strokeStyle = '#9fd3dc'; g.lineWidth = 3;
  [90,70,50].forEach(r => { g.beginPath(); g.ellipse(1430, 160, r, r*0.55, 0, 0, Math.PI*2); g.stroke(); });
  // Cama de perro con hueso
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(1336, 1030, 92, 58, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#7a3e9d'; g.beginPath(); g.ellipse(1330, 1022, 92, 58, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#c9a3e6'; g.beginPath(); g.ellipse(1330, 1028, 68, 40, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#fff6e5';
  g.fillRect(1306, 1022, 48, 10);
  [[1306,1022],[1306,1032],[1354,1022],[1354,1032]].forEach(([bx,by]) => { g.beginPath(); g.arc(bx, by, 7, 0, Math.PI*2); g.fill(); });
  // Platos de comida y agua
  [[560,1110,'#c62828','#8d5a2b'],[640,1110,'#1565c0','#64b5f6']].forEach(([bx,by,c1,c2]) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(bx+3, by+5, 32, 20, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = c1; g.beginPath(); g.ellipse(bx, by, 32, 20, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = c2; g.beginPath(); g.ellipse(bx, by, 22, 13, 0, 0, Math.PI*2); g.fill();
  });
  // Ropa tirada (Molly guarda la ropa)
  const shirtCols = ['#ef5350','#42a5f5','#ffca28','#66bb6a','#ab47bc'];
  for (let i = 0; i < 6; i++) {
    const sx = 120 + R()*1350, sy = 380 + R()*700;
    if (GS.hidingObjects.some(o => sx > o.x-50 && sx < o.x+o.w+50 && sy > o.y-50 && sy < o.y+o.h+50)) continue;
    g.save(); g.translate(sx, sy); g.rotate((R()-0.5)*1.4);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-20, -14, 46, 36);
    g.fillStyle = shirtCols[i % 5];
    g.beginPath(); g.moveTo(-14,-16); g.lineTo(-30,-6); g.lineTo(-22,4); g.lineTo(-14,-2); g.lineTo(-14,20); g.lineTo(14,20); g.lineTo(14,-2); g.lineTo(22,4); g.lineTo(30,-6); g.lineTo(14,-16); g.lineTo(6,-12); g.lineTo(-6,-12); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }
  [[340,535,'#e91e63'],[1010,1120,'#2196F3'],[1110,705,'#ff5722'],[760,300,'#8bc34a']].forEach(([sx,sy,sc]) => {
    g.save(); g.translate(sx, sy); g.rotate(-0.3); g.fillStyle = sc;
    rrect(g, -18, -7, 30, 14, 6); g.fill(); rrect(g, 4, -7, 12, 22, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-18, -7, 6, 14); g.restore();
  });
  // Lámpara de pie (vista desde arriba)
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(98, 642, 34, 0, Math.PI*2); g.fill();
  const lg = g.createRadialGradient(90, 630, 4, 92, 636, 34); lg.addColorStop(0,'#fff8e1'); lg.addColorStop(1,'#d8b46a');
  g.fillStyle = lg; g.beginPath(); g.arc(92, 636, 32, 0, Math.PI*2); g.fill();
  // Plantas
  plantPot(g, 90, 1110, R); plantPot(g, 1515, 1105, R); plantPot(g, 1520, 640, R, 0.9); plantPot(g, 640, 110, R, 0.8);
  // Paredes
  const wall = g.createLinearGradient(0, 0, 0, 64);
  wall.addColorStop(0, '#d7c3ad'); wall.addColorStop(1, '#efe3d3');
  g.fillStyle = wall; g.fillRect(0, 0, W, 64);
  g.fillStyle = 'rgba(160,120,90,0.15)'; for (let x = 0; x < W; x += 28) g.fillRect(x, 0, 12, 56);
  g.fillStyle = '#7b5537'; g.fillRect(0, 56, W, 10);
  g.fillStyle = '#5a3a24'; g.fillRect(0, 64, W, 3);
  ['left','right','bottom'].forEach(side => {
    g.fillStyle = '#e6d6c3';
    if (side === 'left') g.fillRect(0, 0, 30, H); else if (side === 'right') g.fillRect(W-30, 0, 30, H); else g.fillRect(0, H-30, W, 30);
    g.fillStyle = '#7b5537';
    if (side === 'left') g.fillRect(28, 64, 6, H); else if (side === 'right') g.fillRect(W-34, 64, 6, H); else g.fillRect(0, H-34, W, 6);
  });
  // Ventanas
  HOUSE_WINDOWS.forEach(wx => {
    g.fillStyle = '#f5f5f5'; g.fillRect(wx-82, 4, 164, 52);
    const sky = g.createLinearGradient(0, 8, 0, 52); sky.addColorStop(0,'#7cc4ff'); sky.addColorStop(1,'#d6f0ff');
    g.fillStyle = sky; g.fillRect(wx-74, 9, 148, 42);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(wx-30, 26, 20, 7, 0, 0, Math.PI*2); g.fill(); g.beginPath(); g.ellipse(wx+28, 36, 16, 5, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = '#f5f5f5'; g.fillRect(wx-3, 9, 6, 42); g.fillRect(wx-74, 28, 148, 4);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(wx-70, 48); g.lineTo(wx-50, 12); g.lineTo(wx-40, 12); g.lineTo(wx-60, 48); g.fill();
  });
}

/* ══ BOSQUE (Agata) ══ */
const streamX = y => 780 + 48 * Math.sin(y / 140) + 18 * Math.sin(y / 53 + 1);
function forestPath(t){
  const P = [[110,170],[520,640],[1050,40],[1450,120]], u = 1 - t;
  return [u*u*u*P[0][0] + 3*u*u*t*P[1][0] + 3*u*t*t*P[2][0] + t*t*t*P[3][0],
          u*u*u*P[0][1] + 3*u*u*t*P[1][1] + 3*u*t*t*P[2][1] + t*t*t*P[3][1]];
}
function drawForest(g, R, W, H){
  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#2f6b2f'); base.addColorStop(0.5, '#3b7d34'); base.addColorStop(1, '#295d2a');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) {
    const x = R()*W, y = R()*H, r = 20 + R()*70;
    g.fillStyle = `hsla(${95 + R()*40},${35 + R()*25}%,${18 + R()*22}%,${0.12 + R()*0.18})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R()*0.5), R()*3, 0, Math.PI*2); g.fill();
  }
  // hojas caídas
  for (let i = 0; i < 260; i++) {
    const x = R()*W, y = R()*H;
    g.save(); g.translate(x, y); g.rotate(R()*6.28);
    g.fillStyle = `hsla(${25 + R()*35},70%,${35 + R()*20}%,0.75)`;
    g.beginPath(); g.ellipse(0, 0, 6, 3, 0, 0, Math.PI*2); g.fill(); g.restore();
  }
  // Arroyo
  g.lineCap = 'round'; g.lineJoin = 'round';
  const streamLine = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let y = -20; y <= H + 20; y += 10) { const x = streamX(y); y < -10 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); };
  streamLine(96, '#4b3a22'); streamLine(80, '#6e5a3a'); streamLine(64, '#1f6f8b'); streamLine(44, '#2a8fb0'); streamLine(18, 'rgba(160,225,245,0.35)');
  for (let i = 0; i < 40; i++) { // piedras en las orillas
    const y = R()*H, side = R() < 0.5 ? -1 : 1, x = streamX(y) + side * (36 + R()*14);
    g.fillStyle = `hsl(30,8%,${40 + R()*25}%)`; g.beginPath(); g.ellipse(x, y, 6 + R()*8, 5 + R()*5, R()*3, 0, Math.PI*2); g.fill();
  }
  // Sendero de tierra
  const pathStroke = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 60; i++) { const [x,y] = forestPath(i/60); i ? g.lineTo(x,y) : g.moveTo(x,y); } g.stroke(); };
  pathStroke(84, 'rgba(60,40,20,0.5)'); pathStroke(70, '#7a5634'); pathStroke(50, '#94693f');
  for (let i = 0; i < 220; i++) {
    const [x, y] = forestPath(R()), ox = (R()-0.5)*56, oy = (R()-0.5)*56;
    g.fillStyle = `hsla(30,${20 + R()*20}%,${40 + R()*30}%,0.8)`; g.beginPath(); g.arc(x+ox, y+oy, 1.5 + R()*3, 0, Math.PI*2); g.fill();
  }
  // Puente donde el sendero cruza el arroyo
  let best = 0, bd = 1e9;
  for (let i = 0; i <= 200; i++) { const [x,y] = forestPath(i/200), d = Math.abs(x - streamX(y)); if (d < bd) { bd = d; best = i/200; } }
  const [bx, by] = forestPath(best), [bx2, by2] = forestPath(Math.min(1, best + 0.01));
  const ang = Math.atan2(by2 - by, bx2 - bx);
  g.save(); g.translate(bx, by); g.rotate(ang);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-66, -36, 140, 80);
  for (let px = -70; px < 70; px += 14) {
    g.fillStyle = `hsl(28,${35 + R()*10}%,${30 + R()*10}%)`; g.fillRect(px, -38, 12, 76);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 11, -38, 1, 76);
  }
  g.fillStyle = '#4e3423'; g.fillRect(-72, -42, 144, 7); g.fillRect(-72, 35, 144, 7);
  g.restore();
  // Rocas con musgo
  for (let i = 0; i < 14; i++) {
    const x = 80 + R()*(W-160), y = 120 + R()*(H-200);
    if (Math.abs(x - streamX(y)) < 80) continue;
    const r = 14 + R()*18;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x+5, y+6, r*1.2, r*0.8, 0, 0, Math.PI*2); g.fill();
    const rg = g.createRadialGradient(x - r*0.4, y - r*0.4, 2, x, y, r*1.2); rg.addColorStop(0,'#a3a3a3'); rg.addColorStop(1,'#4b4b4b');
    g.fillStyle = rg; g.beginPath(); g.ellipse(x, y, r*1.2, r*0.85, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = 'rgba(80,150,60,0.7)'; g.beginPath(); g.ellipse(x - r*0.2, y - r*0.45, r*0.8, r*0.35, -0.2, 0, Math.PI*2); g.fill();
  }
  // Tronco caído
  g.save(); g.translate(1320, 1040); g.rotate(-0.25);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-100, -14, 210, 40);
  const lgr = g.createLinearGradient(0, -20, 0, 20); lgr.addColorStop(0,'#8d6e63'); lgr.addColorStop(1,'#4e342e');
  g.fillStyle = lgr; rrect(g, -105, -20, 210, 40, 18); g.fill();
  g.fillStyle = '#c8a27c'; g.beginPath(); g.ellipse(105, 0, 10, 20, 0, 0, Math.PI*2); g.fill();
  g.strokeStyle = '#8d6e63'; g.beginPath(); g.ellipse(105, 0, 5, 11, 0, 0, Math.PI*2); g.stroke();
  g.restore();
  // Flores
  const fc = ['#ffeb3b','#f06292','#ba68c8','#ffffff','#ff8a65'];
  for (let i = 0; i < 70; i++) {
    const x = 60 + R()*(W-120), y = 80 + R()*(H-140);
    if (Math.abs(x - streamX(y)) < 60) continue;
    const c = fc[Math.floor(R()*fc.length)];
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI*2; g.fillStyle = c; g.beginPath(); g.arc(x + Math.cos(a)*4, y + Math.sin(a)*4, 3.2, 0, Math.PI*2); g.fill(); }
    g.fillStyle = '#ffb300'; g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI*2); g.fill();
  }
  // Helechos
  for (let i = 0; i < 22; i++) {
    const x = 60 + R()*(W-120), y = 80 + R()*(H-140);
    for (let f = 0; f < 6; f++) {
      const a = f / 6 * Math.PI*2 + R(); g.save(); g.translate(x, y); g.rotate(a);
      g.strokeStyle = '#2e7d32'; g.lineWidth = 2; g.beginPath(); g.moveTo(0,0); g.lineTo(30,0); g.stroke();
      g.fillStyle = '#43a047';
      for (let s = 6; s < 30; s += 5) { g.beginPath(); g.ellipse(s, -4, 4, 2, -0.6, 0, Math.PI*2); g.fill(); g.beginPath(); g.ellipse(s, 4, 4, 2, 0.6, 0, Math.PI*2); g.fill(); }
      g.restore();
    }
  }
  // Setas
  [[280,560],[620,600],[1050,780],[470,940],[930,560],[1380,420]].forEach(([mx,my]) => {
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(mx+4, my+4, 18, 8, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = '#efe6d8'; g.fillRect(mx-4, my-16, 8, 18);
    const mg = g.createRadialGradient(mx-6, my-22, 2, mx, my-18, 20); mg.addColorStop(0,'#ff5a4f'); mg.addColorStop(1,'#a3141b');
    g.fillStyle = mg; g.beginPath(); g.ellipse(mx, my-18, 18, 10, 0, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = '#fff'; [[-7,-22],[3,-24],[9,-20]].forEach(([dx,dy]) => { g.beginPath(); g.arc(mx+dx, my+dy, 2.4, 0, Math.PI*2); g.fill(); });
  });
}
function drawForestTop(g, R, W, H){
  // Copas de árboles en los bordes del bosque
  const tree = (x, y, r) => {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 12, y + 14, r, 0, Math.PI*2); g.fill();
    const tg = g.createRadialGradient(x - r*0.35, y - r*0.35, r*0.1, x, y, r);
    tg.addColorStop(0, '#4caf50'); tg.addColorStop(0.6, '#1b5e20'); tg.addColorStop(1, '#0d3b12');
    g.fillStyle = tg; g.beginPath(); g.arc(x, y, r, 0, Math.PI*2); g.fill();
    for (let k = 0; k < 6; k++) { const a = R()*6.28, d = R()*r*0.6; g.fillStyle = 'rgba(120,200,110,0.18)'; g.beginPath(); g.arc(x + Math.cos(a)*d, y + Math.sin(a)*d, r*0.3, 0, Math.PI*2); g.fill(); }
  };
  for (let x = 0; x < W + 60; x += 70) { tree(x + R()*20, -10 + R()*20, 46 + R()*22); tree(x + R()*20, H + 10 - R()*20, 46 + R()*22); }
  for (let y = 60; y < H; y += 70) { tree(-10 + R()*20, y + R()*20, 46 + R()*22); tree(W + 10 - R()*20, y + R()*20, 46 + R()*22); }
}

/* ══ DESIERTO (Martín) ══ */
function drawDesert(g, R, W, H){
  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#f4dca0'); base.addColorStop(0.5, '#e9c47e'); base.addColorStop(1, '#d4a259');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {  // grandes dunas suaves
    const x = R()*W, y = R()*H, r = 120 + R()*220;
    const dg = g.createRadialGradient(x, y, 0, x, y, r);
    const light = R() < 0.5;
    dg.addColorStop(0, light ? 'rgba(255,240,200,0.22)' : 'rgba(170,110,40,0.16)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = dg; g.beginPath(); g.ellipse(x, y, r, r*0.6, R(), 0, Math.PI*2); g.fill();
  }
  for (let i = 0; i < 110; i++) {  // ondas de viento en la arena
    const x = R()*W, y = R()*H, L = 120 + R()*260, amp = 4 + R()*5;
    [['rgba(255,245,215,0.35)', 0], ['rgba(150,95,35,0.22)', 3]].forEach(([c, off]) => {
      g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath();
      for (let s = 0; s <= L; s += 10) { const yy = y + off + Math.sin(s / 28) * amp; s ? g.lineTo(x + s, yy) : g.moveTo(x, yy); }
      g.stroke();
    });
  }
  for (let i = 0; i < 380; i++) { g.fillStyle = `hsla(30,${30 + R()*30}%,${35 + R()*35}%,0.6)`; g.beginPath(); g.arc(R()*W, R()*H, 1 + R()*2.4, 0, Math.PI*2); g.fill(); }
  // Suelo agrietado
  [[520,980],[1250,900],[180,520]].forEach(([cx,cy]) => {
    g.fillStyle = 'rgba(190,140,80,0.35)'; g.beginPath(); g.ellipse(cx, cy, 120, 70, 0, 0, Math.PI*2); g.fill();
    g.strokeStyle = 'rgba(110,70,30,0.45)'; g.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) { let x = cx + (R()-0.5)*180, y = cy + (R()-0.5)*100; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (R()-0.5)*50; y += (R()-0.5)*30; g.lineTo(x, y); } g.stroke(); }
  });
  // Oasis junto a la salida
  g.fillStyle = 'rgba(80,140,60,0.5)'; g.beginPath(); g.ellipse(1300, 230, 120, 62, 0, 0, Math.PI*2); g.fill();
  const og = g.createRadialGradient(1290, 225, 5, 1300, 230, 90); og.addColorStop(0,'#6fd3f2'); og.addColorStop(1,'#1d7fae');
  g.fillStyle = og; g.beginPath(); g.ellipse(1300, 232, 92, 44, 0, 0, Math.PI*2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(1280, 222, 40, 10, 0, Math.PI*1.1, Math.PI*1.9); g.stroke();
  // Rocas
  for (let i = 0; i < 16; i++) {
    const x = 80 + R()*(W-160), y = 100 + R()*(H-180), r = 12 + R()*22;
    if (GS.hidingObjects.some(o => x > o.x-30 && x < o.x+o.w+30 && y > o.y-30 && y < o.y+o.h+30)) continue;
    g.fillStyle = 'rgba(90,55,20,0.35)'; g.beginPath(); g.ellipse(x+8, y+8, r*1.3, r*0.7, 0, 0, Math.PI*2); g.fill();
    const rg = g.createRadialGradient(x - r*0.4, y - r*0.5, 2, x, y, r*1.3); rg.addColorStop(0,'#d9a066'); rg.addColorStop(1,'#7a4a24');
    g.fillStyle = rg; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r*0.5, y - r*0.8); g.lineTo(x + r*0.6, y - r*0.7); g.lineTo(x + r*1.1, y + r*0.1); g.lineTo(x + r*0.4, y + r*0.6); g.lineTo(x - r*0.7, y + r*0.5); g.closePath(); g.fill();
  }
  // Calavera
  [[620,560],[1420,1020]].forEach(([sx,sy]) => {
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(sx+4, sy+6, 22, 9, 0, 0, Math.PI*2); g.fill();
    g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(sx, sy, 16, 0, Math.PI*2); g.fill(); g.fillRect(sx-9, sy+8, 18, 10);
    g.fillStyle = '#3e2b1d'; g.beginPath(); g.arc(sx-6, sy, 4.5, 0, Math.PI*2); g.fill(); g.beginPath(); g.arc(sx+6, sy, 4.5, 0, Math.PI*2); g.fill();
    g.fillRect(sx-1.5, sy+6, 3, 4);
    g.strokeStyle = '#f4ecd8'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx+24, sy+14); g.lineTo(sx+58, sy+4); g.stroke();
  });
}
function cactus(g, x, y, s, R){
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(90,55,20,0.35)'; g.beginPath(); g.ellipse(18, 4, 36, 10, 0, 0, Math.PI*2); g.fill();
  const body = (bx, by, w, h) => {
    const cg = g.createLinearGradient(bx - w/2, 0, bx + w/2, 0);
    cg.addColorStop(0,'#2e7d32'); cg.addColorStop(0.45,'#66bb6a'); cg.addColorStop(1,'#1b5e20');
    g.fillStyle = cg; rrect(g, bx - w/2, by - h, w, h, w/2); g.fill();
    g.strokeStyle = 'rgba(20,70,25,0.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(bx, by - h + 6); g.lineTo(bx, by - 4); g.stroke();
    g.strokeStyle = 'rgba(255,255,230,0.8)';
    for (let k = by - h + 10; k < by - 6; k += 9) { g.beginPath(); g.moveTo(bx - w/2, k); g.lineTo(bx - w/2 - 4, k - 2); g.moveTo(bx + w/2, k); g.lineTo(bx + w/2 + 4, k - 2); g.stroke(); }
  };
  body(-24, -30, 14, 34); body(24, -40, 14, 38);
  g.fillStyle = '#43a047'; rrect(g, -24, -38, 28, 12, 6); g.fill(); rrect(g, 0, -48, 28, 12, 6); g.fill();
  body(0, 0, 22, 90);
  g.fillStyle = '#f06292'; g.beginPath(); g.arc(0, -90, 5, 0, Math.PI*2); g.fill();
  g.restore();
}
function palm(g, x, y, R){
  g.fillStyle = 'rgba(80,50,20,0.3)'; g.beginPath(); g.ellipse(x + 30, y + 20, 70, 26, 0.3, 0, Math.PI*2); g.fill();
  g.strokeStyle = '#8d6e63'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 10, y - 40, x + 6, y - 78); g.stroke();
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + 0.3;
    g.save(); g.translate(x + 6, y - 78); g.rotate(a);
    const fg = g.createLinearGradient(0, 0, 60, 0); fg.addColorStop(0, '#1b5e20'); fg.addColorStop(1, '#7cb342');
    g.fillStyle = fg; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(30, -16, 62, 6); g.quadraticCurveTo(30, 4, 0, 0); g.fill();
    g.restore();
  }
  g.fillStyle = '#5d4037'; [[0,0],[7,4],[-5,5]].forEach(([dx,dy]) => { g.beginPath(); g.arc(x + 6 + dx, y - 76 + dy, 5, 0, Math.PI*2); g.fill(); });
}
function drawDesertTop(g, R, W, H){
  [[120,330],[145,720],[1480,640],[700,1120],[1040,1090],[470,150]].forEach(([cx,cy]) => cactus(g, cx, cy, 0.9 + R()*0.3, R));
  palm(g, 1180, 230, R); palm(g, 1405, 300, R);
  // Acantilados rocosos en los bordes
  const rocks = (x, y, w, h) => {
    const rg = g.createLinearGradient(x, y, x + w, y + h); rg.addColorStop(0, '#a0632f'); rg.addColorStop(1, '#6d3f1c');
    g.fillStyle = rg; g.fillRect(x, y, w, h);
  };
  rocks(0, 0, W, 34); rocks(0, H - 34, W, 34); rocks(0, 0, 34, H); rocks(W - 34, 0, 34, H);
  for (let i = 0; i < 160; i++) {
    const side = i % 4, t = R();
    const x = side === 0 ? t*W : side === 1 ? t*W : side === 2 ? R()*34 : W - R()*34;
    const y = side === 0 ? R()*34 : side === 1 ? H - R()*34 : t*H;
    const r = 8 + R()*18;
    g.fillStyle = `hsl(25,${40 + R()*20}%,${25 + R()*25}%)`; g.beginPath(); g.ellipse(x, y, r, r*0.7, R()*3, 0, Math.PI*2); g.fill();
  }
}

/* ══ BAÑO (Michi) ══ */
function drawBathroom(g, R, W, H){
  const T = 80;
  g.fillStyle = '#9fb8c4'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < H / T; r++) for (let c = 0; c < W / T; c++) {
    const x = c*T, y = r*T, l = 88 + R()*5;
    const tg = g.createLinearGradient(x, y, x + T, y + T);
    tg.addColorStop(0, `hsl(195,30%,${l}%)`); tg.addColorStop(1, `hsl(198,28%,${l - 6}%)`);
    g.fillStyle = tg; rrect(g, x + 2, y + 2, T - 4, T - 4, 4); g.fill();
    if ((r + c) % 5 === 0) { g.fillStyle = 'rgba(40,140,180,0.18)'; rrect(g, x + 2, y + 2, T - 4, T - 4, 4); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(x + 8, y + 6); g.lineTo(x + 26, y + 6); g.lineTo(x + 8, y + 24); g.closePath(); g.fill();
  }
  // Alfombra de baño
  const mat = (x, y, w, h, c1, c2) => {
    g.fillStyle = 'rgba(0,0,0,0.2)'; rrect(g, x + 4, y + 6, w, h, 18); g.fill();
    g.fillStyle = c1; rrect(g, x, y, w, h, 18); g.fill();
    g.strokeStyle = c2; g.lineWidth = 6; for (let k = x + 20; k < x + w - 10; k += 22) { g.beginPath(); g.moveTo(k, y + 10); g.lineTo(k, y + h - 10); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.15)'; for (let k = 0; k < 120; k++) g.fillRect(x + 6 + R()*(w - 12), y + 6 + R()*(h - 12), 2, 2);
  };
  mat(215, 350, 230, 80, '#f48fb1', '#f8bbd0'); mat(380, 860, 220, 76, '#80deea', '#b2ebf2');
  // Inodoro
  g.save(); g.translate(1480, 900);
  g.fillStyle = 'rgba(0,0,0,0.25)'; rrect(g, -42, -70, 92, 170, 30); g.fill();
  g.fillStyle = '#eef6f9'; rrect(g, -48, -78, 96, 40, 8); g.fill();
  g.strokeStyle = '#b0c4ce'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#cfd8dc'; g.beginPath(); g.arc(0, -58, 7, 0, Math.PI*2); g.fill();
  const bg = g.createRadialGradient(-10, 0, 5, 0, 10, 60); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#cfdde3');
  g.fillStyle = bg; g.beginPath(); g.ellipse(0, 20, 40, 56, 0, 0, Math.PI*2); g.fill(); g.stroke();
  g.fillStyle = '#9fd3e6'; g.beginPath(); g.ellipse(0, 26, 24, 36, 0, 0, Math.PI*2); g.fill();
  g.restore();
  // Papel higiénico
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.arc(1395, 828, 16, 0, Math.PI*2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(1392, 824, 16, 0, Math.PI*2); g.fill(); g.fillStyle = '#c9d6dc'; g.beginPath(); g.arc(1392, 824, 6, 0, Math.PI*2); g.fill();
  // Desagüe
  g.fillStyle = '#90a4ae'; g.beginPath(); g.arc(800, 640, 18, 0, Math.PI*2); g.fill();
  g.strokeStyle = '#546e7a'; g.lineWidth = 2; for (let k = -12; k <= 12; k += 6) { g.beginPath(); g.moveTo(800 + k, 628); g.lineTo(800 + k, 652); g.stroke(); }
  // Charcos
  GS.fx.puddles.forEach(p => {
    const pg = g.createRadialGradient(p.x - p.rx*0.3, p.y - p.ry*0.3, 2, p.x, p.y, p.rx);
    pg.addColorStop(0, 'rgba(210,240,255,0.65)'); pg.addColorStop(1, 'rgba(110,190,230,0.35)');
    g.fillStyle = pg; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI*2); g.fill();
  });
  // Pato de hule
  g.save(); g.translate(1240, 1000);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(4, 18, 26, 8, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#ffd600'; g.beginPath(); g.ellipse(0, 6, 24, 16, 0, 0, Math.PI*2); g.fill(); g.beginPath(); g.arc(12, -8, 12, 0, Math.PI*2); g.fill();
  g.fillStyle = '#ff6d00'; g.beginPath(); g.moveTo(22, -8); g.lineTo(32, -5); g.lineTo(22, -2); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.arc(15, -11, 2, 0, Math.PI*2); g.fill();
  g.restore();
  // Paredes con azulejo
  const wall = (x, y, w, h) => {
    g.fillStyle = '#0f4c5c'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
    for (let yy = y; yy < y + h; yy += 18) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    for (let xx = x; xx < x + w; xx += 18) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
  };
  wall(0, 0, W, 70); wall(0, 0, 30, H); wall(W - 30, 0, 30, H); wall(0, H - 30, W, 30);
  g.fillStyle = '#e0f7fa'; g.fillRect(0, 66, W, 6); g.fillRect(28, 66, 4, H); g.fillRect(W - 32, 66, 4, H); g.fillRect(0, H - 32, W, 4);
  // Espejo y lavamanos
  g.fillStyle = '#b0bec5'; rrect(g, 640, 6, 220, 52, 6); g.fill();
  const mg = g.createLinearGradient(646, 10, 854, 54); mg.addColorStop(0, '#cfe9f3'); mg.addColorStop(0.5, '#ffffff'); mg.addColorStop(1, '#a7cbd8');
  g.fillStyle = mg; rrect(g, 646, 10, 208, 44, 4); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)'; rrect(g, 664, 78, 180, 62, 10); g.fill();
  g.fillStyle = '#f5fbfd'; rrect(g, 660, 70, 180, 62, 10); g.fill();
  g.fillStyle = '#c4dde6'; g.beginPath(); g.ellipse(750, 102, 58, 20, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#9fd3e6'; g.beginPath(); g.ellipse(750, 104, 44, 13, 0, 0, Math.PI*2); g.fill();
  g.fillStyle = '#90a4ae'; rrect(g, 744, 70, 12, 22, 4); g.fill();
  // Toallero con toallas
  [['#ff8a80',230],['#82b1ff',300],['#b9f6ca',370]].forEach(([c, x]) => {
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 3, 70, 54, 34);
    g.fillStyle = c; g.fillRect(x, 66, 54, 34); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, 92, 54, 5);
  });
}

const STATIC_DRAW = { molly:drawHouse, agata:drawForest, martin:drawDesert, michi:drawBathroom };
const STATIC_TOP  = { agata:drawForestTop, martin:drawDesertTop };

/* ── Estado de animaciones por escenario ── */
function initSceneFx(id){
  const R = rng(99 + id.length), W = GS.map.width, H = GS.map.height, fx = {};
  if (id === 'molly') {
    fx.motes = Array.from({length:60}, () => ({ w:Math.floor(R()*3), x:(R()-0.5)*220, y:80 + R()*360, ph:R()*6.28, s:0.5 + R()*1.2 }));
  } else if (id === 'agata') {
    fx.tufts = Array.from({length:170}, () => ({ x:40 + R()*(W-80), y:60 + R()*(H-100), ph:R()*6.28, h:8 + R()*8 })).filter(t => Math.abs(t.x - streamX(t.y)) > 55);
    fx.flies = Array.from({length:34}, () => ({ x:R()*W, y:R()*H, ph:R()*6.28, sp:0.3 + R()*0.6 }));
    fx.shadows = Array.from({length:7}, () => ({ x:R()*W, y:R()*H, r:140 + R()*160, vx:0.12 + R()*0.15 }));
    fx.butterflies = Array.from({length:4}, () => ({ x:R()*W, y:R()*H, a:R()*6.28, c:['#ffeb3b','#ff80ab','#80d8ff','#ffffff'][Math.floor(R()*4)] }));
  } else if (id === 'martin') {
    fx.weeds = Array.from({length:3}, (_, i) => ({ x:R()*W, y:200 + i*330 + R()*80, r:20 + R()*8, sp:1.1 + R()*0.9, rot:0, ph:R()*6 }));
    fx.sand  = Array.from({length:90}, () => ({ x:R()*W, y:R()*H, sp:2 + R()*3, l:8 + R()*18 }));
    fx.birds = Array.from({length:2}, (_, i) => ({ cx:500 + i*600, cy:500 + i*150, r:200 + R()*120, ph:R()*6.28 }));
  } else {
    fx.puddles = Array.from({length:6}, () => ({ x:160 + R()*(W-320), y:420 + R()*(H-520), rx:40 + R()*50, ry:20 + R()*18, ph:R()*4 }));
    fx.steam = [];
    fx.bubbles = Array.from({length:30}, () => ({ x:R()*W, y:R()*H, vy:0.3 + R()*0.6, r:4 + R()*9, ph:R()*6 }));
  }
  GS.fx = fx;
}
/* ── §7B  OBJETOS DE ESCONDITE ── */
function renderHidingObject(ctx,obj){
  const {x,y,w,h,color,type}=obj;
  ctx.save();

  switch(type){
    case 'bed':{
      ctx.fillStyle='#6d4c41'; ctx.fillRect(x,y+h*.72,w,h*.28);
      ctx.fillStyle='#ede7f6'; ctx.fillRect(x,y,w,h*.78);
      ctx.fillStyle='#7c4dff'; ctx.fillRect(x+8,y,w-16,h*.72);
      ctx.strokeStyle='rgba(124,77,255,0.38)'; ctx.lineWidth=2;
      for(let i=1;i<5;i++){ ctx.beginPath(); ctx.moveTo(x+i*(w/5),y+10); ctx.lineTo(x+i*(w/5),y+h*.72-10); ctx.stroke(); }
      ctx.fillStyle=color; ctx.fillRect(x,y,w,h*.22);
      ctx.fillStyle='#fff';
      ctx.beginPath();if(ctx.roundRect){ctx.roundRect(x+12,y+h*.24,w*.36,h*.36,5);}else ctx.rect(x+12,y+h*.24,w*.36,h*.36);ctx.fill();
      ctx.beginPath();if(ctx.roundRect){ctx.roundRect(x+w*.54,y+h*.24,w*.34,h*.36,5);}else ctx.rect(x+w*.54,y+h*.24,w*.34,h*.36);ctx.fill();
      ctx.fillStyle='#b39ddb'; ctx.fillRect(x,y+h*.68,w,h*.06);
      ctx.strokeStyle=color; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'couch':{
      ctx.fillStyle='#4a148c'; ctx.fillRect(x+10,y+h-4,12,14); ctx.fillRect(x+w-22,y+h-4,12,14);
      ctx.fillStyle='#5e35b1'; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#4527a0'; ctx.fillRect(x,y,w,h*.38);
      ctx.fillStyle='#7e57c2'; ctx.fillRect(x,y+h*.38,w,h*.62);
      const cW2=w*.28,cH2=h*.52;
      [0,1,2].forEach(i=>{
        const cx2=x+10+i*(cW2+8);
        ctx.fillStyle=i%2===0?'#9c27b0':'#ab47bc';
        ctx.beginPath();if(ctx.roundRect){ctx.roundRect(cx2,y+h*.40,cW2,cH2,5);}else ctx.rect(cx2,y+h*.40,cW2,cH2);ctx.fill();
        ctx.fillStyle='#7b1fa2';
        ctx.beginPath(); ctx.arc(cx2+cW2/2,y+h*.40+cH2/2,4,0,Math.PI*2); ctx.fill();
      });
      ctx.strokeStyle='#4a148c'; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'cabinet':{
      ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.fillRect(x+8,y+8,w,h);
      ctx.fillStyle='#4e342e'; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#6d4c41';
      ctx.beginPath();if(ctx.roundRect){ctx.roundRect(x+6,y+8,w/2-10,h*.85,3);}else ctx.rect(x+6,y+8,w/2-10,h*.85);ctx.fill();
      ctx.beginPath();if(ctx.roundRect){ctx.roundRect(x+w/2+4,y+8,w/2-10,h*.85,3);}else ctx.rect(x+w/2+4,y+8,w/2-10,h*.85);ctx.fill();
      ctx.strokeStyle='rgba(161,136,127,0.38)'; ctx.lineWidth=1;
      ctx.strokeRect(x+10,y+14,w/2-18,h*.78); ctx.strokeRect(x+w/2+8,y+14,w/2-18,h*.78);
      ctx.fillStyle='#f9a825';
      ctx.beginPath(); ctx.arc(x+w/2-10,y+h/2,7,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(x+w/2+10,y+h/2,7,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#3e2723'; ctx.fillRect(x,y,w,14); ctx.fillRect(x,y+h-14,w,14);
      ctx.strokeStyle='#3e2723'; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'trunk':{
      ctx.strokeStyle='rgba(62,39,35,0.55)'; ctx.lineWidth=4;
      [[-25,h*.85],[w+15,h*.7],[-18,h*.55]].forEach(([rx,ry])=>{
        ctx.beginPath(); ctx.moveTo(x+w/2,y+ry);
        ctx.quadraticCurveTo(x+w/2+rx*.45,y+ry+22,x+rx,y+h+12); ctx.stroke();
      });
      const g=ctx.createLinearGradient(x,0,x+w,0);
      g.addColorStop(0,'#3e2723'); g.addColorStop(0.4,color); g.addColorStop(1,'#4e342e');
      ctx.fillStyle=g; ctx.fillRect(x,y,w,h);
      ctx.strokeStyle='rgba(30,15,10,0.38)'; ctx.lineWidth=2;
      for(let lx=x+10;lx<x+w-5;lx+=12){
        ctx.beginPath(); ctx.moveTo(lx,y+15);
        ctx.bezierCurveTo(lx+4,y+h/3,lx-4,y+h*2/3,lx+2,y+h-15); ctx.stroke();
      }
      ctx.strokeStyle='rgba(90,50,30,0.45)'; ctx.lineWidth=1.5;
      for(let ay=y+30;ay<y+h-20;ay+=42){ ctx.beginPath(); ctx.moveTo(x+5,ay); ctx.lineTo(x+w-5,ay); ctx.stroke(); }
      [[1.2,80,'#1b5e20'],[1.0,55,'#2e7d32'],[0.7,35,'#43a047']].forEach(([rx,ry,col])=>{
        ctx.fillStyle=col;
        ctx.beginPath(); ctx.ellipse(x+w/2,y-ry,w*rx,ry+25,0,0,Math.PI*2); ctx.fill();
      });
      break;
    }
    case 'bush':{
      ctx.fillStyle='rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x+w/2+8,y+h*.65+8,w*.52,h*.45,0,0,Math.PI*2); ctx.fill();
      [{rx:.52,ry:.45,cy:.62,col:'#1b5e20'},
       {rx:.38,ry:.42,cy:.42,dx:-.22,col:'#2e7d32'},
       {rx:.35,ry:.40,cy:.38,dx:.22,col:'#388e3c'},
       {rx:.28,ry:.34,cy:.22,col:'#43a047'}].forEach(({rx,ry,cy,dx=0,col})=>{
        ctx.fillStyle=col;
        ctx.beginPath(); ctx.ellipse(x+w/2+dx*w,y+h*cy,w*rx,h*ry,0,0,Math.PI*2); ctx.fill();
      });
      break;
    }
    case 'wall':{
      ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.fillRect(x+6,y+6,w,h);
      ctx.fillStyle='#8d6e63'; ctx.fillRect(x,y,w,h);
      ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
      const BW=62,BH=22;
      for(let row=0;row<Math.ceil(h/BH)+1;row++){
        const off=(row%2)*(BW/2);
        for(let col=-1;col<Math.ceil(w/BW)+1;col++){
          const bx2=x+col*BW+off,by2=y+row*BH;
          ctx.fillStyle=(row+col)%3===0?'#795548':(row+col)%3===1?'#8d6e63':'#a1887f';
          ctx.fillRect(bx2+1,by2+1,BW-2,BH-2);
          ctx.strokeStyle='rgba(62,39,35,0.48)'; ctx.lineWidth=1.5;
          ctx.strokeRect(bx2,by2,BW,BH);
        }
      }
      ctx.fillStyle='rgba(46,125,50,0.28)';
      for(let i=0;i<10;i++) ctx.fillRect(x+(i*89)%w,y+h-12,18+((i*7)%20),12);
      ctx.restore();
      ctx.strokeStyle='#5d4037'; ctx.lineWidth=4; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'column':{
      ctx.fillStyle='rgba(0,0,0,0.32)'; ctx.fillRect(x+7,y+7,w,h);
      const g2=ctx.createLinearGradient(x,0,x+w,0);
      g2.addColorStop(0,'#a1887f'); g2.addColorStop(0.4,color); g2.addColorStop(1,'#6d4c41');
      ctx.fillStyle=g2; ctx.fillRect(x,y,w,h);
      ctx.strokeStyle='rgba(100,70,55,0.42)'; ctx.lineWidth=2;
      for(let lx=x+10;lx<x+w-5;lx+=10){ ctx.beginPath(); ctx.moveTo(lx,y+22); ctx.lineTo(lx,y+h-22); ctx.stroke(); }
      ctx.fillStyle='#bcaaa4'; ctx.fillRect(x-14,y,w+28,22); ctx.fillStyle='#d7ccc8'; ctx.fillRect(x-8,y+4,w+16,14);
      ctx.fillStyle='#bcaaa4'; ctx.fillRect(x-14,y+h-22,w+28,22); ctx.fillStyle='#d7ccc8'; ctx.fillRect(x-8,y+h-18,w+16,14);
      ctx.strokeStyle='#795548'; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'well':{
      ctx.fillStyle='#795548'; ctx.beginPath(); ctx.ellipse(x+w/2,y+h*.72,w*.54,h*.22,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#6d4c41'; ctx.beginPath(); ctx.arc(x+w/2,y+h/2,w*.48,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#4e342e'; ctx.beginPath(); ctx.arc(x+w/2,y+h/2,w*.36,0,Math.PI*2); ctx.fill();
      const wG=ctx.createRadialGradient(x+w/2,y+h/2,2,x+w/2,y+h/2,w*.24);
      wG.addColorStop(0,'#4fc3f7'); wG.addColorStop(1,'#0277bd');
      ctx.fillStyle=wG; ctx.beginPath(); ctx.arc(x+w/2,y+h/2,w*.26,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#5d4037'; ctx.fillRect(x+w/2-5,y+5,10,h*.35); ctx.fillRect(x+w/2-w*.4,y+h*.1,w*.8,10);
      ctx.strokeStyle='rgba(255,255,255,0.35)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(x+w*.25,y+h*.45); ctx.lineTo(x+w*.52,y+h*.48); ctx.stroke();
      ctx.strokeStyle='#3e2723'; ctx.lineWidth=5; ctx.beginPath(); ctx.arc(x+w/2,y+h/2,w*.48,0,Math.PI*2); ctx.stroke();
      break;
    }
    case 'dune':{
      ctx.fillStyle='#b45309';
      ctx.beginPath(); ctx.moveTo(x,y+h); ctx.quadraticCurveTo(x+w/2,y-30,x+w,y+h); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ca8a04';
      ctx.beginPath(); ctx.moveTo(x,y+h); ctx.quadraticCurveTo(x+w/2,y-15,x+w,y+h); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#fef08a';
      ctx.beginPath(); ctx.moveTo(x+w*.1,y+h); ctx.quadraticCurveTo(x+w/2,y+5,x+w*.9,y+h); ctx.closePath(); ctx.fill();
      break;
    }
    case 'tub':{
      ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.fillRect(x+8,y+8,w,h);
      ctx.fillStyle='#f0fdff'; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#b2ebf2'; ctx.fillRect(x,y,w,20); ctx.fillRect(x,y+h-20,w,20);
      ctx.fillRect(x,y,18,h); ctx.fillRect(x+w-18,y,18,h);
      ctx.fillStyle='#e0f7fa'; ctx.fillRect(x+18,y+20,w-36,h-40);
      const wg=ctx.createLinearGradient(x+18,y+20,x+18,y+h-20);
      wg.addColorStop(0,'rgba(77,208,225,0.28)'); wg.addColorStop(1,'rgba(77,208,225,0.62)');
      ctx.fillStyle=wg; ctx.fillRect(x+18,y+h*.55,w-36,h*.3);
      ctx.strokeStyle='rgba(255,255,255,0.38)'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(x+40,y+h*.62); ctx.lineTo(x+88,y+h*.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x+w/2,y+h*.68); ctx.lineTo(x+w/2+48,y+h*.68); ctx.stroke();
      ctx.fillStyle='#90a4ae'; ctx.fillRect(x+w/2-14,y-22,28,26);
      ctx.beginPath(); ctx.arc(x+w/2,y-24,9,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle=color; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'basket':{
      ctx.fillStyle='rgba(0,0,0,0.22)'; ctx.fillRect(x+6,y+6,w,h);
      ctx.fillStyle='#4dd0e1'; ctx.fillRect(x,y,w,h);
      ctx.strokeStyle='rgba(0,131,143,0.58)'; ctx.lineWidth=1.5;
      for(let cx3=x+14;cx3<x+w;cx3+=14){ ctx.beginPath(); ctx.moveTo(cx3,y); ctx.lineTo(cx3,y+h); ctx.stroke(); }
      for(let cy3=y+16;cy3<y+h;cy3+=16){ ctx.beginPath(); ctx.moveTo(x,cy3); ctx.lineTo(x+w,cy3); ctx.stroke(); }
      ctx.fillStyle='#00838f'; ctx.fillRect(x-7,y-18,w+14,22);
      ctx.strokeStyle='#004d40'; ctx.lineWidth=2; ctx.strokeRect(x-7,y-18,w+14,22);
      ctx.strokeStyle='#006064'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.arc(x+w/2,y-22,16,Math.PI,0); ctx.stroke();
      ctx.strokeStyle='#00838f'; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
    case 'shelf':{
      ctx.fillStyle='rgba(0,0,0,0.32)'; ctx.fillRect(x+7,y+7,w,h);
      ctx.fillStyle='#0c4a6e'; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#1e40af'; ctx.fillRect(x,y+h-14,w,14);
      ctx.fillStyle='#0f172a'; ctx.fillRect(x+4,y+4,w-8,h-18);
      const BCOLS=['#e040fb','#00e5ff','#69f0ae','#ff6e40','#ffea00','#f50057','#7c4dff','#00bcd4'];
      const BW3=19,BH3=h-20,GAP=26;
      let bx3=x+10;
      for(let bi=0;bx3+BW3<x+w-8;bi++,bx3+=GAP){
        const bc=BCOLS[bi%BCOLS.length];
        const glow=0.5+0.5*Math.sin(Date.now()/400+bi);
        ctx.fillStyle=bc; ctx.fillRect(bx3,y+6,BW3,BH3);
        ctx.fillRect(bx3+4,y+2,BW3-8,6);
        ctx.fillStyle=`rgba(255,255,255,${0.22+glow*.14})`; ctx.fillRect(bx3+3,y+8,5,BH3*.38);
        ctx.fillStyle='#8d6e63'; ctx.fillRect(bx3+4,y+2,BW3-8,5);
        ctx.strokeStyle=`rgba(255,255,255,${0.12+glow*.09})`; ctx.lineWidth=1; ctx.strokeRect(bx3,y+6,BW3,BH3);
      }
      ctx.strokeStyle='#1d4ed8'; ctx.lineWidth=3; ctx.strokeRect(x,y,w,h);
      break;
    }
  }
  ctx.restore();
}

/* ═══════════════════════════════════════════════════════════════════
   §7C  CAPA ANIMADA DE CADA ESCENARIO
   ground(): sobre el piso (debajo de personajes)  ·  top(): encima
═══════════════════════════════════════════════════════════════════ */
const SCENE_FX = {
  molly: {
    ground(c, t, dt){
      // Haces de luz de las ventanas
      c.save(); c.globalCompositeOperation = 'lighter';
      HOUSE_WINDOWS.forEach((wx, i) => {
        const a = 0.10 + 0.04 * Math.sin(t * 0.7 + i);
        const gr = c.createLinearGradient(0, 60, 0, 470);
        gr.addColorStop(0, `rgba(255,236,190,${a})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
        c.fillStyle = gr; c.beginPath(); c.moveTo(wx - 74, 60); c.lineTo(wx + 74, 60); c.lineTo(wx + 170, 470); c.lineTo(wx + 10, 470); c.closePath(); c.fill();
      });
      // Polvo flotando en la luz
      GS.fx.motes.forEach(m => {
        const wx = HOUSE_WINDOWS[m.w];
        const y = 80 + ((m.y - 80 + t * 6 * m.s) % 380);
        const x = wx + 40 + m.x + Math.sin(t * 0.6 + m.ph) * 14 + (y - 60) * 0.2;
        c.fillStyle = `rgba(255,245,210,${0.35 + 0.3 * Math.sin(t * 2 + m.ph)})`;
        c.beginPath(); c.arc(x, y, 1.4 * m.s, 0, Math.PI * 2); c.fill();
      });
      c.restore();
    },
    top(c, t){
      // Sombra del ventilador del techo
      c.save(); c.translate(800, 600); c.rotate(t * 2.4);
      c.fillStyle = 'rgba(0,0,0,0.09)';
      for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(95, 0, 90, 20, 0, 0, Math.PI * 2); c.fill(); }
      c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.fill();
      c.restore();
      // Cortinas que se mueven con la brisa
      HOUSE_WINDOWS.forEach((wx, i) => {
        [-1, 1].forEach(side => {
          const sway = Math.sin(t * 1.6 + i + side) * 6;
          const x0 = wx + side * 82;
          c.fillStyle = '#b3475f';
          c.beginPath(); c.moveTo(x0, 2);
          c.lineTo(x0 - side * 26, 2);
          c.quadraticCurveTo(x0 - side * (22 + sway), 34, x0 - side * (30 + sway), 62);
          c.lineTo(x0, 62); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 1.5;
          for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x0 - side * k * 7, 4); c.lineTo(x0 - side * (k * 7 + sway * 0.6), 60); c.stroke(); }
        });
      });
    },
    vignette:'rgba(30,10,0,0.55)'
  },

  agata: {
    ground(c, t){
      // Corriente del arroyo
      c.strokeStyle = 'rgba(220,245,255,0.55)'; c.lineWidth = 2; c.lineCap = 'round';
      for (let k = 0; k < 60; k++) {
        const y = ((k * 41 + t * 70) % (GS.map.height + 40)) - 20;
        const x = streamX(y) + ((k * 13) % 30) - 15;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 12); c.stroke();
      }
      // Hierba meciéndose
      c.strokeStyle = '#5fbf4f'; c.lineWidth = 2;
      GS.fx.tufts.forEach(tf => {
        const s = Math.sin(t * 2.2 + tf.ph + tf.x * 0.01) * 4;
        for (let b = -2; b <= 2; b++) { c.beginPath(); c.moveTo(tf.x + b * 3, tf.y); c.quadraticCurveTo(tf.x + b * 4, tf.y - tf.h * 0.6, tf.x + b * 5 + s, tf.y - tf.h); c.stroke(); }
      });
      // Mariposas
      GS.fx.butterflies.forEach(b => {
        b.a += (Math.sin(t + b.x) * 0.04); b.x += Math.cos(b.a) * 0.9 * GS.dt; b.y += Math.sin(b.a) * 0.9 * GS.dt;
        if (b.x < 60 || b.x > GS.map.width - 60 || b.y < 60 || b.y > GS.map.height - 60) b.a += Math.PI;
        const f = Math.abs(Math.sin(t * 14 + b.x));
        c.save(); c.translate(b.x, b.y); c.rotate(b.a + Math.PI / 2);
        c.fillStyle = b.c;
        c.beginPath(); c.ellipse(-5 * f, 0, 6 * f + 1, 5, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(5 * f, 0, 6 * f + 1, 5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#222'; c.fillRect(-1, -5, 2, 10);
        c.restore();
      });
    },
    top(c, t){
      // Sombras de nubes / copas que se desplazan
      GS.fx.shadows.forEach(s => {
        const x = ((s.x + t * 18 * s.vx * 10) % (GS.map.width + 600)) - 300;
        const gr = c.createRadialGradient(x, s.y, 0, x, s.y, s.r);
        gr.addColorStop(0, 'rgba(0,20,0,0.2)'); gr.addColorStop(1, 'rgba(0,20,0,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(x, s.y, s.r, 0, Math.PI * 2); c.fill();
      });
      // Rayos de sol
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const a = 0.04 + 0.03 * Math.sin(t * 0.5 + k * 1.7), x = 200 + k * 380;
        c.fillStyle = `rgba(255,250,200,${a})`;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 90, 0); c.lineTo(x + 420, GS.map.height); c.lineTo(x + 250, GS.map.height); c.closePath(); c.fill();
      }
      // Luciérnagas
      GS.fx.flies.forEach(f => {
        const x = f.x + Math.sin(t * f.sp + f.ph) * 40, y = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 30;
        const a = Math.max(0, Math.sin(t * 2.5 + f.ph * 3));
        const gr = c.createRadialGradient(x, y, 0, x, y, 12);
        gr.addColorStop(0, `rgba(220,255,120,${0.9 * a})`); gr.addColorStop(1, 'rgba(220,255,120,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
      });
      c.restore();
    },
    vignette:'rgba(0,25,5,0.6)'
  },

  martin: {
    ground(c, t, dt){
      // Arena arrastrada por el viento
      c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineWidth = 1.2;
      GS.fx.sand.forEach(s => {
        s.x += s.sp * dt; if (s.x > GS.map.width + 30) s.x = -30;
        const y = s.y + Math.sin(t * 2 + s.x * 0.02) * 6;
        c.beginPath(); c.moveTo(s.x, y); c.lineTo(s.x - s.l, y + 1); c.stroke();
      });
      // Plantas rodadoras
      GS.fx.weeds.forEach(w => {
        w.x += w.sp * dt; w.rot += w.sp * 0.05 * dt; if (w.x > GS.map.width + 60) w.x = -60;
        const hop = Math.abs(Math.sin(t * 3 + w.ph)) * 14;
        c.fillStyle = 'rgba(90,55,20,0.3)'; c.beginPath(); c.ellipse(w.x + 4, w.y + w.r * 0.8, w.r * (1 - hop / 40), w.r * 0.3, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(w.x, w.y - hop); c.rotate(w.rot);
        c.strokeStyle = '#8d6e3f'; c.lineWidth = 1.6;
        for (let k = 0; k < 9; k++) { c.beginPath(); c.ellipse(0, 0, w.r, w.r * 0.45, k * 0.7, 0, Math.PI * 2); c.stroke(); }
        c.strokeStyle = '#c4a26a'; c.lineWidth = 1;
        for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(0, 0, w.r * 0.7, w.r * 0.3, k * 1.1 + 0.4, 0, Math.PI * 2); c.stroke(); }
        c.restore();
      });
      // Brillo del agua del oasis
      c.strokeStyle = `rgba(255,255,255,${0.3 + 0.2 * Math.sin(t * 2)})`; c.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const r = 20 + ((t * 18 + k * 25) % 70); c.beginPath(); c.ellipse(1300, 232, r, r * 0.45, 0, 0, Math.PI * 2); c.stroke(); }
    },
    top(c, t){
      // Sombras de buitres volando en círculos
      GS.fx.birds.forEach(b => {
        const a = t * 0.35 + b.ph, x = b.cx + Math.cos(a) * b.r, y = b.cy + Math.sin(a) * b.r * 0.6;
        const f = Math.sin(t * 5 + b.ph) * 8;
        c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
        c.fillStyle = 'rgba(60,35,10,0.22)';
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-25, -10 - f, -52, 4); c.quadraticCurveTo(-25, 2, 0, 8); c.quadraticCurveTo(25, 2, 52, 4); c.quadraticCurveTo(25, -10 - f, 0, 0); c.fill();
        c.restore();
      });
      // Calor ondulante
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 6; k++) {
        const y = GS.map.height - ((t * 40 + k * 220) % (GS.map.height + 200));
        c.strokeStyle = 'rgba(255,250,230,0.07)'; c.lineWidth = 26;
        c.beginPath(); for (let x = 0; x <= GS.map.width; x += 40) { const yy = y + Math.sin(x / 90 + t * 3 + k) * 10; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke();
      }
      sunGlow(c, GS.map.width - 80, 60, 520, `rgba(255,220,140,${0.28 + 0.05 * Math.sin(t)})`);
      c.restore();
    },
    vignette:'rgba(70,30,0,0.5)'
  },

  michi: {
    ground(c, t, dt){
      // Reflejo de luz que barre las baldosas
      c.save(); c.globalCompositeOperation = 'lighter';
      const sx = ((t * 120) % (GS.map.width + 1200)) - 600;
      const gr = c.createLinearGradient(sx, 0, sx + 260, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.07)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx + 260, 0); c.lineTo(sx - 140, GS.map.height); c.lineTo(sx - 400, GS.map.height); c.fill();
      c.restore();
      // Ondas en los charcos (cae una gota de vez en cuando)
      GS.fx.puddles.forEach(p => {
        const ph = (t * 0.7 + p.ph) % 2;
        if (ph < 1) {
          c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - ph)})`; c.lineWidth = 1.5;
          c.beginPath(); c.ellipse(p.x, p.y, p.rx * 0.8 * ph + 2, p.ry * 0.8 * ph + 1, 0, 0, Math.PI * 2); c.stroke();
        }
      });
      // Gota del grifo del lavamanos
      const d = (t * 1.2) % 1;
      if (d < 0.7) { c.fillStyle = 'rgba(160,220,255,0.9)'; c.beginPath(); c.ellipse(750, 92 + d * 16, 2.5, 4, 0, 0, Math.PI * 2); c.fill(); }
      else { c.strokeStyle = `rgba(255,255,255,${(1 - d) * 2})`; c.beginPath(); c.ellipse(750, 106, (d - 0.7) * 60, (d - 0.7) * 20, 0, 0, Math.PI * 2); c.stroke(); }
      // Burbujas de jabón
      GS.fx.bubbles.forEach(b => {
        b.y -= b.vy * dt; if (b.y < 60) { b.y = GS.map.height - 40; }
        const x = b.x + Math.sin(t + b.ph) * 10;
        c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, b.y, b.r, 0, Math.PI * 2); c.stroke();
        const bg = c.createRadialGradient(x - b.r * 0.4, b.y - b.r * 0.4, 0, x, b.y, b.r);
        bg.addColorStop(0, 'rgba(255,255,255,0.5)'); bg.addColorStop(0.6, 'rgba(180,220,255,0.08)'); bg.addColorStop(1, 'rgba(255,170,240,0.15)');
        c.fillStyle = bg; c.fill();
      });
    },
    top(c, t, dt){
      // Vapor saliendo de las bañeras
      const fx = GS.fx;
      if (Math.random() < 0.25 * dt) {
        const tub = GS.hidingObjects.filter(o => o.type === 'tub')[Math.random() < 0.5 ? 0 : 1];
        if (tub) fx.steam.push({ x:tub.x + 30 + Math.random() * (tub.w - 60), y:tub.y + tub.h * 0.5, r:14, a:0.0, life:0 });
      }
      for (let i = fx.steam.length - 1; i >= 0; i--) {
        const s = fx.steam[i]; s.life += dt / 60; s.y -= 0.5 * dt; s.x += Math.sin(t + i) * 0.3 * dt; s.r += 0.35 * dt;
        const a = s.life < 0.6 ? s.life / 0.6 * 0.18 : Math.max(0, 0.18 - (s.life - 0.6) * 0.07);
        if (a <= 0 && s.life > 1) { fx.steam.splice(i, 1); continue; }
        const gr = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
        gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
      }
    },
    vignette:'rgba(0,25,40,0.5)'
  }
};

/* ── Portal de salida ── */
function renderExitPortal(ctx){
  const {x,y,radius}=GS.goal;
  const t=GS.t, pulse=0.7+0.3*Math.sin(t*3);
  const aura=ctx.createRadialGradient(x,y,radius*.4,x,y,radius*1.9);
  aura.addColorStop(0,`rgba(255,230,0,${.35*pulse})`); aura.addColorStop(1,'rgba(255,200,0,0)');
  ctx.fillStyle=aura; ctx.beginPath(); ctx.arc(x,y,radius*1.9,0,Math.PI*2); ctx.fill();
  ctx.save(); ctx.translate(x,y); ctx.rotate(t*.8);
  for(let i=0;i<8;i++){ ctx.save(); ctx.rotate(i*Math.PI/4); ctx.fillStyle=`rgba(255,230,0,${.45+.15*Math.sin(t+i)})`; ctx.fillRect(radius-4,-4,14,8); ctx.restore(); }
  ctx.restore();
  ctx.save(); ctx.translate(x,y); ctx.rotate(-t*1.6);
  const sw=ctx.createConicGradient ? ctx.createConicGradient(0,0,0) : null;
  if(sw){ sw.addColorStop(0,'#fff59d'); sw.addColorStop(0.25,'#ffb300'); sw.addColorStop(0.5,'#fff59d'); sw.addColorStop(0.75,'#ff8f00'); sw.addColorStop(1,'#fff59d'); ctx.fillStyle=sw; }
  else ctx.fillStyle='#ffd54f';
  ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.fill();
  const core=ctx.createRadialGradient(0,0,2,0,0,radius*.8); core.addColorStop(0,`rgba(255,255,230,${pulse})`); core.addColorStop(1,'rgba(255,255,230,0)');
  ctx.fillStyle=core; ctx.beginPath(); ctx.arc(0,0,radius*.8,0,Math.PI*2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle=`rgba(255,240,120,${.9*pulse})`; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.stroke();
  ctx.fillStyle='#3a2600'; ctx.font="11px 'Press Start 2P',monospace"; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('EXIT',x,y+1); ctx.textBaseline='alphabetic';
}

/* ── Escondite activo: contorno y etiqueta ── */
function spotForPlayer(){
  const p = GS.player, PAD = 28;
  let best = null, bd = 1e9;
  GS.hidingObjects.forEach(o => {
    if (p.x >= o.x - PAD && p.x <= o.x + o.w + PAD && p.y >= o.y - PAD && p.y <= o.y + o.h + PAD) {
      const d = Math.hypot(p.x - (o.x + o.w/2), p.y - (o.y + o.h/2));
      if (d < bd) { bd = d; best = o; }
    }
  });
  return best;
}
function renderSpotHighlight(ctx){
  const p = GS.player, t = GS.t;
  const o = p.isHidden ? p.hideSpot : spotForPlayer();
  if (!o) return;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.save();
  if (p.isHidden) { ctx.fillStyle = `rgba(120,255,160,${0.12 + 0.06 * pulse})`; rrect(ctx, o.x - 6, o.y - 6, o.w + 12, o.h + 12, 10); ctx.fill(); }
  ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = p.isHidden ? `rgba(120,255,160,${0.6 + 0.4 * pulse})` : `rgba(255,240,80,${0.6 + 0.4 * pulse})`;
  ctx.lineWidth = 4; rrect(ctx, o.x - 6, o.y - 6, o.w + 12, o.h + 12, 10); ctx.stroke();
  ctx.setLineDash([]);
  const label = p.isHidden ? 'HIDDEN!' : (IS_TOUCH ? 'TAP HIDE' : 'PRESS E');
  ctx.font = "10px 'Press Start 2P',monospace"; ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; rrect(ctx, o.x + o.w/2 - tw/2, o.y - 34, tw, 22, 6); ctx.fill();
  ctx.fillStyle = p.isHidden ? '#9dffb8' : '#fff176'; ctx.fillText(label, o.x + o.w/2, o.y - 18);
  ctx.restore();
}

/* ═══════════════════════════════════════════════════════════════════
   §7D  PERSONAJES Y VETERINARIA
═══════════════════════════════════════════════════════════════════ */
const PLAYER_H = 88, VET_H = 128;
const VET_VISION_RANGE = 330, VET_VISION_ANGLE = 50 * Math.PI / 180;

function renderVetCone(ctx){
  const v = GS.vet;
  const col = v.mode === 'chase' ? '255,45,90' : v.mode === 'search' ? '255,170,40' : '255,120,170';
  const a = v.mode === 'chase' ? 0.32 : 0.18;
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
  const gr = ctx.createRadialGradient(0, 0, 10, 0, 0, VET_VISION_RANGE);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, VET_VISION_RANGE, -VET_VISION_ANGLE, VET_VISION_ANGLE); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(${col},${a + 0.15})`; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawShadowRing(ctx, x, y, rx, col){
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, rx + 4, (rx + 4) * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
}

function renderPlayer(ctx){
  const p = GS.player, t = GS.t, c = GS.char;
  let alpha = p.isHidden ? 0.35 : 1;
  if (GS.invuln > 0 && Math.floor(t * 14) % 2 === 0) alpha *= 0.35;
  ctx.save(); ctx.globalAlpha = alpha;
  drawShadowRing(ctx, p.x, p.y + 22, 26, c.colors.primary);
  const bob = p.moving ? Math.abs(Math.sin(t * 12)) * 6 : Math.sin(t * 3) * 1.5;
  const tilt = p.moving ? Math.sin(t * 12) * 0.06 : 0;
  ctx.translate(p.x, p.y + 22 - bob); ctx.rotate(tilt);
  const sp = getSprite(c.id, PLAYER_H);
  if (sp) ctx.drawImage(sp.cv, -sp.w / 2, -sp.h, sp.w, sp.h);
  else { ctx.fillStyle = c.colors.primary; ctx.fillRect(-25, -60, 50, 60); }
  ctx.restore();
  // Enredado en lana: hilos girando
  if (GS.stun > 0) {
    ctx.save(); ctx.translate(p.x, p.y - 20);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = ['#ff6fa8','#5ab8ff','#ffd84a'][k]; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 14, t * 5 + k * 1.1, 0, Math.PI * 1.4); ctx.stroke();
    }
    ctx.restore();
  }
}

function renderVet(ctx){
  const v = GS.vet, t = GS.t;
  drawShadowRing(ctx, v.x, v.y + 26, 30, 'rgba(255,45,120,0.9)');
  const bob = v.moving ? Math.abs(Math.sin(t * 9)) * 5 : 0;
  ctx.save(); ctx.translate(v.x, v.y + 26 - bob);
  const sp = getSprite('vet', VET_H);
  if (sp) ctx.drawImage(sp.cv, -sp.w / 2, -sp.h, sp.w, sp.h);
  else { ctx.fillStyle = '#ff2d78'; ctx.fillRect(-25, -90, 50, 90); }
  ctx.restore();
  // Globo "!" (te vio) o "?" (te busca)
  if (v.mode === 'chase' || v.mode === 'search') {
    const txt = v.mode === 'chase' ? '!' : '?';
    const by = v.y + 26 - VET_H - 26 + Math.sin(t * 8) * 3;
    ctx.save();
    ctx.fillStyle = v.mode === 'chase' ? '#ff2d5a' : '#ffaa28';
    ctx.beginPath(); ctx.arc(v.x, by, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(v.x - 6, by + 12); ctx.lineTo(v.x, by + 24); ctx.lineTo(v.x + 6, by + 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = "14px 'Press Start 2P',monospace"; ctx.textAlign = 'center'; ctx.fillText(txt, v.x + 1, by + 7);
    ctx.restore();
  }
}

/* ═══════════════════════════════════════════════════════════════════
   §7E  BOLAS DE LANA (reto nuevo)
═══════════════════════════════════════════════════════════════════ */
const YARN_COLORS = ['#ff6fa8','#5ab8ff','#ffd84a','#6fe08a','#b27cff','#ff9b4a'];
const YARN_FALL_S = 1.15, YARN_DROP_H = 560;

function spawnYarn(){
  const p = GS.player, W = GS.map.width, H = GS.map.height;
  const lead = 38 + Math.random() * 20;            // apunta a donde va el personaje
  const off = Math.random() * 70, a = Math.random() * Math.PI * 2;
  const tx = clamp(p.x + p.vx * lead + Math.cos(a) * off, 70, W - 70);
  const ty = clamp(p.y + p.vy * lead + Math.sin(a) * off, 100, H - 70);
  GS.yarns.push({ tx, ty, x:tx, y:ty, t:0, state:'fall', color:YARN_COLORS[Math.floor(Math.random() * YARN_COLORS.length)], r:16, rot:Math.random() * 6, vx:0, vy:0, life:2.2, trail:[] });
}

function hurtPlayer(){
  if (GS.player.isHidden || GS.invuln > 0 || GS.gameResult) return;
  GS.lives--; GS.invuln = 1.4; GS.stun = 0.7;
  playSynthSFX('hit');
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4;
    GS.particles.push({ x:GS.player.x, y:GS.player.y - 20, vx:Math.cos(a) * s, vy:Math.sin(a) * s - 2, size:3 + Math.random() * 4, color:YARN_COLORS[i % 6], life:1, decay:0.03, rotate:0, rotSpeed:0.2, isRect:false });
  }
  if (GS.lives <= 0) endGame('YARN');
}

function updateYarns(dt){
  const sec = dt / 60, p = GS.player;
  if (!GS.gameResult) {
    GS.yarnTimer -= sec;
    if (GS.yarnTimer <= 0) {
      const frac = clamp(GS.elapsed / ROUND_SECONDS, 0, 1);
      spawnYarn();
      if (frac > 0.55 && Math.random() < 0.35) spawnYarn();   // al final caen de a dos
      GS.yarnTimer = 2.0 - 1.1 * frac + Math.random() * 0.5;
    }
  }
  for (let i = GS.yarns.length - 1; i >= 0; i--) {
    const y = GS.yarns[i];
    if (y.state === 'fall') {
      y.t += sec / YARN_FALL_S; y.rot += 0.15 * dt;
      if (y.t >= 1) {
        y.t = 1; y.state = 'roll';
        playSynthSFX('thud');
        if (Math.hypot(p.x - y.tx, p.y + 10 - y.ty) < 42) hurtPlayer();
        const a = Math.random() * Math.PI * 2, s = 2.2 + Math.random() * 1.6;
        y.vx = Math.cos(a) * s; y.vy = Math.sin(a) * s;
        for (let k = 0; k < 8; k++) GS.particles.push({ x:y.x, y:y.y, vx:(Math.random() - 0.5) * 4, vy:-Math.random() * 3, size:2 + Math.random() * 3, color:'rgba(255,255,255,0.8)', life:0.7, decay:0.04, rotate:0, rotSpeed:0, isRect:false });
      }
    } else {
      y.x += y.vx * dt; y.y += y.vy * dt;
      const fr = Math.pow(0.985, dt); y.vx *= fr; y.vy *= fr;
      if (y.x < 50 || y.x > GS.map.width - 50) { y.vx *= -1; y.x = clamp(y.x, 50, GS.map.width - 50); }
      if (y.y < 90 || y.y > GS.map.height - 50) { y.vy *= -1; y.y = clamp(y.y, 90, GS.map.height - 50); }
      y.rot += Math.hypot(y.vx, y.vy) * 0.08 * dt;
      if (y.trail.length === 0 || Math.hypot(y.x - y.trail[y.trail.length - 1][0], y.y - y.trail[y.trail.length - 1][1]) > 8) { y.trail.push([y.x, y.y]); if (y.trail.length > 28) y.trail.shift(); }
      y.life -= sec;
      if (y.life > 0 && Math.hypot(p.x - y.x, p.y + 10 - y.y) < 30) hurtPlayer();
      if (y.life < -0.6) GS.yarns.splice(i, 1);
    }
  }
}

function drawYarnBall(ctx, x, y, r, color, rot, alpha = 1){
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, color); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g; ctx.globalAlpha = alpha * 0.55; ctx.fill(); ctx.globalAlpha = alpha;
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); ctx.rotate(rot);
  ctx.lineWidth = 1.4;
  for (let k = -3; k <= 3; k++) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(0, k * r * 0.28, r * 1.1, r * 0.3, 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(k * r * 0.28, 0, r * 0.3, r * 1.1, 0.5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function renderYarnGround(ctx){
  GS.yarns.forEach(y => {
    if (y.state === 'fall') {
      // Aviso en el suelo: sombra que crece + anillo de peligro
      const k = y.t, pulse = 0.5 + 0.5 * Math.sin(GS.t * (8 + k * 20));
      ctx.fillStyle = `rgba(0,0,0,${0.12 + 0.35 * k})`; ctx.beginPath(); ctx.ellipse(y.tx, y.ty, 8 + 16 * k, (8 + 16 * k) * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.setLineDash([6, 6]); ctx.lineDashOffset = -GS.t * 40;
      ctx.strokeStyle = `rgba(255,60,90,${0.4 + 0.5 * pulse})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(y.tx, y.ty, 40, 18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  });
}
function rollingYarnEntities(){
  return GS.yarns.filter(y => y.state === 'roll').map(y => ({ y:y.y, draw:ctx => {
    const alpha = y.life > 0 ? 1 : Math.max(0, 1 + y.life / 0.6);
    if (y.trail.length > 1) {
      ctx.save(); ctx.globalAlpha = 0.75 * alpha; ctx.strokeStyle = y.color; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); y.trail.forEach(([tx, ty], i) => { const wob = Math.sin(i * 1.3) * 3; i ? ctx.lineTo(tx + wob, ty + 12) : ctx.moveTo(tx, ty + 12); }); ctx.lineTo(y.x, y.y + 12); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = `rgba(0,0,0,${0.3 * alpha})`; ctx.beginPath(); ctx.ellipse(y.x + 3, y.y + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawYarnBall(ctx, y.x, y.y, y.r, y.color, y.rot, alpha);
  }}));
}
function renderYarnAir(ctx){
  GS.yarns.forEach(y => {
    if (y.state !== 'fall') return;
    const u = 1 - y.t, h = u * u * YARN_DROP_H, sc = 1 + u * 0.7;
    drawYarnBall(ctx, y.tx, y.ty - h, y.r * sc, y.color, y.rot);
  });
}

/* ═══════════════════════════════════════════════════════════════════
   §8  HUD EN CANVAS: reloj, vidas, minimapa, flecha a la veterinaria
═══════════════════════════════════════════════════════════════════ */
function renderTimerHUD(ctx, cW){
  const t = GS.timer, isUrgent = t.seconds <= 5;
  const remMs = Math.max(0, t.seconds * 1000 - t.msAcc);
  const label = `${String(Math.floor(remMs / 1000)).padStart(2,'0')}.${String(Math.floor((remMs % 1000) / 10)).padStart(2,'0')}`;
  const pulse = isUrgent ? (0.6 + 0.4 * Math.sin(Date.now() / 160)) : 1;
  ctx.save(); ctx.textAlign = 'center';
  const bW = 150, bH = 40, bx = cW / 2 - bW / 2, by = 10;
  ctx.fillStyle = isUrgent ? `rgba(180,0,0,${.7 * pulse})` : 'rgba(0,0,0,0.62)';
  rrect(ctx, bx, by, bW, bH, 8); ctx.fill();
  ctx.strokeStyle = isUrgent ? `rgba(255,60,60,${pulse})` : 'rgba(255,230,0,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `${isUrgent ? 18 : 16}px 'Press Start 2P',monospace`;
  ctx.fillStyle = isUrgent ? `rgba(255,90,90,${pulse})` : '#ffe600';
  ctx.fillText(label, cW / 2, by + bH * 0.68);
  ctx.restore();
}

function heartPath(ctx, x, y, s){
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.75, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); ctx.closePath();
}
function renderLives(ctx, cW){
  const s = 20, gap = 28, x0 = cW / 2 - gap * (MAX_LIVES - 1) / 2;
  for (let i = 0; i < MAX_LIVES; i++) {
    const on = i < GS.lives;
    heartPath(ctx, x0 + i * gap, 56, s);
    ctx.fillStyle = on ? '#ff3d6e' : 'rgba(60,60,70,0.8)'; ctx.fill();
    ctx.strokeStyle = on ? '#ffd0dc' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function renderMinimap(ctx){
  const W = GS.map.width, H = GS.map.height, mw = 150, mh = mw * H / W, x0 = 12, y0 = 48, s = mw / W;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(ctx, x0 - 4, y0 - 4, mw + 8, mh + 8, 6); ctx.fill();
  ctx.strokeStyle = GS.char.colors.primary; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = 'rgba(160,190,220,0.45)';
  GS.hidingObjects.forEach(o => ctx.fillRect(x0 + o.x * s, y0 + o.y * s, Math.max(3, o.w * s), Math.max(3, o.h * s)));
  ctx.fillStyle = `rgba(255,230,0,${0.6 + 0.4 * Math.sin(GS.t * 5)})`; ctx.beginPath(); ctx.arc(x0 + GS.goal.x * s, y0 + GS.goal.y * s, 5, 0, Math.PI * 2); ctx.fill();
  const v = GS.vet;
  ctx.fillStyle = 'rgba(255,60,120,0.25)'; ctx.beginPath(); ctx.moveTo(x0 + v.x * s, y0 + v.y * s); ctx.arc(x0 + v.x * s, y0 + v.y * s, VET_VISION_RANGE * s, v.angle - VET_VISION_ANGLE, v.angle + VET_VISION_ANGLE); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff2d78'; ctx.beginPath(); ctx.arc(x0 + v.x * s, y0 + v.y * s, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = GS.char.colors.primary; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x0 + GS.player.x * s, y0 + GS.player.y * s, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const vw = VIEW.cW / VIEW.zoom, vh = VIEW.cH / VIEW.zoom;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x0 + (GS.cam.x - vw / 2) * s, y0 + (GS.cam.y - vh / 2) * s, vw * s, vh * s);
  ctx.restore();
}

/** Si la veterinaria está fuera de pantalla, una flecha en el borde indica dónde está. */
function renderVetArrow(ctx){
  const v = GS.vet, z = VIEW.zoom, cW = VIEW.cW, cH = VIEW.cH;
  const sx = (v.x - GS.cam.x) * z + cW / 2, sy = (v.y - 50 - GS.cam.y) * z + cH / 2;
  const M = 46;
  if (sx > M && sx < cW - M && sy > M + 40 && sy < cH - M) return;
  const cx = cW / 2, cy = cH / 2, dx = sx - cx, dy = sy - cy;
  const k = Math.min((cW / 2 - M) / Math.abs(dx || 1e-6), (cH / 2 - M) / Math.abs(dy || 1e-6));
  const ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx);
  const pulse = 0.7 + 0.3 * Math.sin(GS.t * 6);
  ctx.save(); ctx.translate(ax, ay);
  ctx.fillStyle = v.mode === 'chase' ? `rgba(255,45,90,${pulse})` : 'rgba(255,45,120,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(20, -10); ctx.lineTo(20, 10); ctx.closePath(); ctx.fill(); ctx.restore();
  const sp = getSprite('vet', 36);
  if (sp) ctx.drawImage(sp.cv, -sp.w / 2, -18, sp.w, sp.h);
  ctx.restore();
}

function renderJoystick(ctx){
  if (!GS.touch.active) return;
  const jx = GS.touch.startX, jy = GS.touch.startY, OR = 56, IR = 24;
  ctx.save();
  ctx.globalAlpha = 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(jx, jy, OR, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.7; ctx.fillStyle = '#ffe600';
  ctx.beginPath(); ctx.arc(jx + GS.touch.dx * OR, jy + GS.touch.dy * OR, IR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ═══════════════════════════════════════════════════════════════════
   §9  RENDER PRINCIPAL
═══════════════════════════════════════════════════════════════════ */
function updateCamera(dt){
  const W = GS.map.width, H = GS.map.height, vw = VIEW.cW / VIEW.zoom, vh = VIEW.cH / VIEW.zoom, p = GS.player;
  const tx = vw >= W ? W / 2 : clamp(p.x, vw / 2, W - vw / 2);
  const ty = vh >= H ? H / 2 : clamp(p.y, vh / 2, H - vh / 2);
  if (GS.cam.snap) { GS.cam.x = tx; GS.cam.y = ty; GS.cam.snap = false; }
  else { const k = 1 - Math.pow(0.86, dt); GS.cam.x = lerp(GS.cam.x, tx, k); GS.cam.y = lerp(GS.cam.y, ty, k); }
}

function renderGame(){
  const canvas = document.getElementById('gameCanvas'); if (!canvas || !GS.char) return;
  const ctx = canvas.getContext('2d');
  const cW = VIEW.cW, cH = VIEW.cH, z = VIEW.zoom, id = GS.char.id, fx = SCENE_FX[id], t = GS.t;
  const dt = GS.isPaused ? 0 : GS.dt;
  ctx.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, cW, cH);

  let sX = 0, sY = 0;
  if (GS.explosion.shakeFrames > 0) { const m = GS.explosion.shakeFrames * .9; sX = (Math.random() - .5) * m; sY = (Math.random() - .5) * m; }

  ctx.save();
  ctx.translate(cW / 2 + sX, cH / 2 + sY); ctx.scale(z, z); ctx.translate(-GS.cam.x, -GS.cam.y);
  ctx.drawImage(getStaticLayer(), 0, 0, GS.map.width, GS.map.height);
  fx.ground(ctx, t, dt);
  renderSpotHighlight(ctx);
  renderExitPortal(ctx);
  renderYarnGround(ctx);
  const lost = GS.explosion.active && (GS.gameResult === 'LOSE' || GS.gameResult === 'TIMEOUT' || GS.gameResult === 'YARN');
  if (!lost) renderVetCone(ctx);
  // Orden por profundidad (lo que está más abajo se dibuja encima)
  const ents = rollingYarnEntities();
  if (!lost) { ents.push({ y:GS.player.y, draw:renderPlayer }); ents.push({ y:GS.vet.y, draw:renderVet }); }
  ents.sort((a, b) => a.y - b.y).forEach(e => e.draw(ctx));
  renderYarnAir(ctx);
  fx.top(ctx, t, dt);
  if (GS.particles.length > 0) renderParticles(ctx);
  ctx.restore();

  // Viñeta de ambiente
  const vg = ctx.createRadialGradient(cW / 2, cH / 2, Math.min(cW, cH) * 0.35, cW / 2, cH / 2, Math.max(cW, cH) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, fx.vignette);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, cW, cH);
  if (GS.explosion.active && GS.explosion.timer < 10) { ctx.fillStyle = `rgba(255,255,255,${(10 - GS.explosion.timer) / 10 * .6})`; ctx.fillRect(0, 0, cW, cH); }

  if (GS.vet.mode === 'chase' && !GS.player.isHidden && !GS.gameResult) {
    const fa = 0.45 + 0.45 * Math.sin(Date.now() / 100);
    ctx.strokeStyle = `rgba(255,45,120,${fa})`; ctx.lineWidth = 8; ctx.strokeRect(4, 4, cW - 8, cH - 8);
    ctx.fillStyle = `rgba(255,45,120,${fa})`; ctx.font = `${Math.max(10, Math.min(16, cW * .018))}px 'Press Start 2P',monospace`;
    ctx.textAlign = 'center'; ctx.fillText('⚠ SHE SEES YOU! HIDE! ⚠', cW / 2, 104);
  }
  if (GS.fx.hintT > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(1, GS.fx.hintT)})`; ctx.font = "11px 'Press Start 2P',monospace"; ctx.textAlign = 'center';
    ctx.fillText('GET CLOSER TO A HIDING SPOT', cW / 2, cH - 70);
  }
  renderTimerHUD(ctx, cW);
  renderLives(ctx, cW);
  renderMinimap(ctx);
  if (!GS.gameResult) renderVetArrow(ctx);
  renderJoystick(ctx);
  if (GS.isPaused) { ctx.fillStyle = 'rgba(4,6,14,0.55)'; ctx.fillRect(0, 0, cW, cH); }

  document.getElementById('hudProxFill').style.width = (GS.proximity * 100) + '%';
  document.getElementById('hudStatus').textContent =
    GS.player.isHidden ? '🙈 HIDING!' : GS.vet.mode === 'chase' ? '⚠ RUN!' : GS.vet.mode === 'search' ? '❓ SEARCHING...' : 'EVADING...';
}
function spawnExplosion(cx,cy){
  const base=GS.char?GS.char.colors.primary:'#fff';
  const pal=[base,'#ff2d78','#ffe600','#00f5ff','#ff6e40','#69f0ae','#e040fb','#fff','#00e5ff'];
  for(let i=0;i<150;i++){
    const angle=Math.random()*Math.PI*2,speed=1.5+Math.random()*11;
    GS.particles.push({
      x:cx+(Math.random()-.5)*22, y:cy+(Math.random()-.5)*22,
      vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed-Math.random()*3,
      size:2+Math.random()*10,
      color:pal[Math.floor(Math.random()*pal.length)],
      life:1.0, decay:0.007+Math.random()*0.017,
      rotate:Math.random()*Math.PI*2, rotSpeed:(Math.random()-.5)*.38,
      isRect:Math.random()>.28
    });
  }
  GS.explosion.active=true; GS.explosion.timer=0; GS.explosion.shakeFrames=22;
}

function updateParticles(){
  for(let i=GS.particles.length-1;i>=0;i--){
    const p=GS.particles[i];
    p.x+=p.vx; p.y+=p.vy; p.vy+=0.18; p.vx*=0.96;
    p.life-=p.decay; p.rotate+=p.rotSpeed;
    if(p.life<=0) GS.particles.splice(i,1);
  }
  if(GS.explosion.active){
    GS.explosion.timer++;
    if(GS.explosion.shakeFrames>0) GS.explosion.shakeFrames--;
    if(GS.explosion.timer>=GS.explosion.duration&&GS.particles.length===0){
      GS.explosion.active=false;
      showResultOverlay(false);
    }
  }
}

function renderParticles(ctx){
  GS.particles.forEach(p=>{
    ctx.save(); ctx.globalAlpha=Math.max(0,p.life);
    ctx.translate(p.x,p.y); ctx.rotate(p.rotate); ctx.fillStyle=p.color;
    if(p.isRect){ ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size); }
    else { ctx.beginPath(); ctx.arc(0,0,p.size*.55,0,Math.PI*2); ctx.fill(); }
    ctx.restore();
  });
}

/* ═══════════════════════════════════════════════════════════════════
   §10  CONTROLES (teclado + táctil)
═══════════════════════════════════════════════════════════════════ */
const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

function onKeyDown(e){
  const k = e.code;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(k)) e.preventDefault();
  if (k === 'Escape' || k === 'KeyP') { if (!e.repeat) togglePause(); return; }
  if ((k === 'KeyE' || k === 'Space') && !e.repeat) { toggleHide(); return; }
  GS.keys[k] = true;
}
function onKeyUp(e){ GS.keys[e.code] = false; }
window.addEventListener('blur', () => { GS.keys = {}; });

function initTouchControls(canvas){
  canvas.removeEventListener('touchstart',onTouchStart);
  canvas.removeEventListener('touchmove', onTouchMove);
  canvas.removeEventListener('touchend',  onTouchEnd);
  canvas.removeEventListener('touchcancel', onTouchEnd);
  canvas.addEventListener('touchstart',onTouchStart,{passive:false});
  canvas.addEventListener('touchmove', onTouchMove, {passive:false});
  canvas.addEventListener('touchend',  onTouchEnd,  {passive:false});
  canvas.addEventListener('touchcancel', onTouchEnd, {passive:false});
}
function onTouchStart(e){
  e.preventDefault();
  if (GS.touch.active) return;
  const t = e.changedTouches[0];
  GS.touch = { active:true, id:t.identifier, startX:t.clientX, startY:t.clientY, dx:0, dy:0 };
}
function onTouchMove(e){
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier !== GS.touch.id) continue;
    const rdx = t.clientX - GS.touch.startX, rdy = t.clientY - GS.touch.startY, len = Math.hypot(rdx, rdy) || 1;
    if (len < 8) { GS.touch.dx = 0; GS.touch.dy = 0; continue; }
    const cl = Math.min(len, 56);
    GS.touch.dx = (rdx / len) * (cl / 56); GS.touch.dy = (rdy / len) * (cl / 56);
  }
}
function onTouchEnd(e){
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === GS.touch.id) GS.touch = { active:false, startX:0, startY:0, dx:0, dy:0, id:null };
}

/* ── Esconderse: E / Espacio / botón HIDE alternan ── */
function toggleHide(){
  if (GS.screen !== 'game' || GS.isPaused || GS.gameResult) return;
  const p = GS.player;
  if (p.isHidden) { unhide(); return; }
  const o = spotForPlayer();
  if (!o) { GS.fx.hintT = 1.6; playSynthSFX('click'); return; }
  p.isHidden = true; p.hideSpot = o;
  p.x = clamp(p.x, o.x + 18, o.x + o.w - 18);
  p.y = clamp(p.y, o.y + 18, o.y + o.h - 18);
  p.vx = 0; p.vy = 0; p.needRelease = true;
  playSynthSFX('hide');
  updateHideButton();
}
function unhide(){
  const p = GS.player; if (!p.isHidden) return;
  p.isHidden = false; p.hideSpot = null;
  playSynthSFX('unhide');
  updateHideButton();
}
function updateHideButton(){
  const b = document.getElementById('btnHide'); if (!b) return;
  b.textContent = GS.player.isHidden ? '👀 LEAVE' : '🙈 HIDE';
  b.classList.toggle('is-hidden', GS.player.isHidden);
}

/* ═══════════════════════════════════════════════════════════════════
   §11  IA DE LA VETERINARIA
   patrol → (te ve) → chase → (te escondes / la pierdes) → search → patrol
   Escondido NO puede verte ni atraparte.
═══════════════════════════════════════════════════════════════════ */
function angDiff(a, b){ let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function vetCanSee(){
  const v = GS.vet, p = GS.player;
  if (p.isHidden) return false;
  const d = Math.hypot(p.x - v.x, p.y - v.y);
  if (d < 80) return true;                       // te "oye" si estás muy cerca
  if (d > VET_VISION_RANGE) return false;
  return Math.abs(angDiff(Math.atan2(p.y - v.y, p.x - v.x), v.angle)) < VET_VISION_ANGLE;
}
function pickPatrolPoint(){
  const p = GS.player, W = GS.map.width, H = GS.map.height;
  if (Math.random() < 0.45) {                    // a veces patrulla cerca del jugador
    const a = Math.random() * Math.PI * 2, r = 180 + Math.random() * 260;
    return { x:clamp(p.x + Math.cos(a) * r, 90, W - 90), y:clamp(p.y + Math.sin(a) * r, 120, H - 90) };
  }
  return { x:90 + Math.random() * (W - 180), y:120 + Math.random() * (H - 210) };
}
function updateVetAI(dt){
  const v = GS.vet, p = GS.player, sec = dt / 60;
  const frac = clamp(GS.elapsed / ROUND_SECONDS, 0, 1);
  if (vetCanSee()) {
    if (v.mode !== 'chase') { v.alertT = 0.35; playSynthSFX('alert'); }
    v.mode = 'chase'; v.lastSeen = { x:p.x, y:p.y };
  } else if (v.mode === 'chase') { v.mode = 'search'; v.searchT = 0; }

  let tx, ty, spd, turn = 0.07;
  if (v.mode === 'chase') { tx = p.x; ty = p.y; spd = 2.5 + 0.9 * frac; turn = 0.16; }
  else if (v.mode === 'search' && v.lastSeen) {
    tx = v.lastSeen.x; ty = v.lastSeen.y; spd = 2.0; turn = 0.12;
    if (Math.hypot(tx - v.x, ty - v.y) < 18) {   // llegó: mira alrededor
      v.searchT += sec; v.angle += 0.05 * dt * Math.sign(Math.sin(v.searchT * 1.3) + 0.01); v.moving = false;
      if (v.searchT > 2.4) { v.mode = 'patrol'; v.target = null; }
      v.alertT -= sec; return;
    }
  } else {
    v.mode = 'patrol';
    v.retargetT -= sec;
    if (!v.target || v.retargetT <= 0 || Math.hypot(v.target.x - v.x, v.target.y - v.y) < 24) { v.target = pickPatrolPoint(); v.retargetT = 7; }
    tx = v.target.x; ty = v.target.y; spd = 1.45 + 0.5 * frac;
  }
  if (v.alertT > 0) { v.alertT -= sec; spd = 0; }        // pequeña reacción de sorpresa
  const want = Math.atan2(ty - v.y, tx - v.x);
  v.angle += clamp(angDiff(want, v.angle), -turn * dt, turn * dt);
  const align = Math.max(0.25, Math.cos(angDiff(want, v.angle)));
  v.x += Math.cos(v.angle) * spd * align * dt; v.y += Math.sin(v.angle) * spd * align * dt;
  v.x = clamp(v.x, 60, GS.map.width - 60); v.y = clamp(v.y, 100, GS.map.height - 60);
  v.moving = spd > 0;
}

/* ═══════════════════════════════════════════════════════════════════
   §12  LÓGICA DE LA PARTIDA
═══════════════════════════════════════════════════════════════════ */
function tickTimer(nowMs){
  const t = GS.timer;
  if (!t.running || GS.gameResult || GS.explosion.active) return;
  const delta = Math.min(250, nowMs - t.lastMs); t.lastMs = nowMs; t.msAcc += Math.max(0, delta);
  const secsLost = Math.floor(t.msAcc / 1000);
  if (secsLost > 0) { t.msAcc -= secsLost * 1000; t.seconds = Math.max(0, t.seconds - secsLost); }
  GS.elapsed = ROUND_SECONDS - (t.seconds - t.msAcc / 1000);
  if (t.seconds <= 0) endGame('TIMEOUT');
}

function endGame(result){
  if (GS.gameResult) return;
  GS.gameResult = result; GS.timer.running = false;
  window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
  stopMusic();
  if (result === 'WIN') { playWinJingle(); setTimeout(() => { if (GS.screen === 'game') showResultOverlay(true); }, 600); }
  else { playLoseJingle(); spawnExplosion(GS.player.x, GS.player.y); if (result === 'LOSE') spawnExplosion(GS.vet.x, GS.vet.y); }
}

function updateGame(nowMs){
  const dt = GS.dt, sec = dt / 60;
  if (GS.isPaused) return;
  GS.t += sec;
  if (GS.fx.hintT > 0) GS.fx.hintT -= sec;
  updateParticles();
  updateCamera(dt);
  if (GS.explosion.active || GS.gameResult) { updateYarns(dt); return; }
  if (!GS.timer.running) { GS.timer.running = true; GS.timer.lastMs = nowMs; }
  tickTimer(nowMs);
  if (GS.gameResult) return;

  GS.invuln = Math.max(0, GS.invuln - sec);
  GS.stun = Math.max(0, GS.stun - sec);

  // Movimiento
  const p = GS.player, K = GS.keys;
  let dx = 0, dy = 0;
  if (K.KeyW || K.ArrowUp) dy -= 1;
  if (K.KeyS || K.ArrowDown) dy += 1;
  if (K.KeyA || K.ArrowLeft) dx -= 1;
  if (K.KeyD || K.ArrowRight) dx += 1;
  if (GS.touch.active) { dx += GS.touch.dx; dy += GS.touch.dy; }
  const mv = Math.hypot(dx, dy); if (mv > 1) { dx /= mv; dy /= mv; }
  // Moverse te saca del escondite (hay que soltar la tecla primero tras esconderse)
  if (p.isHidden) { if (mv < 0.3) p.needRelease = false; else if (!p.needRelease) unhide(); }
  if (p.isHidden) { dx = 0; dy = 0; }
  const sprint = (K.ShiftLeft || K.ShiftRight) ? GS.char.sprintMul : 1;
  const speed = GS.char.speed * sprint * (GS.stun > 0 ? 0.4 : 1);
  p.vx = dx * speed; p.vy = dy * speed;
  p.x = clamp(p.x + p.vx * dt, 55, GS.map.width - 55);
  p.y = clamp(p.y + p.vy * dt, 90, GS.map.height - 55);
  p.moving = Math.hypot(dx, dy) > 0.1;

  updateVetAI(dt);
  updateYarns(dt);
  if (GS.gameResult) return;

  const dist = Math.hypot(p.x - GS.vet.x, p.y - GS.vet.y);
  GS.proximity = clamp(1 - dist / 700, 0, 1);

  if (Math.hypot(p.x - GS.goal.x, p.y - GS.goal.y) < GS.goal.radius + 10) { endGame('WIN'); return; }
  if (dist < 48 && !p.isHidden) endGame('LOSE');
}

function gameLoop(nowMs){
  GS.dt = GS.lastFrameMs ? clamp((nowMs - GS.lastFrameMs) / (1000 / 60), 0, 3) : 1;
  GS.lastFrameMs = nowMs;
  // Un error puntual no debe congelar el juego: se registra y el bucle sigue
  try { updateGame(nowMs); renderGame(); } catch (e) { console.error(e); }
  if (GS.screen === 'game') GS.gameLoopId = requestAnimationFrame(gameLoop);
}

function startGameplay(){
  if (!GS.char) GS.char = CHARACTERS.molly;
  setupGameMap();
  const hn = document.getElementById('hudCharName');
  if (hn) { hn.textContent = GS.char.name; hn.style.color = GS.char.colors.primary; }
  window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
  const canvas = document.getElementById('gameCanvas');
  resizeCanvas();
  if (canvas) initTouchControls(canvas);
  GS.cam.snap = true;
  updateHideButton();
  playMusic('game');
  GS.gameLoopId = requestAnimationFrame(gameLoop);
}

/* ── Pausa ── */
function showPausePanel(show){
  const pp = document.getElementById('pausePanel'); if (pp) pp.classList.toggle('show', !!show);
}
function togglePause(){
  if (GS.screen !== 'game' || GS.gameResult || GS.explosion.active) return;
  GS.isPaused = !GS.isPaused;
  if (!GS.isPaused) { GS.timer.lastMs = performance.now(); GS.lastFrameMs = 0; }
  const btn = document.getElementById('btnPause');
  if (btn) btn.textContent = GS.isPaused ? '▶ RESUME' : '⏸ PAUSE';
  GS.keys = {};
  showPausePanel(GS.isPaused);
}
function goToMenu(){
  resetGameState(true);
  changeScreen('mainmenu');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && GS.screen === 'game' && !GS.isPaused) togglePause();
});

/* ═══════════════════════════════════════════════════════════════════
   §13  RESULTADO
═══════════════════════════════════════════════════════════════════ */
function showResultOverlay(won){
  const old = document.getElementById('resultOverlay'); if (old) old.remove();
  const c = GS.char, r = GS.gameResult;
  const color = won ? (c?.colors.primary || '#00f5ff') : '#ff2d78';
  const emoji = won ? '🎉' : r === 'YARN' ? '🧶' : '😿';
  const title = won ? 'YOU ESCAPED!' : r === 'TIMEOUT' ? 'TIME IS UP!' : r === 'YARN' ? 'TANGLED IN YARN!' : 'THE VET GOT YOU!';
  const sub = won
    ? `${c?.name} earned ${c?.reward}! (${GS.timer.seconds}s left)`
    : `${c?.name || 'Your pet'} ${r === 'TIMEOUT' ? 'ran out of time' : r === 'YARN' ? 'got tangled up' : 'was caught'}!`;

  const ov = document.createElement('div'); ov.id = 'resultOverlay';
  Object.assign(ov.style, {
    position:'fixed', inset:'0', zIndex:'9999',
    display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
    background:'rgba(4,6,14,0.9)', fontFamily:"'Press Start 2P',monospace",
    textAlign:'center', padding:'2rem', boxSizing:'border-box'
  });
  const mk = (tag, st, tx) => { const e = document.createElement(tag); Object.assign(e.style, st); if (tx) e.textContent = tx; return e; };
  const mkBtn = (lab, ac, cb) => {
    const b = mk('button', { fontFamily:"'Press Start 2P',monospace", fontSize:'clamp(0.5rem,1.3vw,0.7rem)', cursor:'pointer', padding:'0.9em 1.8em',
      border:`3px solid ${ac}`, background:'transparent', color:ac, letterSpacing:'0.1em', textTransform:'uppercase', margin:'8px' }, lab);
    b.addEventListener('mouseover', () => { b.style.background = `${ac}22`; });
    b.addEventListener('mouseout',  () => { b.style.background = 'transparent'; });
    b.addEventListener('click', cb); return b;
  };
  ov.appendChild(mk('div', { fontSize:'clamp(2.5rem,8vw,5rem)', marginBottom:'1rem' }, emoji));
  ov.appendChild(mk('div', { fontSize:'clamp(0.9rem,3vw,2rem)', color, marginBottom:'0.8rem', textShadow:`0 0 14px ${color},3px 3px 0 rgba(0,0,0,0.8)`, letterSpacing:'0.12em' }, title));
  ov.appendChild(mk('div', { fontSize:'clamp(0.45rem,1.2vw,0.75rem)', color:'#e0e0cc', lineHeight:'2', marginBottom:'2rem', letterSpacing:'0.06em' }, sub));
  const row = mk('div', { display:'flex', justifyContent:'center', flexWrap:'wrap' });
  row.appendChild(mkBtn('↩ RETRY', color, () => { ov.remove(); resetGameState(false); changeScreen('game'); }));
  row.appendChild(mkBtn('⌂ MENU', '#8a9ab8', () => { ov.remove(); goToMenu(); }));
  ov.appendChild(row);
  document.body.appendChild(ov);
}

/* ═══════════════════════════════════════════════════════════════════
   §14  BOTONES
═══════════════════════════════════════════════════════════════════ */
function bindButtons(){
  const $ = id => document.getElementById(id);
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('btnPressStart', () => { unlockAudio(); changeScreen('mainmenu'); });
  on('btnStartGame',  () => changeScreen('charselect'));
  on('btnHowTo',      () => changeScreen('howtoplay'));
  on('btnHowToBack',  () => changeScreen('mainmenu'));
  on('btnCSBack',     () => changeScreen('mainmenu'));
  on('btnConfirmYes', () => changeScreen('game'));
  on('btnConfirmNo',  () => changeScreen('charselect'));
  on('btnPause',      () => togglePause());
  on('btnResume',     () => togglePause());
  on('btnPauseMenu',  () => goToMenu());
  on('btnPauseRetry', () => { resetGameState(false); changeScreen('game'); });
  const hb = $('btnHide');
  if (hb) {
    hb.addEventListener('click', e => { e.preventDefault(); toggleHide(); });
    hb.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); toggleHide(); }, { passive:false });
  }
  // En la pantalla de carga, Enter/Espacio también continúan
  window.addEventListener('keydown', e => {
    if (GS.screen === 'loading' && (e.code === 'Enter' || e.code === 'Space') && document.getElementById('btnPressStart')?.classList.contains('ready')) {
      e.preventDefault(); unlockAudio(); changeScreen('mainmenu');
    }
  });
}

/* ═══════════════════════════════════════════════════════════════════
   §15  INIT
═══════════════════════════════════════════════════════════════════ */
async function init(){
  bindButtons(); bindCharCards();
  setLoadBar(0); await preloadImages();
  window.addEventListener('resize', () => { if (GS.screen === 'game') resizeCanvas(); });
  // El primer clic en "PRESS START" desbloquea el audio: así la música del menú siempre suena
  const tip = document.getElementById('loadTip'); if (tip) tip.style.display = 'none';
  const ps = document.getElementById('btnPressStart'); if (ps) ps.classList.add('ready');
}
window.addEventListener('DOMContentLoaded', init);
