// Rendu 3D (Three.js), vue à la 1re personne, personnages animés, skins, musique et multijoueur.
// Toute la logique de jeu vient de src/ (testée automatiquement) ; ici on affiche, on écoute les touches et le réseau.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  CONFIG, PROFILES, OBSTACLES, BUSHES, PADS, BOOSTS, createGame, step, inputFromKeys, turnFromKeys, actionsFromKeys,
  abilityFor, formatTime, normalize, toWorldDirection, facingFromYaw, clampPitch, radarPoint, isHidden, moveEntity,
  resolveObstacles, speedOf, distance,
} from '../src/logic.js';
import { MODELS, SKINS, skinsFor, getSkin, isUnlocked, resolveSkin, recordResult, parseStats } from '../src/skins.js';
import { createAudio } from './audio.js';

const EYE_HEIGHT = 1.6;
const STATS_KEY = 'touche-touche-stats';
const NAME_KEY = 'touche-touche-pseudo';
const $ = (id) => document.getElementById(id);
const audio = createAudio();
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Scène ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9cc6ee');
scene.fog = new THREE.Fog('#9cc6ee', 45, 120);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 250);
camera.rotation.order = 'YXZ';

const half = CONFIG.arenaHalfSize;
scene.add(new THREE.HemisphereLight('#ffffff', '#4a6b3a', 1.3));
const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
sun.position.set(25, 45, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -half - 4, right: half + 4, top: half + 4, bottom: -half - 4, far: 120 });
scene.add(sun);

// Sol en damier
const tex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#6fbf5a'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#62b04f'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(half, half);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
})();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshStandardMaterial({ map: tex }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const wallMat = new THREE.MeshStandardMaterial({ color: '#d9cbb0' });
for (const [x, z, w, d] of [[0, -half, half * 2 + 1, 1], [0, half, half * 2 + 1, 1], [-half, 0, 1, half * 2], [half, 0, 1, half * 2]]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), wallMat);
  wall.position.set(x, 0.6, z);
  wall.castShadow = wall.receiveShadow = true;
  scene.add(wall);
}

const treeTrunk = new THREE.CylinderGeometry(0.3, 0.4, 2);
const treeTop = new THREE.ConeGeometry(1.8, 4, 8);
const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a5230' });
const leafMat = new THREE.MeshStandardMaterial({ color: '#2f7d3a' });
for (let i = 0; i < 48; i++) {
  const a = (i / 48) * Math.PI * 2;
  const r = half + 8 + (i % 3) * 5;
  const trunk = new THREE.Mesh(treeTrunk, trunkMat);
  const top = new THREE.Mesh(treeTop, leafMat);
  trunk.position.set(Math.cos(a) * r, 1, Math.sin(a) * r);
  top.position.set(Math.cos(a) * r, 3.9, Math.sin(a) * r);
  trunk.castShadow = top.castShadow = true;
  scene.add(trunk, top);
}
const outside = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: '#4f9443' }));
outside.rotation.x = -Math.PI / 2;
outside.position.y = -0.01;
scene.add(outside);

// Rochers et souches
const rockMat = new THREE.MeshStandardMaterial({ color: '#8a8f98', flatShading: true });
const stumpMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b' });
const stumpTopMat = new THREE.MeshStandardMaterial({ color: '#d8b07a' });
for (const o of OBSTACLES) {
  const m = o.kind === 'rocher'
    ? new THREE.Mesh(new THREE.DodecahedronGeometry(o.r * 1.05, 0), rockMat)
    : new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r * 1.1, o.h, 20), [stumpMat, stumpTopMat, stumpMat]);
  if (o.kind === 'rocher') m.scale.y = o.h / (o.r * 2);
  m.position.set(o.pos.x, o.h / 2, o.pos.z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

// Buissons (on peut entrer dedans)
const bushGeo = new THREE.IcosahedronGeometry(1, 1);
const bushMeshes = BUSHES.map((b, i) => {
  const mat = new THREE.MeshStandardMaterial({ color: i % 2 ? '#3f8f3a' : '#4a9c3f', flatShading: true, transparent: true, opacity: 1 });
  const g = new THREE.Group();
  const blobs = [[0, 1, 0, 1.15], [0.8, 0.8, 0.3, 0.85], [-0.7, 0.75, 0.4, 0.8], [0.2, 0.8, -0.8, 0.85], [-0.4, 1.5, -0.2, 0.7], [0.5, 1.4, 0.5, 0.65]];
  for (const [x, y, z, s] of blobs) {
    const m = new THREE.Mesh(bushGeo, mat);
    m.position.set(x * b.r * 0.6, y * b.r * 0.6, z * b.r * 0.6);
    m.scale.setScalar(s * b.r * 0.75);
    m.castShadow = true;
    g.add(m);
  }
  g.position.set(b.pos.x, 0, b.pos.z);
  scene.add(g);
  return { group: g, mat, bush: b };
});

// Tremplins (orange) et accélérateurs (jaunes)
const padMeshes = PADS.map((p) => {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.1, 0.2, 24), new THREE.MeshStandardMaterial({ color: '#ff8a1f', emissive: '#6a2a00' }));
  base.position.y = 0.1;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 4), new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#553300' }));
  arrow.position.y = 0.8;
  g.add(base, arrow);
  g.position.set(p.pos.x, 0, p.pos.z);
  scene.add(g);
  return { g, arrow };
});
const boostMeshes = BOOSTS.map((b) => {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, 0.06, 32), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#806000' }));
  plate.position.y = 0.03;
  g.add(plate);
  for (let k = 0; k < 3; k++) {
    const chev = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.35, 0.06, 6, 3, Math.PI), new THREE.MeshBasicMaterial({ color: '#ff8a1f' }));
    chev.rotation.x = -Math.PI / 2;
    chev.position.set(0, 0.08, -0.35 + k * 0.35);
    g.add(chev);
  }
  g.position.set(b.pos.x, 0, b.pos.z);
  scene.add(g);
  return { g, plate };
});

