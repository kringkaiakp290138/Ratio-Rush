// =====================================================================
//  RATIO RUSH — หน้าเกมของนักเรียน (ห้องออนไลน์ 2–6 คน และโหมดฝึกกับบอต)
// =====================================================================
import { firebaseConfig } from './config.js?v=5';
import { Engine, COLOR_TH, COLOR_HEX, LEVEL_TH, SKILL_TH, ratioText, cardLabel } from './engine.js?v=5';
import { TableScene, cardImage } from './scene.js?v=5';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const BOT_NAMES = ['บอตส้ม', 'บอตมะม่วง', 'บอตกล้วย', 'บอตแตงโม', 'บอตองุ่น'];
const MAX_PLAYERS = 6;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let fb = null;      // ฟังก์ชันของ Firebase (ถ้าเชื่อมต่อได้)
let scene = null;   // ฉาก 3 มิติ
const S = {
  uid: null, name: '', mode: null, code: null, myId: null, isHost: false,
  meta: null, players: {}, pub: null, hand: [], engine: null, ticker: null,
  unsubs: [], gameUnsubs: [], actionUnsub: null, offset: 0, lastSeq: 0,
  selected: null, newCard: null, pendingPlay: null, msgSeq: null, handLoaded: false,
  offline: {}, rp: [2, 3, 4], soloCfg: null, dl: { at: 0, total: 1 }, lastBeep: 0
};
const R = p => fb.ref(fb.db, p);

// ---------------- เสียง ----------------
const Sound = {
  ctx: null, muted: localStorage.getItem('rr_mute') === '1',
  init() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f, d, type = 'sine', v = 0.14, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02);
  },
  play() { this.tone(520, 0.08, 'triangle'); this.tone(780, 0.1, 'triangle', 0.12, 0.05); },
  draw() { this.tone(330, 0.07, 'square', 0.05); this.tone(392, 0.07, 'square', 0.05, 0.08); },
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.14, i * 0.08)); },
  bad() { this.tone(220, 0.3, 'sawtooth', 0.08); this.tone(160, 0.35, 'sawtooth', 0.07, 0.12); },
  turn() { this.tone(880, 0.12, 'sine', 0.12); this.tone(1175, 0.16, 'sine', 0.1, 0.1); },
  call() { [784, 988, 1319].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, i * 0.06)); },
  special() { this.tone(600, 0.15, 'sawtooth', 0.06); this.tone(900, 0.15, 'sawtooth', 0.05, 0.08); },
  tick() { this.tone(1000, 0.05, 'square', 0.05); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.14, i * 0.12)); }
};

