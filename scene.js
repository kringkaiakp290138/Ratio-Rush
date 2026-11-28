// =====================================================================
//  RATIO RUSH — ฉากโต๊ะ 3 มิติ (Three.js) และการวาดหน้าการ์ด
// =====================================================================
import * as THREE from 'three';
import { COLOR_HEX, ratioText } from './engine.js?v=5';

const FONT = '"Kanit", "Sarabun", "Noto Sans Thai", sans-serif';
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const W = 256, H = 384;

export function cardKey(c) {
  if (!c) return 'back';
  return [c.kind, c.color || '', (c.terms || []).join('-'), c.pic ? c.pic.join('') : ''].join('|');
}

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function fitText(g, text, maxW, size, weight = 800) {
  let s = size;
  do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > maxW && s > 14);
}
function shortLabel(c) {
  switch (c.kind) {
    case 'ratio': return ratioText(c.terms).replace(/ /g, '');
    case 'skip': return '⊘'; case 'reverse': return '⇄'; case 'draw2': return '+2';
    case 'missing': return '?'; case 'wild': return '★'; case 'wild4': return '+4';
    case 'setratio': return '🎯'; case 'challenge': return '⚖';
  }
  return '';
}

function drawBack(g) {
  g.fillStyle = '#fff'; rr(g, 0, 0, W, H, 26); g.fill();
  const grd = g.createLinearGradient(0, 0, W, H);
  grd.addColorStop(0, '#1a237e'); grd.addColorStop(1, '#0d1442');
  g.fillStyle = grd; rr(g, 12, 12, W - 24, H - 24, 18); g.fill();
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.45);
  g.beginPath(); g.ellipse(0, 0, 92, 150, 0, 0, Math.PI * 2); g.fillStyle = '#e53935'; g.fill();
  g.restore();
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.3);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 52px ${FONT}`; g.lineWidth = 8; g.strokeStyle = '#0d1442';
  g.strokeText('RATIO', 0, -32); g.fillStyle = '#ffd54f'; g.fillText('RATIO', 0, -32);
  g.strokeText('RUSH', 0, 30); g.fillStyle = '#fff'; g.fillText('RUSH', 0, 30);
  g.restore();
}

function drawWheel(g, rx, ry) {
  // วงรีสี่สีสำหรับการ์ดไม่มีสี
  const cols = ['#e53935', '#1e78e0', '#2e9e4a', '#f9b700'];
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.moveTo(0, 0);
    g.ellipse(0, 0, rx, ry, 0, i * Math.PI / 2, (i + 1) * Math.PI / 2);
    g.closePath(); g.fillStyle = cols[i]; g.fill();
  }
}

function drawFace(g, c) {
  const col = c.color ? COLOR_HEX[c.color] : '#1b1b1f';
  g.fillStyle = '#fff'; rr(g, 0, 0, W, H, 26); g.fill();
  g.fillStyle = col; rr(g, 12, 12, W - 24, H - 24, 18); g.fill();
  // วงรีกลางการ์ด
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.45);
  if (!c.color && (c.kind === 'wild' || c.kind === 'wild4')) drawWheel(g, 92, 150);
  else { g.beginPath(); g.ellipse(0, 0, 92, 150, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }
  g.restore();

  g.textAlign = 'center'; g.textBaseline = 'middle';
  const ink = c.color ? col : '#1b1b1f';
  const cx = W / 2, cy = H / 2;
  const sub = (t, y = cy + 78) => { g.font = `600 22px ${FONT}`; g.fillStyle = '#333'; g.fillText(t, cx, y); };

  if (c.kind === 'ratio' && c.pic) {
    const [a, b] = c.terms, [ea, eb] = c.pic;
    const row = (n, e, y) => {
      const per = Math.min(n, 3), rows = Math.ceil(n / 3), size = n > 3 ? 34 : 42;
      g.font = `${size}px ${EMOJI_FONT}`;
      for (let r = 0; r < rows; r++) {
        const k = Math.min(3, n - r * 3);
        for (let i = 0; i < k; i++) g.fillText(e, cx + (i - (k - 1) / 2) * (size + 6), y + (r - (rows - 1) / 2) * (size + 4));
      }
      return per;
    };
    row(a, ea, cy - 62);
    g.font = `800 46px ${FONT}`; g.fillStyle = ink; g.fillText(':', cx, cy + 2);
    row(b, eb, cy + 64);
  } else if (c.kind === 'ratio') {
    const t = ratioText(c.terms);
    fitText(g, t, 186, c.terms.length === 3 ? 50 : 64);
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.18)'; g.strokeText(t, cx + 2, cy + 3);
    g.fillStyle = ink; g.fillText(t, cx, cy);
  } else if (c.kind === 'skip') {
    g.strokeStyle = ink; g.lineWidth = 16;
    g.beginPath(); g.arc(cx, cy - 8, 50, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx - 35, cy + 27); g.lineTo(cx + 35, cy - 43); g.stroke();
    sub('ข้าม');
  } else if (c.kind === 'reverse') {
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 45, cy - 28); g.lineTo(cx + 35, cy - 28); g.stroke();
    g.beginPath(); g.moveTo(cx + 52, cy - 28); g.lineTo(cx + 28, cy - 48); g.lineTo(cx + 28, cy - 8); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 45, cy + 12); g.lineTo(cx - 35, cy + 12); g.stroke();
    g.beginPath(); g.moveTo(cx - 52, cy + 12); g.lineTo(cx - 28, cy - 8); g.lineTo(cx - 28, cy + 32); g.closePath(); g.fill();
    sub('กลับทิศ');
  } else if (c.kind === 'draw2' || c.kind === 'wild4') {
    const t = c.kind === 'draw2' ? '+2' : '+4';
    g.font = `800 92px ${FONT}`;
    if (c.kind === 'wild4') { g.lineWidth = 10; g.strokeStyle = '#1b1b1f'; g.strokeText(t, cx, cy - 6); g.fillStyle = '#fff'; }
    else g.fillStyle = ink;
    g.fillText(t, cx, cy - 6);
    if (c.kind === 'draw2') sub('จั่วสอง');
  } else if (c.kind === 'missing') {
    g.strokeStyle = ink; g.lineWidth = 8; rr(g, cx - 42, cy - 62, 84, 96, 12); g.stroke();
    g.font = `800 76px ${FONT}`; g.fillStyle = ink; g.fillText('?', cx, cy - 12);
    sub('หาค่าที่หายไป', cy + 70);
  } else if (c.kind === 'wild') {
    g.font = `800 40px ${FONT}`; g.lineWidth = 8; g.strokeStyle = '#1b1b1f';
    g.strokeText('เปลี่ยนสี', cx, cy); g.fillStyle = '#fff'; g.fillText('เปลี่ยนสี', cx, cy);
  } else if (c.kind === 'setratio') {
    g.font = `88px ${EMOJI_FONT}`; g.fillText('🎯', cx, cy - 22);
    sub('ตั้งโจทย์', cy + 62);
  } else if (c.kind === 'challenge') {
    g.font = `88px ${EMOJI_FONT}`; g.fillText('⚖️', cx, cy - 22);
    sub('ท้าพิสูจน์', cy + 62);
  }

  // มุมการ์ด
  const lab = shortLabel(c);
  g.fillStyle = '#fff';
  const isEmoji = c.kind === 'setratio' || c.kind === 'challenge';
  g.font = isEmoji ? `30px ${EMOJI_FONT}` : `800 ${lab.length > 6 ? 24 : lab.length > 4 ? 30 : 36}px ${FONT}`;
  g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.35)';
  g.textAlign = 'left'; if (!isEmoji) g.strokeText(lab, 22, 38); g.fillText(lab, 22, 38);
  g.save(); g.translate(W - 22, H - 38); g.rotate(Math.PI); g.textAlign = 'left'; if (!isEmoji) g.strokeText(lab, 0, 0); g.fillText(lab, 0, 0); g.restore();
}

const canvasCache = new Map();
export function cardCanvas(card) {
  const k = cardKey(card);
  if (canvasCache.has(k)) return canvasCache.get(k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  if (card) drawFace(g, card); else drawBack(g);
  canvasCache.set(k, cv);
  return cv;
}
const imgCache = new Map();
export function cardImage(card) {
  const k = cardKey(card);
  if (!imgCache.has(k)) imgCache.set(k, cardCanvas(card).toDataURL('image/png'));
  return imgCache.get(k);
}
export function clearCardCache() { canvasCache.clear(); imgCache.clear(); }

// ---------- ช่วยเคลื่อนไหว ----------
const ease = t => 1 - Math.pow(1 - t, 3);

const PILE_SCALE = 1.5;   // ขนาดการ์ดบนกองกลาง (เท่าของการ์ดปกติ)
const FAN_SCALE = 0.55;   // ขนาดการ์ดในมือของผู้เล่นคนอื่น
const SEAT_COLORS = ['#ff7043', '#ab47bc', '#26c6da', '#9ccc65', '#ffca28', '#ec407a'];

export class TableScene {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color('#0b1626');
    sc.fog = new THREE.Fog('#0b1626', 22, 45);
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
    this.camBase = new THREE.Vector3(0, 10, 7); this.camLook = new THREE.Vector3(0, 0, 0.8);

    sc.add(new THREE.HemisphereLight(0xffffff, 0x223344, 0.85));
    const dl = new THREE.DirectionalLight(0xffffff, 1.25);
    dl.position.set(3, 12, 6); dl.castShadow = true;
    dl.shadow.bias = -0.0008; dl.shadow.normalBias = 0.02;
    dl.shadow.mapSize.set(1024, 1024);
    Object.assign(dl.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    sc.add(dl);
    const spot = new THREE.PointLight(0xfff1c4, 0.6, 14); spot.position.set(0, 5, 0); sc.add(spot);

    // พื้นและโต๊ะ
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#13233a', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.2; floor.receiveShadow = true; sc.add(floor);
    this.tableGroup = new THREE.Group(); sc.add(this.tableGroup);
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.3, 72),
      new THREE.MeshStandardMaterial({ color: '#1f6e46', roughness: 0.95 }));
    felt.receiveShadow = true; this.tableGroup.add(felt);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.22, 16, 96),
      new THREE.MeshStandardMaterial({ color: '#7a4f2c', roughness: 0.6, metalness: 0.1 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.12; rim.castShadow = true; this.tableGroup.add(rim);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 1.1, 32), new THREE.MeshStandardMaterial({ color: '#4e3420' }));
    leg.position.y = -0.7; this.tableGroup.add(leg);

    // วัสดุการ์ด
    this.cardGeo = new THREE.BoxGeometry(1, 0.008, 1.5);
    this.fanGeo = new THREE.BoxGeometry(1, 0.004, 1.5);
    this.edgeMat = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.6 });
    this.backMat = new THREE.MeshStandardMaterial({ map: this.tex(null), roughness: 0.55 });
    this.faceMats = new Map();

    // กองการ์ด
    this.pilePos = new THREE.Vector3(0.7, 0.16, 0);
    this.deckPos = new THREE.Vector3(-1.1, 0.16, 0);
    this.pile = []; // {id, mesh}
    const deck = this.deck = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 1.5),
      [this.edgeMat, this.edgeMat, this.backMat, this.edgeMat, this.edgeMat, this.edgeMat]);
    deck.scale.set(0.85, 1, 0.85); deck.rotation.y = 0.08; deck.castShadow = true; sc.add(deck);

    // วงแหวนบอกสี
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.6, 64), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2; sc.add(this.ring);

    // ลูกศรบอกทิศทาง
    this.arrows = new THREE.Group(); sc.add(this.arrows);
    const am = new THREE.MeshStandardMaterial({ color: '#ffe082', emissive: '#a07800', emissiveIntensity: 0.4 });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 3), am);
      const a = i * Math.PI * 2 / 3;
      cone.position.set(Math.cos(a) * 1.82, 0.2, Math.sin(a) * 1.82);
      cone.scale.set(1, 1, 0.35);
      cone.rotation.set(0, -(a + Math.PI / 2), -Math.PI / 2);
      this.arrows.add(cone);
    }
    this.dir = 1;

    this.forcedSprite = null; this.forcedKey = '';
    this.seats = {}; this.order = []; this.meId = null; this.active = null;
    this.tweens = []; this.particles = []; this.shakeT = 0;
    this.onFrame = null; this.onDeckTap = null;

    const ray = new THREE.Raycaster(), v = new THREE.Vector2();
    canvas.addEventListener('pointerdown', e => {
      const b = canvas.getBoundingClientRect();
      v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(v, this.camera);
      if (ray.intersectObject(this.deck).length && this.onDeckTap) this.onDeckTap();
    });
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.clock = new THREE.Clock();
    this.running = true;
    const loop = () => { requestAnimationFrame(loop); if (this.running) this.frame(); };
    loop();
  }

  tex(card) {
    const t = new THREE.CanvasTexture(cardCanvas(card));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  faceMat(card) {
    const k = cardKey(card);
    if (!this.faceMats.has(k)) this.faceMats.set(k, new THREE.MeshStandardMaterial({ map: this.tex(card), roughness: 0.55 }));
    return this.faceMats.get(k);
  }
  cardMesh(card) {
    const m = new THREE.Mesh(this.cardGeo, [this.edgeMat, this.edgeMat, card ? this.faceMat(card) : this.backMat, this.backMat, this.edgeMat, this.edgeMat]);
    m.castShadow = true;
    return m;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = h > w;
    if (this.portrait) { this.camera.fov = 52; this.camBase.set(0, 13.6, 6.9); this.camLook.set(0, 0, 0.35); this.rx = 2.55; this.rz = 3.7; }
    else { this.camera.fov = 44; this.camBase.set(0, 9.6, 6.6); this.camLook.set(0, 0, 0.9); this.rx = 4.0; this.rz = 3.05; }
    this.tableGroup.scale.set(this.rx / 3.9 * 1.05, 1, this.rz / 3.9 * 1.12);
    this.camera.updateProjectionMatrix();
    this.layoutCenter();
    if (this.order.length) this.setSeats(this.order, this.meId, true);
  }

  // กองกลางและกองจั่ว: จอแนวตั้งวางกองจั่วไว้ด้านบน จอแนวนอนวางไว้ด้านซ้าย
  layoutCenter() {
    const pile = this.portrait ? new THREE.Vector3(0, 0.16, 0.95) : new THREE.Vector3(0.8, 0.16, 0.3);
    const deck = this.portrait ? new THREE.Vector3(0, 0.16, -1.25) : new THREE.Vector3(-1.65, 0.16, 0.3);
    const d = pile.clone().sub(this.pilePos);
    for (const p of this.pile) p.mesh.position.add(d);
    this.pilePos.copy(pile); this.deckPos.copy(deck);
    this.deck.position.set(deck.x, 0.32, deck.z);
    this.ring.position.set(pile.x, 0.155, pile.z);
    this.arrows.position.set(pile.x, 0, pile.z);
    if (this.forcedSprite) this.forcedSprite.position.set(pile.x, 1.7, pile.z - 0.4);
  }

  // ---------- ที่นั่ง ----------
  seatAngle(id) {
    const n = this.order.length, me = Math.max(0, this.order.indexOf(this.meId));
    const r = (this.order.indexOf(id) - me + n) % n;
    return Math.PI / 2 + r * (Math.PI * 2 / n);
  }
  setSeats(order, meId, keepCounts) {
    const counts = {};
    for (const id in this.seats) { counts[id] = this.seats[id].count; this.scene.remove(this.seats[id].group); }
    this.seats = {}; this.order = order.slice(); this.meId = meId;
    order.forEach((id, i) => {
      const a = this.seatAngle(id);
      const pos = new THREE.Vector3(Math.cos(a) * this.rx, 0.16, Math.sin(a) * this.rz);
      const group = new THREE.Group(); this.scene.add(group);
      const seat = { id, a, pos, group, count: -1, fan: new THREE.Group(), glow: null, me: id === meId };
      if (!seat.me) {
        const token = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.22, 32),
          new THREE.MeshStandardMaterial({ color: SEAT_COLORS[i % 6], roughness: 0.4 }));
        token.position.copy(pos).setY(0.27); token.castShadow = true; group.add(token);
        group.add(seat.fan);
      }
      const glow = new THREE.Mesh(new THREE.TorusGeometry(seat.me ? 0.9 : 0.55, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#ffeb3b', transparent: true, opacity: 0.95 }));
      glow.rotation.x = Math.PI / 2; glow.position.copy(pos).setY(0.2);
      if (seat.me) glow.position.set(0, 0.2, this.rz + 0.2);
      glow.visible = false; group.add(glow); seat.glow = glow;
      this.seats[id] = seat;
      if (keepCounts && counts[id] != null) this.setCount(id, counts[id]);
    });
    this.setActive(this.active);
  }
  anchor(id) {
    const s = this.seats[id];
    if (!s || s.me) return new THREE.Vector3(0, 2.2, this.rz + 2.6);
    return s.pos.clone().setY(0.6);
  }
  labelAnchor(id) { const s = this.seats[id]; return s ? s.pos.clone().setY(0.95) : null; }
  project(id) {
    const v = this.labelAnchor(id); if (!v) return null;
    v.project(this.camera);
    const b = this.canvas.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * b.width, y: (1 - v.y) / 2 * b.height };
  }
  setCount(id, n) {
    const s = this.seats[id]; if (!s || s.me || s.count === n) return;
    s.count = n;
    s.fan.clear();
    // จัดการ์ดเป็นรูปพัดสม่ำเสมอ หมุนรอบจุดหมุนหน้าตัวหมาก ใบหลังซ้อนบนใบหน้าเสมอ
    const k = Math.min(n, 12);
    const inward = new THREE.Vector3(-Math.cos(s.a), 0, -Math.sin(s.a));
    const pivot = s.pos.clone().addScaledVector(inward, 0.15);
    const rotY = Math.atan2(inward.x, inward.z);
    const spread = k > 1 ? Math.min(0.22, 1.3 / (k - 1)) : 0;
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < k; i++) {
      const m = new THREE.Mesh(this.fanGeo, [this.edgeMat, this.edgeMat, this.backMat, this.backMat, this.edgeMat, this.edgeMat]);
      m.scale.set(FAN_SCALE, 1, FAN_SCALE);
      const ang = (i - (k - 1) / 2) * spread;
      const dir = inward.clone().applyAxisAngle(up, ang);
      m.position.copy(pivot).addScaledVector(dir, 0.78).setY(0.166 + i * 0.006);
      m.rotation.set(0, rotY + ang, 0);
      s.fan.add(m);
    }
  }
  setCounts(counts) { for (const id in counts) this.setCount(id, counts[id]); }
  setActive(id) {
    this.active = id;
    for (const k in this.seats) this.seats[k].glow.visible = (k === id);
  }

  // ---------- กองการ์ด ----------
  pileTarget(i) {
    return { pos: this.pilePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.015 + i * 0.014, (Math.random() - 0.5) * 0.2)),
      rot: (Math.random() - 0.5) * 0.5 };
  }
  pushPile(card, mesh) {
    this.pile.push({ id: card.id, mesh });
    if (this.pile.length > 12) {
      const old = this.pile.shift(); this.scene.remove(old.mesh);
      for (const p of this.pile) p.mesh.position.y -= 0.014;
    }
  }
  setTopInstant(card) {
    for (const p of this.pile) this.scene.remove(p.mesh);
    this.pile = [];
    if (!card) return;
    const m = this.cardMesh(card); const t = this.pileTarget(0);
    m.position.copy(t.pos); m.rotation.y = t.rot; m.scale.set(PILE_SCALE, 1, PILE_SCALE); this.scene.add(m);
    this.pushPile(card, m);
  }
  topId() { return this.pile.length ? this.pile[this.pile.length - 1].id : null; }
  syncTop(card) { if (card && this.topId() !== card.id) this.setTopInstant(card); }

  playCard(card, fromId) {
    if (this.topId() === card.id) return;
    const m = this.cardMesh(card);
    const start = this.anchor(fromId);
    const t = this.pileTarget(this.pile.length);
    m.position.copy(start); m.rotation.set(0, t.rot + Math.PI * (Math.random() < 0.5 ? 1 : -1), 0);
    this.scene.add(m);
    this.pushPile(card, m);
    const r0 = m.rotation.y;
    this.tween(480, k => {
      const e = ease(k);
      m.position.lerpVectors(start, t.pos, e);
      m.position.y += Math.sin(Math.PI * k) * 1.4;
      m.rotation.y = r0 + (t.rot - r0) * e;
      m.rotation.x = (1 - e) * -0.6;
      const sc = 1 + (PILE_SCALE - 1) * e;
      m.scale.set(sc, 1, sc);
    });
  }
  returnTop(cardId, toId) {
    const i = this.pile.findIndex(p => p.id === cardId);
    if (i < 0) return;
    const { mesh } = this.pile.splice(i, 1)[0];
    const start = mesh.position.clone(), end = this.anchor(toId);
    this.tween(600, k => {
      const e = ease(k);
      mesh.position.lerpVectors(start, end, e);
      mesh.position.y += Math.sin(Math.PI * k) * 1.2;
      mesh.rotation.z = e * Math.PI;
      const sc = PILE_SCALE - (PILE_SCALE - 1) * e;
      mesh.scale.set(sc, 1, sc);
    }, () => this.scene.remove(mesh));
  }
  animDraw(toId, n, delay = 0) {
    for (let i = 0; i < Math.min(n, 4); i++) {
      setTimeout(() => {
        const m = this.cardMesh(null);
        m.rotation.z = Math.PI;
        const start = this.deck.position.clone().setY(0.55), end = this.anchor(toId);
        this.scene.add(m);
        this.tween(450, k => {
          const e = ease(k);
          m.position.lerpVectors(start, end, e);
          m.position.y += Math.sin(Math.PI * k) * 1.0;
        }, () => this.scene.remove(m));
      }, delay + i * 130);
    }
  }

  setColor(color) {
    const c = color ? COLOR_HEX[color] : '#ffffff';
    this.ringMat.color.set(c);
    this.ringColorNull = !color;
  }
  setForced(terms) {
    const key = terms ? terms.join(':') : '';
    if (key === this.forcedKey) return;
    this.forcedKey = key;
    if (this.forcedSprite) { this.scene.remove(this.forcedSprite); this.forcedSprite = null; }
    if (!terms) return;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(20,20,40,.88)'; rr(g, 4, 4, 504, 120, 40); g.fill();
    g.strokeStyle = '#ffd54f'; g.lineWidth = 6; rr(g, 4, 4, 504, 120, 40); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, `🎯 ต้องเท่ากับ ${ratioText(terms)}`, 470, 56, 700);
    g.fillText(`🎯 ต้องเท่ากับ ${ratioText(terms)}`, 256, 66);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sp.scale.set(3.2, 0.8, 1); sp.position.set(this.pilePos.x, 1.7, this.pilePos.z - 0.4); sp.renderOrder = 10;
    this.scene.add(sp); this.forcedSprite = sp;
  }
  setDir(d) { this.dir = d || 1; }

  confetti() {
    const cols = ['#e53935', '#f9b700', '#2e9e4a', '#1e78e0', '#ffffff', '#ab47bc'];
    const geo = new THREE.PlaneGeometry(0.14, 0.22);
    for (let i = 0; i < 170; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: pickc(cols), side: THREE.DoubleSide }));
      m.position.set((Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2);
      const v = new THREE.Vector3((Math.random() - 0.5) * 9, 6 + Math.random() * 6, (Math.random() - 0.5) * 9);
      this.scene.add(m);
      this.particles.push({ m, v, life: 3.2 + Math.random(), spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, 0) });
    }
  }
  shake() { this.shakeT = 0.45; }

  tween(ms, fn, done) { this.tweens.push({ t0: performance.now(), ms, fn, done }); }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05), now = performance.now(), time = now / 1000;
    this.tweens = this.tweens.filter(t => {
      const k = Math.min(1, (now - t.t0) / t.ms);
      t.fn(k);
      if (k >= 1) { t.done && t.done(); return false; }
      return true;
    });
    this.particles = this.particles.filter(p => {
      p.life -= dt;
      p.v.y -= 9.8 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt;
      if (p.m.position.y < 0.2) { p.m.position.y = 0.2; p.v.set(0, 0, 0); }
      if (p.life <= 0) { this.scene.remove(p.m); p.m.material.dispose(); return false; }
      return true;
    });
    this.arrows.rotation.y -= this.dir * dt * 0.6;
    if (this.ringColorNull) this.ringMat.color.setHSL((time * 0.25) % 1, 0.8, 0.6);
    this.ringMat.opacity = 0.6 + Math.sin(time * 4) * 0.25;
    const s = this.active && this.seats[this.active];
    if (s && s.glow) { s.glow.position.y = 0.22 + Math.sin(time * 5) * 0.05; s.glow.scale.setScalar(1 + Math.sin(time * 5) * 0.06); }
    if (this.forcedSprite) this.forcedSprite.position.y = 1.7 + Math.sin(time * 2.5) * 0.08;
    this.camera.position.copy(this.camBase);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeT * 0.5;
      this.camera.position.x += (Math.random() - 0.5) * a; this.camera.position.y += (Math.random() - 0.5) * a;
    }
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
    if (this.onFrame) this.onFrame();
  }
}
function pickc(a) { return a[Math.floor(Math.random() * a.length)]; }