// Flaques de glu
const trapGeo = new THREE.CircleGeometry(CONFIG.trapRadius, 24);
const trapMat = new THREE.MeshStandardMaterial({ color: '#b6f23a', emissive: '#3c5c00', transparent: true, opacity: 0.85 });
const trapMeshes = new Map();

const roars = [];
function spawnRoar(x, z) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 48), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.1, z);
  scene.add(ring);
  roars.push({ ring, t: 0 });
}

// ---------- Modèles 3D ----------
const models = {};
// Les fichiers « .txt » contiennent le .glb encodé en base64 (forme utilisée par l'aperçu en ligne).
async function fetchModel(file, onBytes) {
  const res = await fetch(file);
  if (!res.ok) throw new Error(`${file} : erreur ${res.status}`);
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onBytes(received);
  }
  let bytes = new Uint8Array(received);
  let o = 0;
  for (const c of chunks) { bytes.set(c, o); o += c.length; }
  if (file.endsWith('.txt')) {
    const bin = atob(new TextDecoder().decode(bytes).trim());
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

async function loadModels() {
  const loader = new GLTFLoader();
  const ids = Object.keys(MODELS);
  const got = Object.fromEntries(ids.map((id) => [id, 0]));
  const show = () => { $('loading').textContent = `Chargement des personnages… ${(ids.reduce((a, id) => a + got[id], 0) / 1e6).toFixed(1)} Mo`; };
  await Promise.all(ids.map(async (id) => {
    const buffer = await fetchModel(MODELS[id].file, (n) => { got[id] = n; show(); });
    // Textures lues via <img> plutôt que createImageBitmap + fetch(blob:), bloqué par certaines pages protégées
    const saved = self.createImageBitmap;
    self.createImageBitmap = undefined;
    let pending;
    try { pending = loader.parseAsync(buffer, ''); } finally { self.createImageBitmap = saved; }
    const gltf = await pending;
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[id] = gltf;
  }));
}

function applySkin(root, skin) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    const m = o.material;
    if (skin.model === 'mannequin') {
      m.color.set(/joint/i.test(m.name) ? skin.joints : skin.surface);
      if (skin.metal) { m.metalness = skin.metal; m.roughness = 0.3; }
    } else {
      m.color.set(skin.tint);
    }
    if (skin.emissive) m.emissive = new THREE.Color(skin.emissive);
  });
}

function makeLabel(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 30px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(15,23,36,.65)';
  const w = Math.min(250, g.measureText(text).width + 24);
  g.fillRect(128 - w / 2, 8, w, 46);
  g.fillStyle = '#fff';
  g.fillText(text, 128, 42);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.scale.set(2, 0.5, 1);
  sp.position.y = 2.15;
  return sp;
}

function makeCharacter(skinId, label) {
  const skin = getSkin(skinId) ?? SKINS[0];
  const def = MODELS[skin.model];
  const src = models[skin.model];
  const group = new THREE.Group();
  const body = cloneSkinned(src.scene);
  applySkin(body, skin);
  const pivot = new THREE.Group(); // sert à pencher le corps pendant la glissade
  body.rotation.y = def.yawOffset ?? 0;
  pivot.add(body);
  group.add(pivot);
  const mixer = new THREE.AnimationMixer(body);
  const actions = {};
  for (const [key, name] of Object.entries(def.anims)) {
    const clip = THREE.AnimationClip.findByName(src.animations, name);
    if (clip) actions[key] = mixer.clipAction(clip);
  }
  actions.idle?.play();

  const hunter = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#ff2d2d', emissive: '#9a0000' });
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), red);
    ear.position.set(side * 0.1, 1.86, 0);
    ear.rotation.z = -side * 0.35;
    hunter.add(ear);
  }
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), red);
  arrow.rotation.x = Math.PI;
  arrow.position.y = 2.7;
  hunter.add(arrow);
  const hunterRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 32), new THREE.MeshBasicMaterial({ color: '#ff2d2d', transparent: true, opacity: 0.8 }));
  hunterRing.rotation.x = -Math.PI / 2;
  hunterRing.position.y = 0.03;
  hunter.add(hunterRing);
  hunter.visible = false;
  group.add(hunter);
  const fx = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
  fx.rotation.x = Math.PI / 2;
  fx.position.y = 0.15;
  fx.visible = false;
  group.add(fx);
  if (label) group.add(makeLabel(label));
  return { group, pivot, body, mixer, actions, current: 'idle', hunter, arrow, fx, last: null };
}