// ---------------- เครื่องมือหน้าจอ ----------------
function show(id) {
  document.querySelectorAll('.screen').forEach(e => e.classList.toggle('show', e.id === id));
  document.body.classList.toggle('ingame', id === 'sGame');
  if (scene) scene.running = id === 'sGame';
}
function modal(id, on = true) { $(id).classList.toggle('show', !!on); }
function toast(msg, info) {
  if (!msg) return;
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (info ? ' info' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, 2800);
}
function big(text) { const b = $('#bigText'); b.textContent = text; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
function notice(title, text) { $('#ntTitle').textContent = title; $('#ntText').textContent = text; modal('#mNotice'); }
function vis(sel, on) { $(sel).classList.toggle('show', !!on); }
function setSeg(sel, v) {
  document.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  const el = document.querySelector(sel); if (el) segIndicator(el);
}
// แถบสีเหลืองเลื่อนไปอยู่ใต้ตัวเลือกที่กด
function segIndicator(el) {
  const bs = [...el.querySelectorAll('button')], i = bs.findIndex(b => b.classList.contains('on'));
  el.style.setProperty('--n', bs.length);
  el.style.setProperty('--i', Math.max(0, i));
  el.style.setProperty('--has', i >= 0 ? 1 : 0);
}
function segVal(sel) { const b = document.querySelector(sel + ' .on'); return b ? b.dataset.v : null; }
function needName() {
  const n = $('#inName').value.trim().replace(/\s+/g, ' ');
  if (!n) { toast('กรุณาพิมพ์ชื่อก่อนนะ'); $('#inName').focus(); return false; }
  S.name = n.slice(0, 20); localStorage.setItem('rr_name', S.name); return true;
}
function actorOf(P) {
  if (!P) return null;
  if (P.phase === 'question') return P.question && P.question.target;
  if (P.phase === 'challenge') return P.challenge && P.challenge.target;
  if (P.phase === 'turn' || P.phase === 'afterDraw') return P.order[P.turn];
  return null;
}
function isMyTurn() { const P = S.pub; return !!P && P.order[P.turn] === S.myId; }
function canPlayNow() { const P = S.pub; return isMyTurn() && (P.phase === 'turn' || P.phase === 'afterDraw'); }
async function wakeLock() { try { if (navigator.wakeLock) S.wl = await navigator.wakeLock.request('screen'); } catch (e) { } }

// ---------------- เริ่มต้น ----------------
async function boot() {
  try { await Promise.all([document.fonts.load('800 64px Kanit'), document.fonts.load('600 22px Kanit')]); } catch (e) { }
  try {
    scene = new TableScene($('#table3d'));
    scene.onFrame = updateLabelPositions;
    scene.onDeckTap = () => { if (isMyTurn() && S.pub.phase === 'turn') submit({ type: 'draw' }); };
  } catch (e) {
    console.error(e);
    notice('อุปกรณ์นี้แสดงภาพ 3 มิติไม่ได้', 'ลองเปิดด้วย Google Chrome หรือเบราว์เซอร์รุ่นใหม่');
  }
  $('#inName').value = localStorage.getItem('rr_name') || '';
  $('#btnMute').textContent = Sound.muted ? '🔇' : '🔊';
  show('sHome');
  initFirebase();
  setInterval(updateTimer, 200);
}

async function initFirebase() {
  const st = $('#netStatus');
  const c = firebaseConfig || {};
  if (!c.apiKey || /วาง|YOUR/i.test(c.apiKey)) { st.textContent = 'ยังไม่ได้ตั้งค่า Firebase ในไฟล์ config.js — ตอนนี้เล่นได้เฉพาะโหมดฝึกกับบอต'; return; }
  st.textContent = 'กำลังเชื่อมต่อ...';
  try {
    const [A, Au, D] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-database.js')]);
    const app = A.initializeApp(c);
    const auth = Au.getAuth(app);
    const db = D.getDatabase(app);
    await Au.signInAnonymously(auth);
    fb = { ...D, db, auth };
    S.uid = auth.currentUser.uid;
    D.onValue(D.ref(db, '.info/serverTimeOffset'), s => { S.offset = s.val() || 0; });
    st.textContent = '🟢 พร้อมเล่นออนไลน์';
  } catch (e) {
    console.error(e); fb = null;
    st.textContent = '⚠️ เชื่อมต่อออนไลน์ไม่ได้ — เล่นโหมดฝึกกับบอตได้';
  }
}

// ---------------- หน้าแรก ----------------
$('#btnCreate').onclick = async () => {
  Sound.init();
  if (!needName()) return;
  if (!fb) return toast('ยังเชื่อมต่อออนไลน์ไม่ได้');
  try {
    let code = null;
    for (let i = 0; i < 20 && !code; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      if (!(await fb.get(R(`rooms/${c}/meta`))).exists()) code = c;
    }
    if (!code) return toast('สร้างห้องไม่สำเร็จ ลองใหม่อีกครั้ง');
    await fb.set(R(`rooms/${code}/meta`), {
      host: S.uid, status: 'lobby', createdAt: fb.serverTimestamp(),
      settings: { level: 'easy', turnTime: 30, bots: [] }
    });
    await joinAs(code, false);
  } catch (e) { console.error(e); toast('สร้างห้องไม่สำเร็จ'); }
};
$('#btnJoin').onclick = async () => {
  Sound.init();
  if (!needName()) return;
  if (!fb) return toast('ยังเชื่อมต่อออนไลน์ไม่ได้');
  const code = $('#inCode').value.trim();
  if (!/^\d{4}$/.test(code)) return toast('รหัสห้องต้องเป็นตัวเลข 4 หลัก');
  try {
    const m = (await fb.get(R(`rooms/${code}/meta`))).val();
    if (!m) return toast('ไม่พบห้องรหัสนี้');
    const ps = (await fb.get(R(`rooms/${code}/players`))).val() || {};
    if (ps[S.uid]) {
      await joinAs(code, true);
      if (m.host === S.uid && m.status === 'playing') {
        await fb.update(R(`rooms/${code}/meta`), { status: 'lobby' });
        notice('เกมก่อนหน้าหยุดไปแล้ว', 'หน้าเว็บของผู้สร้างห้องถูกปิดระหว่างเล่น กด "เริ่มเกม" เพื่อเล่นรอบใหม่ได้เลย');
      }
      return;
    }
    if (m.status !== 'lobby') return toast('ห้องนี้กำลังเล่นอยู่ รอให้จบรอบก่อนนะ');
    const n = Object.values(ps).filter(p => p.online !== false).length + ((m.settings && m.settings.bots) || []).length;
    if (n >= MAX_PLAYERS) return toast('ห้องเต็มแล้ว (สูงสุด 6 คน)');
    await joinAs(code, false);
  } catch (e) { console.error(e); toast('เข้าห้องไม่สำเร็จ'); }
};
$('#inCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnJoin').click(); });
$('#btnSolo').onclick = () => { Sound.init(); if (needName()) show('sSolo'); };
$('#btnRules').onclick = () => modal('#mRules');
$('#btnHelp').onclick = () => modal('#mRules');
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show('sHome'));
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('show'));
$('#btnNtOk').onclick = () => modal('#mNotice', false);
$('#mExplain').onclick = () => modal('#mExplain', false);
$('#btnMute').onclick = () => {
  Sound.muted = !Sound.muted; localStorage.setItem('rr_mute', Sound.muted ? '1' : '0');
  $('#btnMute').textContent = Sound.muted ? '🔇' : '🔊';
};
document.querySelectorAll('.seg').forEach(el => el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || el.id === 'addBot') return;
  el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  segIndicator(el);
  el.dispatchEvent(new CustomEvent('pick', { detail: b.dataset.v }));
}));
document.querySelectorAll('.seg').forEach(segIndicator);

// คลื่นวงกลมเมื่อกดปุ่ม (เฉพาะหน้านอกเกมและหน้าต่าง)
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.ui .btn, .ui .tile');
  if (!b || b.disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s); setTimeout(() => s.remove(), 650);
});