function setAnim(m, name) {
  if (m.current === name || !m.actions[name]) return;
  const from = m.actions[m.current];
  const to = m.actions[name];
  to.reset().play();
  if (from) to.crossFadeFrom(from, 0.2, false);
  m.current = name;
}

// ---------- État ----------
let mode = 'menu';          // 'menu' | 'solo' | 'multi'
let game = null;            // solo : partie complète ; multi : copie de l'état reçu du serveur
let lastGame = null;
let myId = 'joueur';
let meshes = new Map();
let paused = false;
let thirdPerson = false;
let yaw = 0;
let pitch = 0;
let stats = parseStats(store.get(STATS_KEY));
const selected = { profile: 'rapide', skin: 'eclair' };
let preview = null;
let previewAngle = null;
const keys = new Set();
const pressed = new Set();
let touchDir = { x: 0, z: 0 };
const overlay = $('overlay');
const RULES_HTML = $('overlay-text').innerHTML;

$('pseudo').value = store.get(NAME_KEY) ?? '';
$('pseudo').addEventListener('change', () => store.set(NAME_KEY, $('pseudo').value.trim()));

function showSection(id) {
  for (const s of ['home', 'lobby', 'pausebox']) $(s).hidden = s !== id;
  overlay.classList.remove('hidden');
}
function setOverlayText(html) { $('overlay-text').innerHTML = html ?? RULES_HTML; bindHelp(); }

// ---------- Accueil : personnage, skins, onglets ----------
function renderMenu() {
  $('profiles').innerHTML = Object.values(PROFILES).map((p) =>
    `<button type="button" class="chip ${p.id === selected.profile ? 'on' : ''}" data-profile="${p.id}">${p.nom}</button>`).join('');
  $('profile-desc').textContent = PROFILES[selected.profile].description;
  $('skins').innerHTML = skinsFor(selected.profile).map((s) => {
    const ok = isUnlocked(s, stats);
    const sw = s.model === 'mannequin' ? `linear-gradient(135deg, ${s.surface} 60%, ${s.joints} 60%)` : s.tint === '#ffffff' ? '#556b2f' : s.tint;
    const note = ok ? (s.winsNeeded ? 'débloqué' : 'offert') : `${s.winsNeeded} victoire${s.winsNeeded > 1 ? 's' : ''}`;
    return `<button type="button" class="skin ${s.id === selected.skin ? 'on' : ''}" data-skin="${s.id}" ${ok ? '' : 'disabled'}><i style="background:${sw}"></i>${s.nom}<small>${note}</small></button>`;
  }).join('');
  $('stats').textContent = `Victoires : ${stats.wins} · Parties : ${stats.games}`;
  showPreview();
}
$('profiles').addEventListener('click', (e) => {
  const b = e.target.closest('[data-profile]');
  if (!b) return;
  selected.profile = b.dataset.profile;
  selected.skin = resolveSkin(selected.profile, null, stats).id;
  renderMenu();
});
$('skins').addEventListener('click', (e) => {
  const b = e.target.closest('[data-skin]');
  if (!b || b.disabled) return;
  selected.skin = b.dataset.skin;
  renderMenu();
});
function setTab(multi) {
  $('tab-solo').classList.toggle('on', !multi);
  $('tab-multi').classList.toggle('on', multi);
  $('pane-solo').hidden = multi;
  $('pane-multi').hidden = !multi;
  $('net-msg').textContent = '';
}
$('tab-solo').addEventListener('click', () => setTab(false));
$('tab-multi').addEventListener('click', () => setTab(true));
function bindHelp() { $('help-open')?.addEventListener('click', () => { $('help').hidden = false; }); }
bindHelp();
$('help-close').addEventListener('click', () => { $('help').hidden = true; });

function showPreview() {
  if (!models.mannequin || !models.soldat || mode !== 'menu') return;
  if (preview) scene.remove(preview.group);
  preview = makeCharacter(resolveSkin(selected.profile, selected.skin, stats).id);
  preview.group.position.set(0, 0, 9);
  scene.add(preview.group);
}

// ---------- Construction d'une partie (solo ou multi) ----------
function buildMeshes() {
  for (const m of meshes.values()) scene.remove(m.group);
  for (const m of trapMeshes.values()) scene.remove(m);
  trapMeshes.clear();
  if (preview) { scene.remove(preview.group); preview = null; }
  meshes = new Map();
  for (const e of game.entities) {
    const m = makeCharacter(e.skin, mode === 'multi' && e.id !== myId ? e.name : null);
    scene.add(m.group);
    meshes.set(e.id, m);
  }
  const me = game.entities.find((e) => e.id === myId);
  yaw = Math.atan2(me.pos.x, me.pos.z);
  pitch = -0.05;
}

function enterGame() {
  paused = false;
  overlay.classList.add('hidden');
  document.activeElement?.blur();
  document.body.classList.add('playing');
  setOverlayText();
  lockPointer();
  last = performance.now();
}

function startSolo() {
  mode = 'solo';
  myId = 'joueur';
  game = createGame({ bots: Number($('bots').value), profile: selected.profile, skin: selected.skin, stats });
  buildMeshes();
  enterGame();
  updateHud();
}

function me() { return game?.entities.find((e) => e.id === myId); }
function nameOf(id) { const e = game.entities.find((x) => x.id === id); return e ? (e.id === myId ? 'Toi' : e.name) : '?'; }

function updateHud() {
  $('timer').textContent = formatTime(game.timeLeft);
  const itIsMe = game.itId === myId;
  const status = $('status');
  status.textContent = itIsMe
    ? (game.cooldown > 0 ? 'Tu es chasseur ! Compte jusqu\'à 3…' : 'Tu es chasseur ! Touche quelqu\'un !')
    : `${nameOf(game.itId)} chasse, fuis !`;
  status.className = itIsMe ? 'red' : '';
  document.body.classList.toggle('hunter', itIsMe);
  const sorted = [...game.entities].sort((a, b) => game.scores[a.id] - game.scores[b.id]);
  $('scores').innerHTML = sorted
    .map((e) => `<li class="${e.id === game.itId ? 'it' : ''} ${e.id === myId ? 'me' : ''}">${esc(e.id === myId ? 'Toi' : e.name)} : ${game.scores[e.id].toFixed(1)} s</li>`)
    .join('');
  const p = me();
  const slot = (key, nom, cd) => `<div class="ab ${cd > 0 ? 'wait' : ''}"><kbd>${key}</kbd>${nom}<span>${cd > 0 ? cd.toFixed(1) : '✓'}</span></div>`;
  $('abilities').innerHTML =
    slot('Maj', abilityFor(game, p, 'move').nom, p.cd.move) +
    slot('E', abilityFor(game, p, 'special').nom, p.cd.special) +
    slot('C', 'Glissade', p.slideCd ?? 0) +
    (p.slowTimer > 0 ? `<div class="ab slow">Ralenti</div>` : '') +
    (isHidden(p) ? `<div class="ab" style="color:#8ef08e;font-weight:700">Caché</div>` : '');
  $('vignette').classList.toggle('hidden-in-bush', isHidden(p) && !itIsMe);
}

// Radar (vu de dessus, « devant » en haut)
const radar = $('radar');
const rctx = radar.getContext('2d');
function drawRadar() {
  const W = radar.width;
  const c = W / 2;
  const range = 30;
  const k = (c - 8) / range;
  rctx.clearRect(0, 0, W, W);
  rctx.fillStyle = 'rgba(15,23,36,.7)';
  rctx.beginPath(); rctx.arc(c, c, c - 1, 0, Math.PI * 2); rctx.fill();
  const p = me();
  rctx.save();
  rctx.beginPath(); rctx.arc(c, c, c - 1, 0, Math.PI * 2); rctx.clip();
  const dot = (q, color, r) => { rctx.fillStyle = color; rctx.beginPath(); rctx.arc(c + q.x * k, c + q.y * k, r, 0, Math.PI * 2); rctx.fill(); };
  for (const o of OBSTACLES) { const q = radarPoint(p, o, yaw, range + 3); if (q) dot(q, o.kind === 'rocher' ? '#9aa0aa' : '#b07a45', Math.max(2, o.r * k)); }
  for (const b of BUSHES) { const q = radarPoint(p, b, yaw, range + 3); if (q) dot(q, '#2e7d32', b.r * k); }
  for (const t of game.traps) { const q = radarPoint(p, t, yaw, range); if (q) dot(q, '#b6f23a', 3); }
  for (const e of game.entities) {
    if (e.id === myId) continue;
    const q = radarPoint(p, e, yaw, range);
    if (q) dot(q, e.id === game.itId ? '#ff3b3b' : '#ffffff', e.id === game.itId ? 6 : 4);
  }
  rctx.restore();
  rctx.fillStyle = game.itId === myId ? '#ff3b3b' : '#4ea8ff';
  rctx.beginPath(); rctx.moveTo(c, c - 8); rctx.lineTo(c - 6, c + 6); rctx.lineTo(c + 6, c + 6); rctx.closePath(); rctx.fill();
}