// ---------------- ฮีโร่หน้าแรก: อัตราส่วนที่เท่ากัน ----------------
const HERO_BASES = [[2, 3], [1, 2], [3, 4], [2, 5]];
const hero = { b: 0, k: 2, timer: null };
function cells(a, b) { return '<i class="a"></i>'.repeat(a) + '<i class="b"></i>'.repeat(b); }
function renderHero(first) {
  const [a, b] = HERO_BASES[hero.b], k = hero.k;
  if (first || k === 2) $('#barA').innerHTML = cells(a, b);
  $('#barB').innerHTML = cells(a * k, b * k);
  $('#barB').querySelectorAll('i').forEach((c, i) => { c.style.animationDelay = (i * 18) + 'ms'; });
  $('#eqA').textContent = `${a} : ${b}`;
  $('#eqB').textContent = `${a * k} : ${b * k}`;
  for (const el of [$('#eqA'), $('#eqB')]) { el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); }
}
function nextHero() {
  hero.k++;
  if (hero.k > 4) { hero.k = 2; hero.b = (hero.b + 1) % HERO_BASES.length; }
  renderHero();
}
function heroAuto() {
  clearInterval(hero.timer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  hero.timer = setInterval(() => { if ($('#sHome').classList.contains('show')) nextHero(); }, 3800);
}
$('#hero').onclick = () => { nextHero(); heroAuto(); };
$('#hero').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextHero(); heroAuto(); } };
renderHero(true); heroAuto();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#sGame').classList.contains('show')) wakeLock();
});

// ---------------- ห้องออนไลน์ ----------------
async function joinAs(code, rejoin) {
  const pref = R(`rooms/${code}/players/${S.uid}`);
  if (rejoin) await fb.update(pref, { online: true, name: S.name });
  else await fb.set(pref, { name: S.name, joinedAt: fb.serverTimestamp(), online: true });
  fb.onDisconnect(R(`rooms/${code}/players/${S.uid}/online`)).set(false);
  enterRoom(code);
}
function enterRoom(code) {
  S.mode = 'online'; S.code = code; S.myId = S.uid; S.pub = null; S.meta = null; S.players = {};
  S.unsubs.push(fb.onValue(R(`rooms/${code}/meta`), s => onMeta(s.val())));
  S.unsubs.push(fb.onValue(R(`rooms/${code}/players`), s => { S.players = s.val() || {}; renderLobby(); checkHost(); }));
  show('sLobby');
}
function onMeta(m) {
  if (!S.code) return;
  if (!m) {
    const wasHost = S.isHost;
    leaveRoom();
    if (!wasHost) notice('ห้องถูกปิดแล้ว', 'ผู้สร้างห้องปิดห้องหรือออกจากเกม');
    return;
  }
  S.meta = m; S.isHost = m.host === S.uid;
  if (m.status === 'playing') {
    if (!S.gameUnsubs.length) subscribeGame();
  } else {
    if (S.gameUnsubs.length) unsubscribeGame();
    modal('#mFinal', false);
    show('sLobby');
    renderLobby();
  }
  checkHost();
}
function checkHost() {
  const playing = S.mode === 'online' && !S.isHost && S.meta && S.meta.status === 'playing';
  const h = playing && S.players[S.meta.host];
  const off = playing && (!h || h.online === false);
  if (off && !S.hostT) {
    S.hostT = setTimeout(() => notice('⚠️ ผู้สร้างห้องหลุดการเชื่อมต่อ', 'เกมจะเดินต่อเมื่อผู้สร้างห้องกลับมา ถ้ารอนานเกินไป ให้กด ✕ ออกจากเกม แล้วสร้างห้องใหม่'), 6000);
  } else if (!off && S.hostT) { clearTimeout(S.hostT); S.hostT = null; }
}
async function leaveRoom() {
  const code = S.code, host = S.isHost;
  stopEngine(); unsubscribeGame();
  S.unsubs.forEach(u => u()); S.unsubs = [];
  clearTimeout(S.hostT); S.hostT = null;
  S.code = null; S.meta = null; S.players = {}; S.isHost = false; S.mode = null;
  ['#mFinal', '#mConfirm', '#mQuestion', '#mChallenge', '#mColor', '#mRatio', '#mExplain'].forEach(m => modal(m, false));
  show('sHome');
  if (code && fb) {
    try {
      fb.onDisconnect(R(`rooms/${code}/players/${S.uid}/online`)).cancel();
      if (host) await fb.remove(R(`rooms/${code}`));
      else await fb.remove(R(`rooms/${code}/players/${S.uid}`));
    } catch (e) { console.error(e); }
  }
}
$('#btnLeaveLobby').onclick = () => leaveRoom();