function handleEvents(events) {
  for (const ev of events ?? []) {
    const mine = ev.id === myId;
    if (ev.type === 'tag') { if (ev.to === myId || ev.from === myId) flash(); audio.sfx('tag'); }
    if (ev.type === 'ability') {
      if (ev.ability === 'rugissement') {
        const e = game.entities.find((x) => x.id === ev.id);
        if (e) spawnRoar(e.pos.x, e.pos.z);
        audio.sfx('rugissement');
      } else if (mine) audio.sfx(ev.ability);
    }
    if (mine && ['jump', 'slide', 'pad', 'boost'].includes(ev.type)) audio.sfx(ev.type);
    if (ev.type === 'trap') audio.sfx('glu');
  }
}

function showResults() {
  const winner = game.winnerId;
  const sorted = [...game.entities].sort((a, b) => game.scores[a.id] - game.scores[b.id]);
  const rank = sorted.findIndex((e) => e.id === myId) + 1;
  const res = recordResult(stats, winner === myId);
  stats = res.stats;
  store.set(STATS_KEY, JSON.stringify(stats));
  const n = res.newlyUnlocked.length;
  const unlocked = n ? `<br /><strong class="gold">Skin${n > 1 ? 's' : ''} débloqué${n > 1 ? 's' : ''} : ${res.newlyUnlocked.map((s) => `${s.nom} (${PROFILES[s.profile].nom})`).join(', ')}</strong>` : '';
  setOverlayText(
    (winner === myId ? '<strong>Bravo, tu as gagné !</strong>' : `<strong>${esc(nameOf(winner))} gagne.</strong> Tu finis ${rank}e sur ${sorted.length}.`) +
    `<br />Tu as été chasseur pendant ${game.scores[myId].toFixed(1)} s.` + unlocked);
}

function leaveGameView() {
  unlockPointer();
  for (const m of meshes.values()) scene.remove(m.group);
  for (const m of trapMeshes.values()) scene.remove(m);
  trapMeshes.clear();
  meshes = new Map();
  lastGame = game;
  game = null;
  document.body.classList.remove('hunter', 'playing');
  $('vignette').classList.remove('hidden-in-bush');
  mode = net.room ? 'lobby' : 'menu';
}

function endSolo() {
  showResults();
  leaveGameView();
  mode = 'menu';
  $('start').textContent = 'Rejouer';
  showSection('home');
  renderMenu();
}

function pause(on) {
  if (!game || game.over) return;
  if (mode === 'solo') paused = on;
  if (on) {
    setOverlayText(mode === 'multi' ? '<strong>Menu</strong> · la partie continue pendant ce temps.' : '<strong>Pause</strong>');
    showSection('pausebox');
    unlockPointer();
  } else {
    overlay.classList.add('hidden');
    last = performance.now();
    lockPointer();
  }
}

function flash() {
  const f = $('flash');
  f.style.transition = 'none';
  f.style.opacity = '0.35';
  requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = '0'; });
}

// ---------- Multijoueur (WebSocket) ----------
const net = { ws: null, room: null, lastSend: 0, actions: {} };

function netUrl() {
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
function netSend(msg) { if (net.ws?.readyState === 1) net.ws.send(JSON.stringify(msg)); }

function connect(firstMessage) {
  const pseudo = $('pseudo').value.trim();
  if (pseudo.length < 2) { $('net-msg').textContent = 'Choisis d\'abord un pseudo (2 caractères minimum).'; $('pseudo').focus(); return; }
  store.set(NAME_KEY, pseudo);
  const prefs = { name: pseudo, profile: selected.profile, skin: resolveSkin(selected.profile, selected.skin, stats).id, wins: stats.wins };
  $('net-msg').textContent = 'Connexion…';
  let ws;
  try {
    if (!/^https?:$/.test(location.protocol)) throw new Error('page locale');
    ws = new WebSocket(netUrl());
  } catch {
    $('net-msg').textContent = 'Multijoueur indisponible ici : il fonctionne quand le jeu tourne sur son serveur (npm start, ou la version en ligne sur Render).';
    return;
  }
  net.ws = ws;
  let opened = false;
  ws.onopen = () => { opened = true; netSend({ ...firstMessage, ...prefs }); };
  ws.onerror = () => {
    if (!opened) $('net-msg').textContent = 'Multijoueur indisponible ici : il fonctionne quand le jeu tourne sur son serveur (npm start, ou la version en ligne sur Render).';
  };
  ws.onclose = () => {
    if (net.ws !== ws) return;
    net.ws = null;
    if (net.room) {
      net.room = null;
      if (game) leaveGameView();
      mode = 'menu';
      setOverlayText('<strong>Connexion au serveur perdue.</strong>');
      showSection('home');
      renderMenu();
    }
  };
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    onNet(msg);
  };
}