function lobbyBots() { return (S.meta && S.meta.settings && S.meta.settings.bots) || []; }
function lobbyHumans() {
  return Object.entries(S.players).filter(([, p]) => p.online !== false)
    .sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
}
function renderLobby() {
  if (!S.meta || !S.code) return;
  const m = S.meta, st = m.settings || {}, bots = lobbyBots();
  if ($('#lobbyCode').dataset.code !== S.code) {
    $('#lobbyCode').dataset.code = S.code;
    $('#lobbyCode').innerHTML = [...S.code].map(d => `<b>${d}</b>`).join('');
    S.seenPl = new Set();
  }
  const ps = Object.entries(S.players).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  const seen = S.seenPl || (S.seenPl = new Set());
  const enter = key => { const n = !seen.has(key); seen.add(key); return n ? ' enter' : ''; };
  $('#lobbyPlayers').innerHTML =
    ps.map(([id, p]) => `<div class="pl${p.online === false ? ' off' : ''}${enter(id)}"><span class="av">${id === m.host ? '👑' : '🙂'}</span>
      <span class="nm">${esc(p.name)}${id === S.uid ? ' (ฉัน)' : ''}</span>${p.online === false ? '<span class="tag">หลุด</span>' : id === m.host ? '<span class="tag">ผู้สร้างห้อง</span>' : ''}</div>`).join('') +
    bots.map((b, i) => `<div class="pl${enter('bot:' + b.name)}"><span class="av">🤖</span><span class="nm">${esc(b.name)}</span><span class="tag">${SKILL_TH[b.skill]}</span>
      ${S.isHost ? `<button class="x" data-rmbot="${i}" aria-label="ลบบอต">✕</button>` : ''}</div>`).join('');
  $('#hostBox').style.display = S.isHost ? '' : 'none';
  $('#guestWait').style.display = S.isHost ? 'none' : '';
  setSeg('#roomLevel', st.level || 'easy');
  setSeg('#roomTime', String(st.turnTime ?? 30));
  const total = lobbyHumans().length + bots.length;
  $('#slotBar').innerHTML = Array.from({ length: MAX_PLAYERS }, (_, i) => `<i class="${i < total ? 'on' : ''}"></i>`).join('');
  $('#slotText').textContent = `${total}/${MAX_PLAYERS} คน`;
  $('#roomInfo').textContent = `ผู้เล่น ${total}/6 • ระดับ${LEVEL_TH[st.level || 'easy']} • ${st.turnTime ? st.turnTime + ' วินาทีต่อตา' : 'ไม่จับเวลา'}`;
  $('#btnStart').disabled = total < 2;
}
$('#lobbyPlayers').onclick = e => {
  const b = e.target.closest('[data-rmbot]'); if (!b || !S.isHost) return;
  const bots = lobbyBots().slice(); const [gone] = bots.splice(Number(b.dataset.rmbot), 1);
  if (gone && S.seenPl) S.seenPl.delete('bot:' + gone.name);
  fb.update(R(`rooms/${S.code}/meta/settings`), { bots });
};
$('#roomLevel').addEventListener('pick', e => { if (S.isHost) fb.update(R(`rooms/${S.code}/meta/settings`), { level: e.detail }); });
$('#roomTime').addEventListener('pick', e => { if (S.isHost) fb.update(R(`rooms/${S.code}/meta/settings`), { turnTime: Number(e.detail) }); });
$('#addBot').onclick = e => {
  const b = e.target.closest('button'); if (!b || !S.isHost) return;
  const bots = lobbyBots().slice();
  if (lobbyHumans().length + bots.length >= MAX_PLAYERS) return toast('ครบ 6 คนแล้ว');
  const used = new Set(bots.map(x => x.name));
  bots.push({ name: BOT_NAMES.find(n => !used.has(n)) || 'บอต', skill: b.dataset.v });
  fb.update(R(`rooms/${S.code}/meta/settings`), { bots });
};
$('#btnStart').onclick = () => hostStart();

async function hostStart() {
  if (!S.isHost || !S.meta) return;
  const st = S.meta.settings || {}, bots = lobbyBots();
  const players = [
    ...lobbyHumans().map(([id, p]) => ({ id, name: p.name })),
    ...bots.map((b, i) => ({ id: 'bot' + (i + 1), name: b.name, bot: b.skill }))
  ].slice(0, MAX_PLAYERS);
  if (players.length < 2) return toast('ต้องมีผู้เล่นอย่างน้อย 2 คน (เพิ่มบอตได้)');
  $('#btnStart').disabled = true;
  const code = S.code;
  try {
    stopEngine();
    await fb.remove(R(`rooms/${code}/actions`));
    await fb.remove(R(`rooms/${code}/state`));
    S.engine = new Engine({
      players, level: st.level || 'easy', turnTime: st.turnTime ?? 30,
      now: () => Date.now() + S.offset,
      onUpdate: (pub, hands) => hostPublish(code, pub, hands),
      onEnd: final => saveResults(final, 'online', code, st.level || 'easy')
    });
    S.actionUnsub = fb.onChildAdded(R(`rooms/${code}/actions`), snap => {
      const a = snap.val();
      fb.remove(snap.ref).catch(() => { });
      if (!a || !S.engine) return;
      const r = S.engine.handle(a.uid, a);
      if (!r.ok && r.msg) fb.set(R(`rooms/${code}/hands/${a.uid}/msg`), { seq: Date.now(), text: r.msg });
    });
    S.engine.start();
    await fb.update(R(`rooms/${code}/meta`), { status: 'playing' });
    S.ticker = setInterval(hostTick, 400);
  } catch (e) { console.error(e); toast('เริ่มเกมไม่สำเร็จ'); }
  $('#btnStart').disabled = false;
}
function hostPublish(code, pub, hands) {
  if (S.code !== code || !fb) return;
  const upd = { state: pub };
  for (const id in hands) upd[`hands/${id}/cards`] = hands[id];
  fb.update(R(`rooms/${code}`), upd).catch(e => console.error('publish', e));
}
function hostTick() {
  const e = S.engine; if (!e || !e.pub) return;
  e.tick();
  if (S.mode !== 'online') return;
  const a = e.actor();
  if (a && !e.pub.bots[a]) {
    const p = S.players[a];
    if (!p || p.online === false) {
      S.offline[a] = S.offline[a] || Date.now();
      if (Date.now() - S.offline[a] > 8000) { S.offline[a] = Date.now(); e.timeout(); }
    } else delete S.offline[a];
  }
}
function stopEngine() {
  if (S.engine) S.engine.destroy();
  S.engine = null;
  clearInterval(S.ticker); S.ticker = null;
  if (S.actionUnsub) { S.actionUnsub(); S.actionUnsub = null; }
}
function subscribeGame() {
  S.lastSeq = 0; S.pub = null; S.hand = []; S.selected = null; S.handLoaded = false;
  S.gameUnsubs.push(fb.onValue(R(`rooms/${S.code}/state`), s => { const v = s.val(); if (v) applyPub(v); }));
  S.gameUnsubs.push(fb.onValue(R(`rooms/${S.code}/hands/${S.uid}`), s => {
    const v = s.val() || {};
    S.hand = v.cards || [];
    if (v.msg && v.msg.seq !== S.msgSeq) { if (S.handLoaded) toast(v.msg.text); S.msgSeq = v.msg.seq; }
    S.handLoaded = true;
    renderHand(); renderControls();
  }));
  enterGameScreen();
}
function unsubscribeGame() {
  S.gameUnsubs.forEach(u => u()); S.gameUnsubs = [];
  S.pub = null;
}

// ---------------- โหมดฝึกกับบอต ----------------
$('#btnSoloStart').onclick = () => {
  S.soloCfg = { level: segVal('#soloLevel'), bots: Number(segVal('#soloBots')), skill: segVal('#soloSkill'), time: Number(segVal('#soloTime')) };
  startSolo();
};
function startSolo() {
  const cfg = S.soloCfg;
  stopEngine();
  S.mode = 'solo'; S.code = null; S.myId = 'me'; S.isHost = true;
  S.lastSeq = 0; S.pub = null; S.hand = []; S.selected = null;
  const players = [{ id: 'me', name: S.name }];
  for (let i = 0; i < cfg.bots; i++) players.push({ id: 'bot' + (i + 1), name: BOT_NAMES[i], bot: cfg.skill });
  S.engine = new Engine({
    players, level: cfg.level, turnTime: cfg.time,
    onUpdate: (pub, hands) => { S.hand = hands.me || []; applyPub(pub); },
    onEnd: final => saveResults(final, 'solo', null, cfg.level)
  });
  enterGameScreen();
  S.engine.start();
  S.ticker = setInterval(hostTick, 400);
}

function enterGameScreen() {
  ['#mFinal', '#mExplain'].forEach(m => modal(m, false));
  show('sGame');
  if (scene) scene.resize();
  wakeLock();
}

// ---------------- ส่งคำสั่ง ----------------
function submit(a) {
  Sound.init();
  if (S.engine && (S.mode === 'solo' || S.isHost)) {
    const r = S.engine.handle(S.myId, a);
    if (!r.ok && r.msg) toast(r.msg);
    return;
  }
  if (!fb || !S.code) return;
  fb.push(R(`rooms/${S.code}/actions`), JSON.parse(JSON.stringify({ ...a, uid: S.uid })))
    .catch(() => toast('ส่งคำสั่งไม่สำเร็จ ตรวจสอบอินเทอร์เน็ต'));
}

// ---------------- แสดงสถานะเกม ----------------
function applyPub(pub) {
  const prev = S.pub;
  S.pub = pub;
  if (scene && (!prev || prev.order.join() !== pub.order.join() || scene.meId !== S.myId)) {
    scene.setSeats(pub.order, S.myId);
    scene.setTopInstant(pub.top);
    buildLabels(pub);
  }
  const ev = pub.ev || {};
  if (ev.seq && ev.seq !== S.lastSeq) {
    const first = !prev;
    S.lastSeq = ev.seq;
    if (!first || ev.type === 'start') onEvent(ev, pub);
  }
  if (scene) {
    scene.syncTop(pub.top);
    scene.setColor(pub.color || null);
    scene.setForced(pub.forced || null);
    scene.setDir(pub.dir);
    scene.setActive(actorOf(pub));
    scene.setCounts(pub.counts || {});
  }
  const a = actorOf(pub);
  if (a === S.myId && (!prev || actorOf(prev) !== S.myId || prev.phase !== pub.phase)) { Sound.turn(); if (navigator.vibrate) navigator.vibrate(60); }
  if (pub.deadline !== (prev && prev.deadline)) S.dl = { at: pub.deadline, total: Math.max(1000, pub.deadline - (Date.now() + S.offset)) };
  if (!S.hand.some(c => c.id === S.selected)) S.selected = null;
  // กรอบเขียวแสดงเฉพาะตอนกำลังตัดสินใจหลังจั่วการ์ด
  if (!(pub.phase === 'afterDraw' && a === S.myId)) S.newCard = null;
  renderHUD(); renderHand(); renderControls(); renderModals();
  if (pub.phase === 'ended') {
    const seq = ev.seq;
    setTimeout(() => { if (S.pub && S.pub.phase === 'ended' && S.pub.ev && S.pub.ev.seq === seq) showFinal(S.pub); }, 2200);
  }
}

function onEvent(ev, pub) {
  const who = id => (id === S.myId ? S.myId : id);
  const t = ev.type === 'win' ? ev.from : ev.type;
  if (ev.card && t === 'play' && scene) {
    scene.playCard(ev.card, who(ev.by)); Sound.play();
    const fx = { skip: '⊘ ข้าม!', reverse: '⇄ กลับทิศ!', draw2: '+2 !', wild4: '+4 !', wild: '★ เปลี่ยนสี!', setratio: '🎯 ตั้งโจทย์!', missing: '❓ หาค่าที่หายไป!' }[ev.card.kind];
    if (fx) { big(fx); Sound.special(); }
  }
  if (t === 'resolve') {
    showExplain(ev);
    if (ev.valid) Sound.good();
    else { if (scene) { scene.returnTop(ev.card.id, who(ev.by)); scene.shake(); } Sound.bad(); }
  }
  if (ev.type === 'challenge') { big('⚖️ ท้าพิสูจน์!'); Sound.special(); }
  if (ev.type === 'answer') { if (ev.right) Sound.good(); else Sound.bad(); toast(ev.text, true); }
  if (ev.type === 'caught') { big('⚡ จับได้!'); Sound.bad(); if (ev.target === S.myId && navigator.vibrate) navigator.vibrate(200); }
  if (ev.type === 'call') { big('"เท่ากัน!"'); Sound.call(); }
  if (ev.type === 'draw' && ev.by === S.myId) S.newCard = pub.drawn;
  if (ev.type === 'start') { big('เริ่มเกม!'); Sound.good(); S.newCard = null; }
  if (ev.draws && scene) {
    ev.draws.forEach((d, i) => scene.animDraw(who(d.id), d.n, i * 250 + (t === 'resolve' ? 700 : 0)));
    Sound.draw();
  }
  if (ev.type === 'win') {
    setTimeout(() => {
      if (scene) scene.confetti();
      Sound.win();
      big(ev.winner === S.myId ? '🏆 คุณชนะ!' : '🏆 ' + pub.names[ev.winner] + ' ชนะ!');
    }, 700);
  }
}