function renderLobby() {
  const r = net.room;
  $('lobby-code').textContent = r.code;
  $('lobby-players').innerHTML = r.players.map((p) =>
    `<li>${esc(p.name)} <small>${PROFILES[p.profile]?.nom ?? ''} · ${esc(getSkin(p.skin)?.nom ?? '')}${p.id === r.hostId ? ' · hôte' : ''}${p.id === myId ? ' · toi' : ''}</small></li>`).join('');
  const host = r.hostId === myId;
  $('host-controls').hidden = !host;
  $('lobby-wait').hidden = host;
  $('lobby-bots').value = String(r.bots);
}

function onNet(msg) {
  if (msg.t === 'error') {
    const target = net.room ? $('lobby-msg') : $('net-msg');
    target.textContent = msg.message;
    if (!net.room) { net.ws?.close(); net.ws = null; }
  } else if (msg.t === 'joined') {
    myId = msg.you;
    net.room = msg.room;
    mode = 'lobby';
    $('net-msg').textContent = '';
    $('lobby-msg').textContent = '';
    renderLobby();
    showSection('lobby');
  } else if (msg.t === 'lobby') {
    net.room = msg.room;
    renderLobby();
  } else if (msg.t === 'start') {
    net.room = msg.room;
    mode = 'multi';
    game = structuredClone(msg.state);
    buildMeshes();
    for (const e of game.entities) e.target = { ...e.pos };
    enterGame();
  } else if (msg.t === 'state' && mode === 'multi' && game) {
    applySnapshot(msg.state);
  }
}

// Fusionne l'état du serveur : on garde la position prédite pour soi (corrigée en douceur), on lisse les autres.
function applySnapshot(s) {
  for (const se of s.entities) {
    let e = game.entities.find((x) => x.id === se.id);
    if (!e) continue;
    const keepFacing = e.id === myId ? e.facing : se.facing;
    const pos = e.pos;
    Object.assign(e, se);
    e.facing = keepFacing;
    if (se.id === myId) {
      const d = distance(pos, se.pos);
      e.pos = d > 3 ? { ...se.pos } : { x: pos.x + (se.pos.x - pos.x) * 0.25, z: pos.z + (se.pos.z - pos.z) * 0.25 };
    } else {
      e.pos = pos;
      e.target = { ...se.pos };
    }
  }
  Object.assign(game, { itId: s.itId, timeLeft: s.timeLeft, cooldown: s.cooldown, scores: s.scores, tags: s.tags, traps: s.traps, over: s.over, winnerId: s.winnerId });
  handleEvents(s.events);
  if (s.over) {
    showResults();
    leaveGameView();
    mode = 'lobby';
    showSection('lobby');
    if (net.room) renderLobby();
  }
}

$('create-room').addEventListener('click', () => connect({ t: 'create' }));
$('join-room').addEventListener('click', () => connect({ t: 'join', code: $('room-code').value }));
$('room-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('join-room').click(); });
$('lobby-bots').addEventListener('change', () => netSend({ t: 'bots', bots: Number($('lobby-bots').value) }));
$('lobby-start').addEventListener('click', () => { $('lobby-msg').textContent = ''; netSend({ t: 'start' }); });
$('lobby-leave').addEventListener('click', () => {
  netSend({ t: 'leave' });
  net.room = null;
  net.ws?.close();
  net.ws = null;
  mode = 'menu';
  setOverlayText();
  showSection('home');
  renderMenu();
});

// ---------- Boucle ----------
let last = performance.now();
const clock = new THREE.Clock();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const animDt = Math.min(0.05, clock.getDelta());
  const t = now / 1000;

  if (game && (mode === 'solo' ? !paused : true)) {
    const inMenu = mode === 'multi' && !overlay.classList.contains('hidden');
    if (!inMenu) yaw -= turnFromKeys(keys) * 2.6 * dt;
    const kb = inMenu ? { x: 0, z: 0 } : inputFromKeys(keys);
    const local = kb.x || kb.z ? kb : normalize(touchDir);
    const dir = toWorldDirection(local, yaw);
    const actions = inMenu ? {} : actionsFromKeys(pressed);
    pressed.clear();
    if (mode === 'solo') {
      step(game, { ...dir, ...actions, facing: facingFromYaw(yaw) }, dt);
      handleEvents(game.events);
      if (game.over) { endSolo(); }
    } else {
      // Prédiction locale de son propre déplacement, puis envoi des commandes au serveur
      const p = me();
      const frozen = game.itId === myId && game.cooldown > 0;
      if (p && !frozen) {
        const d = p.slideTimer > 0 && p.slideDir ? p.slideDir : dir;
        moveEntity(p, d, speedOf(game, p), dt);
        resolveObstacles(p);
        p.facing = facingFromYaw(yaw);
      }
      for (const k of Object.keys(actions)) if (actions[k]) net.actions[k] = true;
      if (now - net.lastSend > 33) {
        netSend({ t: 'input', ...dir, facing: facingFromYaw(yaw), ...net.actions });
        net.actions = {};
        net.lastSend = now;
      }
      for (const e of game.entities) {
        if (e.id !== myId && e.target) {
          e.pos = { x: e.pos.x + (e.target.x - e.pos.x) * Math.min(1, dt * 15), z: e.pos.z + (e.target.z - e.pos.z) * Math.min(1, dt * 15) };
        }
      }
    }
    if (game) { updateHud(); drawRadar(); }
  }

  for (const p of padMeshes) p.arrow.position.y = 0.8 + Math.sin(t * 4) * 0.15;
  for (const b of boostMeshes) b.plate.material.emissiveIntensity = 0.6 + Math.sin(t * 6) * 0.4;

  if (game) {
    const p = me();
    for (const e of game.entities) {
      const m = meshes.get(e.id);
      if (!m) continue;
      const isIt = e.id === game.itId;
      const prev = m.last ?? e.pos;
      const speed = dt > 0 ? Math.hypot(e.pos.x - prev.x, e.pos.z - prev.z) / dt : 0;
      m.last = { ...e.pos };
      const frozenView = mode === 'solo' && paused;
      if (!frozenView) setAnim(m, speed > 5.5 ? 'run' : speed > 0.4 ? 'walk' : 'idle');
      m.mixer.update(frozenView ? 0 : animDt);
      m.group.position.set(e.pos.x, e.y, e.pos.z);
      m.group.rotation.y = e.facing;
      m.pivot.rotation.x += ((e.slideTimer > 0 ? -1.0 : 0) - m.pivot.rotation.x) * Math.min(1, dt * 15);
      m.hunter.visible = isIt;
      m.arrow.position.y = 2.7 + Math.sin(t * 4) * 0.12;
      m.arrow.rotation.y = t * 2;
      const blinking = isIt && game.cooldown > 0;
      m.body.visible = !blinking || Math.floor(t * 8) % 2 === 0;
      m.fx.visible = e.boostTimer > 0 || e.slowTimer > 0;
      m.fx.material.color.set(e.slowTimer > 0 ? '#3fa9ff' : '#ffd23f');
      if (e.id === myId) m.group.visible = thirdPerson;
    }
    // Buisson transparent quand on est dedans
    for (const b of bushMeshes) {
      const inside = p && distance(p.pos, b.bush.pos) < b.bush.r + 0.5;
      b.mat.opacity += ((inside ? 0.3 : 1) - b.mat.opacity) * Math.min(1, dt * 10);
      b.mat.depthWrite = b.mat.opacity > 0.9;
    }
    const alive = new Set(game.traps.map((tr) => tr.id));
    for (const [id, mesh] of trapMeshes) if (!alive.has(id)) { scene.remove(mesh); trapMeshes.delete(id); }
    for (const tr of game.traps) {
      if (!trapMeshes.has(tr.id)) {
        const mesh = new THREE.Mesh(trapGeo, trapMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(tr.pos.x, 0.03, tr.pos.z);
        scene.add(mesh);
        trapMeshes.set(tr.id, mesh);
      }
    }
    if (p) {
      if (thirdPerson) {
        const back = toWorldDirection({ x: 0, z: 1 }, yaw);
        camera.position.set(p.pos.x + back.x * 4.5, p.y + 2.6, p.pos.z + back.z * 4.5);
        camera.rotation.set(pitch - 0.25, yaw, 0);
      } else {
        const sliding = p.slideTimer > 0;
        const running = meshes.get(myId)?.current === 'run' && p.vy === 0;
        const bob = running && !sliding ? Math.sin(t * 14) * 0.04 : 0;
        camera.position.set(p.pos.x, p.y + (sliding ? 0.9 : EYE_HEIGHT) + bob, p.pos.z);
        camera.rotation.set(pitch, yaw, sliding ? 0.08 : 0);
      }
    }
  } else {
    const wide = window.innerWidth > 900;
    camera.position.set(wide ? -1.6 : 0, 1.3, 12.6);
    camera.rotation.set(0, 0, 0);
    camera.lookAt(wide ? -1.6 : 0, 1.05, 9);
    if (preview) {
      preview.group.rotation.y = previewAngle ?? now / 1500;
      preview.mixer.update(animDt);
    }
  }
  for (let i = roars.length - 1; i >= 0; i--) {
    const r = roars[i];
    r.t += 1 / 60;
    const k = 1 + (r.t / 0.4) * 5.5;
    r.ring.scale.set(k, k, k);
    r.ring.material.opacity = Math.max(0, 0.8 - r.t * 2);
    if (r.t > 0.4) { scene.remove(r.ring); roars.splice(i, 1); }
  }
  renderer.render(scene, camera);
}

// ---------- Contrôles ----------
const canvas = renderer.domElement;
let wasLocked = false;
function lockPointer() {
  if (matchMedia('(pointer: coarse)').matches) return;
  try {
    const p = canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => {});
  } catch { /* refusé : on garde le cliquer-glisser */ }
}
function unlockPointer() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (wasLocked && !locked && game && !game.over && overlay.classList.contains('hidden')) pause(true);
  wasLocked = locked;
});
const look = (dx, dy, k = 0.0025) => {
  if (Math.abs(dx) > 250 || Math.abs(dy) > 250) return; // saut parasite à la capture de la souris
  yaw -= dx * k;
  pitch = clampPitch(pitch - dy * k);
};
let dragging = false;
canvas.addEventListener('mousedown', () => {
  if (game && overlay.classList.contains('hidden') && !document.pointerLockElement) lockPointer();
  dragging = true;
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!game || !overlay.classList.contains('hidden')) return;
  if (document.pointerLockElement === canvas || dragging) look(e.movementX, e.movementY);
});