function showExplain(ev) {
  $('#exTitle').textContent = `${ev.valid ? '✔ เท่ากัน' : '✘ ไม่เท่ากัน'}  ${ratioText(ev.card.terms)} ${ev.valid ? '=' : '≠'} ${ratioText(ev.against)}`;
  $('#exTitle').style.color = ev.valid ? '#3FCB7A' : '#FF6B6B';
  $('#mExplain .box').classList.toggle('bad', !ev.valid);
  $('#mExplain .box').style.animation = 'none'; void $('#mExplain .box').offsetWidth; $('#mExplain .box').style.animation = '';
  $('#exText').textContent = ev.explain || '';
  modal('#mExplain', true);
  clearTimeout(S.exT); S.exT = setTimeout(() => modal('#mExplain', false), 2800);
}

function renderHUD() {
  const P = S.pub; if (!P) return;
  $('#gRoom').textContent = S.mode === 'solo' ? '🤖 โหมดฝึก' : 'ห้อง ' + S.code;
  $('#gLevel').textContent = 'ระดับ' + LEVEL_TH[P.level];
  const a = actorOf(P), me = a === S.myId, nm = id => P.names[id] || '';
  let b = '';
  switch (P.phase) {
    case 'turn': b = me ? '⭐ ตาของคุณ' : 'ตาของ ' + nm(a); break;
    case 'afterDraw': b = me ? '⭐ วางใบที่จั่วมา หรือกดผ่าน' : nm(a) + ' จั่วการ์ด...'; break;
    case 'question': b = me ? '❓ ตอบโจทย์ก่อนเล่นต่อ' : nm(a) + ' กำลังหาค่าที่หายไป'; break;
    case 'challenge': b = me ? '⚖️ ตัดสินใจท้าพิสูจน์' : `รอ ${nm(a)} ตัดสินใจท้าพิสูจน์...`; break;
    case 'checking': b = '🔍 กำลังตรวจอัตราส่วน...'; break;
    case 'ended': b = '🏁 จบเกม'; break;
  }
  $('#banner').textContent = b;
  $('#banner').classList.toggle('me', me);
  const chip = $('#stateChip');
  if (P.forced) chip.innerHTML = `🎯 ต้องวางอัตราส่วนที่เท่ากับ <b>${ratioText(P.forced)}</b>`;
  else if (P.color) chip.innerHTML = `<span class="sw" style="background:${COLOR_HEX[P.color]}"></span>สี${COLOR_TH[P.color]}` +
    (P.top && P.top.kind === 'ratio' ? ` หรือเท่ากับ <b>${ratioText(P.top.terms)}</b>` : '') + (P.dir < 0 ? ' • ⟲' : '');
  else chip.textContent = '';
  $('#log').innerHTML = (P.log || []).slice(-1).map(t => `<div>${esc(t)}</div>`).join('');
  updateLabelContent();
}

// ป้ายชื่อเหนือที่นั่งแต่ละคน
function buildLabels(pub) {
  const box = $('#labels'); box.innerHTML = '';
  for (const id of pub.order) {
    if (id === S.myId) continue;
    const d = document.createElement('div'); d.className = 'seatLabel'; d.dataset.id = id;
    box.appendChild(d);
  }
}
function updateLabelContent() {
  const P = S.pub; if (!P) return;
  const a = actorOf(P);
  document.querySelectorAll('.seatLabel').forEach(d => {
    const id = d.dataset.id;
    const off = S.mode === 'online' && !P.bots[id] && S.players[id] && S.players[id].online === false;
    d.innerHTML = `${P.bots[id] ? '🤖 ' : ''}${esc(P.names[id])}${off ? ' 📴' : ''}<br><span class="n">🂠 ${(P.counts || {})[id] ?? 0} ใบ</span>` +
      (P.uncalled === id ? ' <span class="bell">🔔</span>' : '');
    d.classList.toggle('act', a === id);
  });
}
function updateLabelPositions() {
  if (!scene) return;
  document.querySelectorAll('.seatLabel').forEach(d => {
    const p = scene.project(d.dataset.id);
    if (p) d.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  });
}

function renderControls() {
  const P = S.pub; if (!P) return;
  const myTurn = isMyTurn(), ph = P.phase, n = S.hand.length, called = (P.called || {})[S.myId];
  vis('#btnDraw', myTurn && ph === 'turn');
  vis('#btnPass', myTurn && ph === 'afterDraw');
  vis('#btnCall', (n === 2 && myTurn && (ph === 'turn' || ph === 'afterDraw') && !called) || P.uncalled === S.myId);
  const catchOn = !!P.uncalled && P.uncalled !== S.myId && ph !== 'ended';
  vis('#btnCatch', catchOn);
  if (catchOn) $('#btnCatch').textContent = `⚡ จับได้! (${P.names[P.uncalled]} ลืมกด)`;
  vis('#btnPlay', !!S.selected && canPlayNow());
  let h = '';
  if (P.uncalled === S.myId) h = 'รีบกด "เท่ากัน!" ก่อนโดนจับได้!';
  else if (myTurn && n === 2 && !called && (ph === 'turn' || ph === 'afterDraw')) h = 'เหลือ 2 ใบ อย่าลืมกด "เท่ากัน!" ก่อนวาง';
  else if (myTurn && ph === 'turn') h = P.forced ? `วางการ์ดที่เท่ากับ ${ratioText(P.forced)} หรือกดจั่วการ์ด` : 'แตะการ์ดเพื่อเลือก แตะซ้ำเพื่อวาง หรือกดจั่วการ์ด';
  else if (myTurn && ph === 'afterDraw') h = 'วางใบที่มีกรอบเขียวได้ ถ้าวางไม่ได้ให้กด "ผ่าน"';
  $('#hint').textContent = h;
}

function renderHand() {
  const el = $('#hand'), P = S.pub;
  if (!P) { el.innerHTML = ''; return; }
  const can = canPlayNow(), x = el.scrollLeft;
  const items = S.hand.map(c => ({ c, cls: `hc${c.id === S.selected ? ' sel' : ''}${(!can || (P.phase === 'afterDraw' && c.id !== P.drawn) || c.kind === 'challenge') ? ' dim' : ''}${c.id === S.newCard ? ' new' : ''}` }));
  const ids = items.map(i => i.c.id).join();
  if (el.dataset.ids === ids) {
    // การ์ดชุดเดิม เปลี่ยนแค่สถานะ ไม่ต้องสร้างใหม่
    items.forEach((it, k) => { const b = el.children[k]; if (b && b.className !== it.cls) b.className = it.cls; });
    return;
  }
  el.dataset.ids = ids;
  el.classList.toggle('many', S.hand.length > 8);
  el.innerHTML = items.map(({ c, cls }) => `<button class="${cls}" data-id="${c.id}">
      <img src="${cardImage(c)}" alt="${esc(cardLabel(c))}"></button>`).join('');
  // ใบที่เพิ่งจั่วอยู่ท้ายสุด เลื่อนแถบการ์ดไปทางขวาให้เห็นใบนั้นเสมอ
  el.scrollLeft = S.newCard ? el.scrollWidth : x;
}
$('#hand').addEventListener('click', e => {
  const b = e.target.closest('.hc'); if (!b) return;
  const c = S.hand.find(x => x.id === b.dataset.id); if (!c) return;
  Sound.init();
  if (c.kind === 'challenge') return toast('การ์ดท้าพิสูจน์ใช้ได้ตอนที่คนก่อนหน้าวางโดยอ้างว่าอัตราส่วนเท่ากัน', true);
  if (!canPlayNow()) return toast('ยังไม่ถึงตาของคุณ', true);
  if (S.selected === c.id) playCard(c);
  else { S.selected = c.id; renderHand(); renderControls(); }
});
$('#btnPlay').onclick = () => { const c = S.hand.find(x => x.id === S.selected); if (c) playCard(c); };
$('#btnDraw').onclick = () => submit({ type: 'draw' });
$('#btnPass').onclick = () => submit({ type: 'pass' });
$('#btnCall').onclick = () => submit({ type: 'call' });
$('#btnCatch').onclick = () => submit({ type: 'catch' });

function playCard(c) {
  S.pendingPlay = c;
  if (c.kind === 'wild' || c.kind === 'wild4') return modal('#mColor');
  if (c.kind === 'setratio') { openRatio(); return; }
  S.selected = null;
  submit({ type: 'play', cardId: c.id });
}
$('#mColor .colors').onclick = e => {
  const b = e.target.closest('button'); if (!b || !S.pendingPlay) return;
  modal('#mColor', false); S.selected = null;
  submit({ type: 'play', cardId: S.pendingPlay.id, color: b.dataset.c });
};
function openRatio() {
  $('#ratio3Wrap').style.display = S.pub.level === 'hard' ? '' : 'none';
  if (S.pub.level !== 'hard') $('#ratio3').checked = false;
  renderRatio(); modal('#mRatio');
}
function renderRatio() {
  const k = $('#ratio3').checked ? 3 : 2;
  $('#ratioPick').innerHTML = S.rp.slice(0, k).map((v, i) =>
    (i ? '<span class="colon">:</span>' : '') +
    `<div class="num"><button data-i="${i}" data-d="1" aria-label="เพิ่ม">▲</button><b class="${i === S.rpBump ? 'bump' : ''}">${v}</b><button data-i="${i}" data-d="-1" aria-label="ลด">▼</button></div>`).join('');
  S.rpBump = -1;
}
$('#ratioPick').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = Number(b.dataset.i);
  S.rp[i] = Math.min(12, Math.max(1, S.rp[i] + Number(b.dataset.d)));
  S.rpBump = i;
  renderRatio();
};
$('#ratio3').onchange = renderRatio;
$('#btnRatioOk').onclick = () => {
  if (!S.pendingPlay) return;
  modal('#mRatio', false); S.selected = null;
  submit({ type: 'play', cardId: S.pendingPlay.id, ratio: S.rp.slice(0, $('#ratio3').checked ? 3 : 2) });
};

function renderModals() {
  const P = S.pub; if (!P) return;
  const q = P.phase === 'question' && P.question && P.question.target === S.myId;
  if (q) {
    const Q = P.question, key = JSON.stringify(Q) + S.lastSeq;
    if (S.qKey !== key) {
      S.qKey = key;
      $('#qText').innerHTML = `${ratioText(Q.left)} = ${Q.right.map(x => (x === '?' ? '<span class="blank">?</span>' : x)).join(' : ')}`;
      $('#qChoices').innerHTML = Q.choices.map(v => `<button data-v="${v}">${v}</button>`).join('');
    }
  }
  modal('#mQuestion', q);
  const ch = P.phase === 'challenge' && P.challenge && P.challenge.target === S.myId && P.claim;
  if (ch) $('#chText').innerHTML = `<b>${esc(P.names[P.claim.by])}</b> วาง <b>${esc(cardLabel(P.claim.card))}</b><br>โดยอ้างว่าเท่ากับ <b>${ratioText(P.claim.against)}</b>`;
  modal('#mChallenge', ch);
  if (!canPlayNow()) { modal('#mColor', false); modal('#mRatio', false); }
}
$('#qChoices').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  modal('#mQuestion', false);
  submit({ type: 'answer', value: Number(b.dataset.v) });
};
$('#btnChYes').onclick = () => { modal('#mChallenge', false); submit({ type: 'challenge', yes: true }); };
$('#btnChNo').onclick = () => { modal('#mChallenge', false); submit({ type: 'challenge', yes: false }); };