function toggleMusic() {
  const on = audio.toggleMusic();
  $('music').classList.toggle('off', !on);
}
$('music').addEventListener('click', (e) => { audio.unlock(); audio.startMusic(); toggleMusic(); e.currentTarget.blur(); });
$('music').classList.toggle('off', !audio.musicOn);
// La musique démarre au premier clic ou à la première touche (les navigateurs l'exigent)
const startAudio = () => { audio.unlock(); audio.startMusic(); };
window.addEventListener('pointerdown', startAudio, { once: true });
window.addEventListener('keydown', startAudio, { once: true });

window.addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLInputElement;
  if (e.code === 'Escape') {
    if (!$('help').hidden) { $('help').hidden = true; return; }
    if (game && !game.over) pause(overlay.classList.contains('hidden'));
    return;
  }
  if (typing) return;
  if (e.code === 'KeyM') { toggleMusic(); return; }
  if (e.code === 'KeyV' && game) { thirdPerson = !thirdPerson; return; }
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

$('start').addEventListener('click', () => startSolo());
$('resume').addEventListener('click', () => { pause(false); document.activeElement?.blur(); });
$('quit').addEventListener('click', () => {
  if (mode === 'multi') {
    netSend({ t: 'leave' });
    net.room = null;
    net.ws?.close();
    net.ws = null;
  }
  leaveGameView();
  mode = 'menu';
  setOverlayText();
  showSection('home');
  renderMenu();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Tactile
const joy = $('joystick');
const stick = $('stick');
function onJoy(e) {
  const r = joy.getBoundingClientRect();
  const p = e.targetTouches[0];
  const dx = p.clientX - (r.left + r.width / 2);
  const dy = p.clientY - (r.top + r.height / 2);
  const len = Math.min(45, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx);
  stick.style.transform = `translate(${Math.cos(a) * len}px, ${Math.sin(a) * len}px)`;
  touchDir = len > 8 ? { x: Math.cos(a), z: Math.sin(a) } : { x: 0, z: 0 };
  e.preventDefault();
}
joy.addEventListener('touchstart', onJoy, { passive: false });
joy.addEventListener('touchmove', onJoy, { passive: false });
joy.addEventListener('touchend', () => { touchDir = { x: 0, z: 0 }; stick.style.transform = ''; });
let lookTouch = null;
canvas.addEventListener('touchstart', (e) => { const tt = e.changedTouches[0]; lookTouch = { id: tt.identifier, x: tt.clientX, y: tt.clientY }; }, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  for (const tt of e.changedTouches) {
    if (lookTouch && tt.identifier === lookTouch.id && game) {
      look(tt.clientX - lookTouch.x, tt.clientY - lookTouch.y, 0.005);
      lookTouch.x = tt.clientX; lookTouch.y = tt.clientY;
    }
  }
}, { passive: true });
for (const [id, code] of [['btn-jump', 'Space'], ['btn-move', 'ShiftLeft'], ['btn-special', 'KeyE'], ['btn-slide', 'KeyC']]) {
  $(id).addEventListener('touchstart', (e) => { pressed.add(code); e.preventDefault(); }, { passive: false });
}

// ---------- Démarrage ----------
requestAnimationFrame(frame);
for (const id of ['start', 'create-room', 'join-room']) $(id).disabled = true;
showSection('home');
renderMenu();
loadModels()
  .then(() => {
    $('loading').textContent = '';
    for (const id of ['start', 'create-room', 'join-room']) $(id).disabled = false;
    selected.skin = resolveSkin(selected.profile, null, stats).id;
    renderMenu();
  })
  .catch((err) => {
    console.error(err);
    $('loading').textContent = 'Impossible de charger les personnages 3D. Recharge la page.';
  });

// Accès pour les tests manuels / la console du navigateur
window.__jeu = {
  get state() { return game ?? lastGame; },
  get mode() { return mode; },
  get myId() { return myId; },
  get view() { return { yaw, pitch, thirdPerson }; },
  get stats() { return stats; },
  get ready() { return Boolean(models.mannequin && models.soldat); },
  get audio() { return { musicOn: audio.musicOn, playing: audio.playing }; },
  setPreviewAngle(a) { previewAngle = a; },
  setView(y, p = 0) { yaw = y; pitch = clampPitch(p); },
  setStats(s) { stats = parseStats(JSON.stringify(s)); store.set(STATS_KEY, JSON.stringify(stats)); renderMenu(); },
  SKINS,
};