function updateTimer() {
  const P = S.pub, el = $('#timer');
  if (!P || !P.deadline || P.phase === 'ended' || !$('#sGame').classList.contains('show')) { el.classList.remove('show'); return; }
  el.classList.add('show');
  const left = P.deadline - (Date.now() + S.offset);
  const k = Math.max(0, Math.min(1, left / S.dl.total));
  const bar = $('#timerBar');
  bar.style.width = (k * 100) + '%';
  bar.style.background = k > 0.5 ? '#69f0ae' : k > 0.25 ? '#ffd54f' : '#ff5252';
  if (actorOf(P) === S.myId && left > 0 && left < 5000) {
    const s = Math.ceil(left / 1000);
    if (s !== S.lastBeep) { S.lastBeep = s; Sound.tick(); }
  }
}

// ---------------- จบเกม ----------------
function showFinal(P) {
  const F = P.final || [], medals = ['🥇', '🥈', '🥉'];
  $('#fTitle').textContent = F[0] && F[0].id === S.myId ? '🏆 คุณชนะ!' : '🏁 จบเกม';
  $('#fRank').innerHTML = F.map((f, i) => `<div class="r${f.rank === 1 ? ' first' : ''}${f.id === S.myId ? ' me' : ''}" style="--d:${i}">
    <span class="md">${medals[f.rank - 1] || f.rank}</span>
    <span class="nm">${f.bot ? '🤖 ' : ''}${esc(f.name)}</span><span class="cd">เหลือ ${f.cards} ใบ</span></div>`).join('');
  const mine = F.find(f => f.id === S.myId), s = (mine && mine.stats) || {};
  const ms = s.mistakes || [];
  const meter = (label, g, r, gl, rl) => {
    const t = g + r;
    return `<div class="meter"><div class="top"><span>${label}</span><span>${t ? `${gl} ${g} / ${rl} ${r}` : 'ยังไม่มี'}</span></div>
      <div class="track"><i class="g" data-w="${t ? g / t * 100 : 0}"></i><i class="r" data-w="${t ? r / t * 100 : 0}"></i></div></div>`;
  };
  $('#fMine').innerHTML = mine ? `<h4>ผลของฉัน</h4>
    ${meter('✔ วางเพราะอัตราส่วนเท่ากัน', s.claimRight || 0, s.claimWrong || 0, 'ถูก', 'ผิด')}
    ${meter('❓ หาค่าที่หายไป', s.qRight || 0, s.qWrong || 0, 'ถูก', 'ผิด')}
    ${meter('⚖️ ท้าพิสูจน์', s.chWon || 0, s.chLost || 0, 'ถูก', 'พลาด')}
    <div class="line">🔔 ลืมกด "เท่ากัน!" ${s.forgot || 0} ครั้ง</div>` +
    (ms.length ? `<div class="line">ข้อที่ควรทบทวน</div><div class="tags">${ms.map(m => `<span>${esc(m)}</span>`).join('')}</div>` : '') : '';
  $('#fMine').style.display = mine ? '' : 'none';
  setTimeout(() => document.querySelectorAll('#fMine .track i').forEach(i => { i.style.width = i.dataset.w + '%'; }), 450);
  const canAgain = S.mode === 'solo' || S.isHost;
  $('#btnAgain').style.display = canAgain ? '' : 'none';
  $('#fWait').textContent = canAgain ? '' : '⏳ รอผู้สร้างห้องเริ่มรอบใหม่';
  modal('#mFinal', true);
}
$('#btnAgain').onclick = async () => {
  modal('#mFinal', false);
  if (S.mode === 'solo') return startSolo();
  if (S.isHost && fb) { stopEngine(); await fb.update(R(`rooms/${S.code}/meta`), { status: 'lobby' }); }
};
$('#btnHome').onclick = () => {
  modal('#mFinal', false);
  if (S.mode === 'online') leaveRoom();
  else { stopEngine(); S.pub = null; S.mode = null; show('sHome'); }
};
$('#btnExit').onclick = () => {
  $('#cfText').textContent = S.mode === 'solo' ? 'เกมรอบนี้จะจบลง' :
    S.isHost ? 'คุณเป็นผู้สร้างห้อง ถ้าออก ห้องจะถูกปิดและเกมของทุกคนจะจบลง' : 'ระบบจะจั่วการ์ดแทนคุณเมื่อถึงตา';
  modal('#mConfirm');
};
$('#btnCfYes').onclick = () => { modal('#mConfirm', false); $('#btnHome').click(); };

async function saveResults(final, mode, code, level) {
  if (!fb) return;
  for (const f of final) {
    if (f.bot) continue;
    const rec = {
      ts: fb.serverTimestamp(), name: f.name, mode, room: code || '-', level,
      players: final.length, rank: f.rank, cardsLeft: f.cards, won: f.rank === 1, stats: f.stats
    };
    try { await fb.push(R('results'), JSON.parse(JSON.stringify(rec))); } catch (e) { console.error('save', e); }
  }
}

boot();
