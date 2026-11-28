// =====================================================================
//  RATIO RUSH — กติกาเกมและบอต
//  ไฟล์นี้ทำงานบนเครื่องของผู้สร้างห้อง (หรือในโหมดฝึกกับบอต)
//  เครื่องอื่นในห้องจะได้รับเฉพาะ "สถานะสาธารณะ" และการ์ดในมือของตัวเอง
// =====================================================================

export const COLORS = ['red', 'yellow', 'green', 'blue'];
export const COLOR_TH = { red: 'แดง', yellow: 'เหลือง', green: 'เขียว', blue: 'น้ำเงิน' };
export const COLOR_HEX = { red: '#e53935', yellow: '#f9b700', green: '#2e9e4a', blue: '#1e78e0' };
export const KIND_TH = {
  ratio: 'อัตราส่วน', skip: 'ข้าม', reverse: 'กลับทิศ', draw2: 'จั่วสอง',
  missing: 'หาค่าที่หายไป', wild: 'เปลี่ยนสี', wild4: 'เปลี่ยนสี +4',
  setratio: 'ตั้งโจทย์', challenge: 'ท้าพิสูจน์'
};
export const LEVEL_TH = { easy: 'ง่าย', medium: 'กลาง', hard: 'ยาก' };
export const SKILL_TH = { easy: 'มือใหม่', medium: 'ปานกลาง', hard: 'เก่ง' };

const PICS = [['🍊', '🍎'], ['🐟', '🦐'], ['🥤', '🍩'], ['⭐', '❤️']];
const SKILL_P = { easy: 0.6, medium: 0.82, hard: 0.97 };   // โอกาสที่บอตคิดถูก
const CALL_P = { easy: 0.6, medium: 0.85, hard: 1 };       // โอกาสที่บอตกด "เท่ากัน!"
const CATCH_P = { easy: 0.25, medium: 0.5, hard: 0.8 };    // โอกาสที่บอตจับคนลืมกด
const CHALLENGE_TIME = 10;  // วินาทีในการตัดสินใจท้าพิสูจน์
const HAND_SIZE = 7;
const CHECK_DELAY = 1400;   // หน่วงเวลาก่อนระบบเฉลย (มิลลิวินาที)

// ---------- เครื่องมือคณิตศาสตร์ ----------
export function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
export function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; }
export function simplify(t) { const g = t.reduce((x, y) => gcd(x, y)); return t.map(x => x / g); }
export function isEquivalent(t1, t2) {
  if (!t1 || !t2 || t1.length !== t2.length) return false;
  for (let i = 1; i < t1.length; i++) if (t1[i] * t2[0] !== t2[i] * t1[0]) return false;
  return true;
}
export function ratioText(t) { return (t || []).join(' : '); }

// คำอธิบายวิธีตรวจ (ใช้เฉลยให้ทุกคนเห็น)
export function explain(t1, t2) {
  if (t1.length !== t2.length) {
    return `${ratioText(t1)} กับ ${ratioText(t2)} มีจำนวนตัวเลขไม่เท่ากัน จึงไม่ใช่อัตราส่วนที่เท่ากัน`;
  }
  if (t1.length === 2) {
    const [a, b] = t1, [c, d] = t2, l = a * d, r = b * c;
    return `คูณไขว้: ${a} × ${d} = ${l} และ ${b} × ${c} = ${r} → ${l === r ? 'ผลคูณเท่ากัน จึงเท่ากัน ✔' : 'ผลคูณไม่เท่ากัน จึงไม่เท่ากัน ✘'}`;
  }
  const s1 = simplify(t1), s2 = simplify(t2);
  return `ทำเป็นอย่างต่ำ: ${ratioText(t1)} = ${ratioText(s1)} และ ${ratioText(t2)} = ${ratioText(s2)} → ${isEquivalent(t1, t2) ? 'เท่ากัน ✔' : 'ไม่เท่ากัน ✘'}`;
}

export function cardLabel(c) {
  if (!c) return '';
  if (c.kind === 'ratio') return (c.pic ? 'ภาพ ' : '') + ratioText(c.terms);
  return KIND_TH[c.kind] + (c.color ? 'สี' + COLOR_TH[c.color] : '');
}

// ---------- สำรับการ์ด ----------
function ratioSet(level) {
  const out = [];
  const mul = (b, m) => b.map(x => x * m);
  if (level === 'easy') {
    const bases = [[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [1, 4]];
    for (const b of bases) for (const m of [1, 2, 3]) out.push({ terms: mul(b, m) });
  } else if (level === 'medium') {
    const bases = [[2, 3], [3, 4], [3, 5], [4, 5], [2, 7], [5, 6]];
    for (const b of bases) for (const m of shuffle([1, 2, 3, 4, 5, 6]).slice(0, 3)) out.push({ terms: mul(b, m) });
  } else {
    const b2 = [[1, 2], [2, 3], [3, 4], [2, 5], [3, 5]];
    for (const b of b2) for (const m of shuffle([1, 2, 3, 4]).slice(0, 2)) out.push({ terms: mul(b, m) });
    const b3 = [[1, 2, 3], [2, 3, 4], [1, 1, 2], [2, 3, 5]];
    for (const b of b3) out.push({ terms: mul(b, pick([1, 2, 3])) });
    const pics = [[1, 2], [2, 3], [1, 3], [3, 4]];
    pics.forEach((b, i) => { const m = b[1] * 2 <= 6 ? pick([1, 2]) : 1; out.push({ terms: mul(b, m), pic: PICS[i] }); });
  }
  return out;
}

export function buildDeck(level) {
  const cards = []; let n = 0;
  const add = o => cards.push({ id: 'c' + (n++), color: null, ...o });
  for (const color of COLORS) {
    for (const r of ratioSet(level)) add({ kind: 'ratio', color, terms: r.terms, pic: r.pic || null });
    for (const k of ['skip', 'reverse', 'draw2', 'missing']) { add({ kind: k, color }); add({ kind: k, color }); }
  }
  for (const k of ['wild', 'wild4', 'setratio', 'challenge']) for (let i = 0; i < 4; i++) add({ kind: k });
  return cards;
}

// ---------- โจทย์หาค่าที่หายไป ----------
export function makeQuestion(level) {
  let base, m;
  if (level === 'easy') { base = pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [1, 4], [3, 5]]); m = pick([2, 3]); }
  else if (level === 'medium') { base = pick([[2, 3], [3, 4], [3, 5], [4, 5], [2, 7], [5, 6], [3, 8]]); m = pick([2, 3, 4, 5, 6]); }
  else { base = pick([[1, 2, 3], [2, 3, 4], [1, 1, 2], [2, 3, 5], [3, 4], [5, 6], [4, 7]]); m = pick([2, 3, 4, 5]); }
  let L = base.slice(), R = base.map(x => x * m);
  if (level !== 'easy' && Math.random() < 0.5) { const t = L; L = R; R = t; }
  const pos = Math.floor(Math.random() * R.length);
  const answer = R[pos];
  const right = R.map((x, i) => (i === pos ? '?' : x));
  const pool = [answer + 1, answer - 1, answer + 2, answer * 2, L[pos], answer + m, answer - m, answer + 3]
    .filter(v => v > 0 && v !== answer);
  const uniq = [...new Set(pool)];
  const choices = shuffle([answer, ...shuffle(uniq).slice(0, 3)]);
  return { left: L, right, answer, choices };
}

function newStats() {
  return { plays: 0, claimRight: 0, claimWrong: 0, chWon: 0, chLost: 0, qRight: 0, qWrong: 0,
    called: 0, forgot: 0, catches: 0, drawn: 0, timeouts: 0, mistakes: [] };
}
const KIND_ORDER = ['ratio', 'missing', 'skip', 'reverse', 'draw2', 'challenge', 'setratio', 'wild', 'wild4'];
function sortHand(h) {
  return h.slice().sort((a, b) => {
    const ca = a.color ? COLORS.indexOf(a.color) : 9, cb = b.color ? COLORS.indexOf(b.color) : 9;
    if (ca !== cb) return ca - cb;
    const ka = KIND_ORDER.indexOf(a.kind), kb = KIND_ORDER.indexOf(b.kind);
    if (ka !== kb) return ka - kb;
    return ((a.terms || [0])[0] - (b.terms || [0])[0]) || ((a.terms || [0, 0])[1] - (b.terms || [0, 0])[1]);
  });
}
const clone = o => JSON.parse(JSON.stringify(o));
const OK = { ok: true };
const err = msg => ({ ok: false, msg });

function validRatio(r, level) {
  if (!Array.isArray(r)) return null;
  if (!(r.length === 2 || (r.length === 3 && level === 'hard'))) return null;
  const t = r.map(Number);
  if (t.some(x => !Number.isInteger(x) || x < 1 || x > 99)) return null;
  return t;
}

// =====================================================================
export class Engine {
  /**
   * players: [{id, name, bot: null | 'easy' | 'medium' | 'hard'}]
   */
  constructor(opts) {
    this.players = opts.players;
    this.level = opts.level || 'easy';
    this.turnTime = Number(opts.turnTime) || 0;
    this.now = opts.now || (() => Date.now());
    this.onUpdate = opts.onUpdate || (() => {});
    this.onEnd = opts.onEnd || (() => {});
    this.timers = new Set();
    this.seq = 0;
    this.dead = false;
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }
  destroy() { this.dead = true; for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  name(id) { return this.pub.names[id] || '?'; }
  cur() { return this.pub.order[this.pub.turn]; }
  nextIdx(steps = 1) {
    const n = this.pub.order.length;
    return (((this.pub.turn + this.pub.dir * steps) % n) + n) % n;
  }
  nextId(steps = 1) { return this.pub.order[this.nextIdx(steps)]; }
  actor() {
    const P = this.pub;
    if (!P) return null;
    if (P.phase === 'question') return P.question.target;
    if (P.phase === 'challenge') return P.challenge.target;
    if (P.phase === 'turn' || P.phase === 'afterDraw') return this.cur();
    return null;
  }
  setDeadline(sec) { this.pub.deadline = sec ? this.now() + sec * 1000 : 0; }

  // ---------- เริ่มเกม ----------
  start() {
    const names = {}, bots = {};
    for (const p of this.players) { names[p.id] = p.name; if (p.bot) bots[p.id] = p.bot; }
    this.deck = shuffle(buildDeck(this.level));
    this.discard = [];
    this.hands = {}; this.stats = {};
    for (const p of this.players) { this.hands[p.id] = []; this.stats[p.id] = newStats(); }
    for (let i = 0; i < HAND_SIZE; i++) for (const p of this.players) this.hands[p.id].push(this.deck.pop());
    // เรียงการ์ดที่แจกครั้งแรกตามสี ส่วนการ์ดที่ได้มาภายหลังต่อท้ายตามลำดับที่ได้รับ
    for (const p of this.players) this.hands[p.id] = sortHand(this.hands[p.id]);
    let idx = this.deck.findIndex(c => c.kind === 'ratio' && c.terms.length === 2 && !c.pic);
    if (idx < 0) idx = this.deck.findIndex(c => c.kind === 'ratio');
    const top = this.deck.splice(idx, 1)[0];
    this.pending = null; this.answer = null; this.questionFor = null; this.drawnId = null;
    this.forcedPasses = 0; this.drawLog = []; this.catchFor = null;
    this.pub = {
      phase: 'turn', order: this.players.map(p => p.id), names, bots,
      turn: Math.floor(Math.random() * this.players.length), dir: 1,
      top, color: top.color, forced: null, claim: null, challenge: null, question: null,
      drawn: null, uncalled: null, called: {}, deadline: 0, counts: {}, deckCount: 0,
      ev: null, log: [], final: null, level: this.level, turnTime: this.turnTime
    };
    this.startTurn();
    this.emit({ type: 'start' }, `เริ่มเกม! ${this.name(this.cur())} ได้เริ่มก่อน`);
  }

  emit(ev, text) {
    const P = this.pub;
    if (text) { P.log.push(text); if (P.log.length > 6) P.log.shift(); ev.text = text; }
    ev.seq = ++this.seq;
    if (this.drawLog.length) { ev.draws = this.drawLog; this.drawLog = []; }
    P.ev = ev;
    for (const id of P.order) P.counts[id] = this.hands[id].length;
    P.deckCount = this.deck.length;
    const hands = {};
    for (const p of this.players) if (!p.bot) hands[p.id] = this.hands[p.id];
    this.onUpdate(clone(P), clone(hands));
    this.scheduleBots();
  }

  drawCards(id, k) {
    const got = [];
    for (let i = 0; i < k; i++) {
      if (!this.deck.length) {
        if (!this.discard.length) break;
        this.deck = shuffle(this.discard); this.discard = [];
      }
      got.push(this.deck.pop());
    }
    this.hands[id].push(...got);
    if (this.hands[id].length > 1) {
      this.pub.called[id] = false;
      if (this.pub.uncalled === id) this.pub.uncalled = null;
    }
    if (got.length) this.drawLog.push({ id, n: got.length });
    this.stats[id].drawn += got.length;
    return got;
  }

  startTurn() {
    const P = this.pub, id = this.cur();
    this.drawnId = null; P.drawn = null;
    if (this.questionFor === id) {
      this.questionFor = null;
      const q = makeQuestion(this.level);
      this.answer = q.answer;
      P.question = { target: id, left: q.left, right: q.right, choices: q.choices };
      P.phase = 'question';
      this.setDeadline(this.turnTime ? Math.max(this.turnTime, 20) : 0);
    } else {
      P.phase = 'turn';
      this.setDeadline(this.turnTime);
    }
  }
  advance(steps) { this.pub.turn = this.nextIdx(steps); this.startTurn(); }

  noteForcedPass() {
    const P = this.pub;
    if (!P.forced) return '';
    this.forcedPasses++;
    if (this.forcedPasses >= P.order.length) {
      P.forced = null;
      P.color = pick(COLORS);
      return ` — ไม่มีใครวางได้ครบหนึ่งรอบ ยกเลิกโจทย์ เปลี่ยนเป็นสี${COLOR_TH[P.color]}`;
    }
    return '';
  }

  // ---------- รับคำสั่งจากผู้เล่น ----------
  handle(id, a) {
    if (this.dead || !this.pub || this.pub.phase === 'ended') return err('');
    if (!this.hands[id] || !a) return err('');
    try {
      switch (a.type) {
        case 'call': return this.doCall(id);
        case 'catch': return this.doCatch(id);
        case 'play': return this.doPlay(id, a);
        case 'draw': return this.doDraw(id);
        case 'pass': return this.doPass(id);
        case 'answer': return this.doAnswer(id, a);
        case 'challenge': return this.doChallenge(id, a);
      }
    } catch (e) { console.error(e); return err('เกิดข้อผิดพลาด'); }
    return err('');
  }

  doCall(id) {
    const P = this.pub, n = this.hands[id].length;
    if (n === 1 && P.uncalled === id) {
      P.uncalled = null; P.called[id] = true; this.stats[id].called++;
      this.emit({ type: 'call', by: id }, `${this.name(id)} กด "เท่ากัน!" ทัน`);
      return OK;
    }
    if (n === 2 && this.cur() === id && (P.phase === 'turn' || P.phase === 'afterDraw') && !P.called[id]) {
      P.called[id] = true;
      this.emit({ type: 'call', by: id }, `${this.name(id)}: "เท่ากัน!"`);
      return OK;
    }
    return err('กดได้เมื่อเหลือการ์ด 2 ใบในตาของตัวเอง');
  }

  doCatch(id) {
    const P = this.pub, t = P.uncalled;
    if (!t || t === id || this.hands[t].length !== 1) return err('ตอนนี้ไม่มีใครให้จับ');
    P.uncalled = null;
    this.drawCards(t, 2);
    this.stats[t].forgot++; this.stats[id].catches++;
    this.emit({ type: 'caught', by: id, target: t }, `${this.name(id)} จับได้! ${this.name(t)} ลืมกด "เท่ากัน!" จั่ว 2 ใบ`);
    return OK;
  }

  doPlay(id, a) {
    const P = this.pub;
    if (this.cur() !== id || !(P.phase === 'turn' || P.phase === 'afterDraw')) return err('ยังไม่ถึงตาของคุณ');
    const hand = this.hands[id];
    const i = hand.findIndex(c => c.id === a.cardId);
    if (i < 0) return err('ไม่พบการ์ดใบนี้');
    const card = hand[i];
    if (P.phase === 'afterDraw' && card.id !== this.drawnId) return err('หลังจั่ว วางได้เฉพาะใบที่เพิ่งจั่วมา หรือกด "ผ่าน"');
    if (card.kind === 'challenge') return err('การ์ดท้าพิสูจน์ใช้ได้ตอนที่คนก่อนหน้าวางการ์ดโดยอ้างว่าอัตราส่วนเท่ากัน');

    let claim = false;
    if (P.forced) {
      if (card.kind !== 'ratio') return err(`ตอนนี้ต้องวางการ์ดอัตราส่วนที่เท่ากับ ${ratioText(P.forced)} เท่านั้น`);
      claim = true;
    } else if (card.kind === 'ratio') {
      if (card.color !== P.color) {
        if (P.top.kind !== 'ratio') return err(`การ์ดบนกองไม่ใช่อัตราส่วน ต้องวางการ์ดสี${COLOR_TH[P.color]}`);
        claim = true;
      }
    } else if (card.color) {
      if (card.color !== P.color && card.kind !== P.top.kind) return err(`ต้องวางการ์ดสี${COLOR_TH[P.color]} หรือการ์ด${KIND_TH[P.top.kind]}`);
    }
    if ((card.kind === 'wild' || card.kind === 'wild4') && !COLORS.includes(a.color)) return err('กรุณาเลือกสี');
    let ratio = null;
    if (card.kind === 'setratio') { ratio = validRatio(a.ratio, this.level); if (!ratio) return err('กรุณาเลือกอัตราส่วน'); }

    // ---- วางการ์ด ----
    if (P.uncalled && P.uncalled !== id) P.uncalled = null;
    hand.splice(i, 1);
    const prev = { top: P.top, color: P.color, forced: P.forced };
    this.discard.push(P.top);
    P.top = card;
    this.stats[id].plays++;
    const left = hand.length;
    if (left === 1) {
      if (a.call || P.called[id]) { P.called[id] = true; this.stats[id].called++; }
      else P.uncalled = id;
    }
    const nm = this.name(id);

    if (claim) {
      const against = P.forced || prev.top.terms;
      this.pending = { by: id, card, against, prev, valid: isEquivalent(card.terms, against) };
      P.color = card.color;
      P.claim = { by: id, card, against };
      const text = `${nm} วาง ${cardLabel(card)} โดยอ้างว่าเท่ากับ ${ratioText(against)}`;
      const nxt = this.nextId(1);
      if (left > 0 && this.hands[nxt].some(c => c.kind === 'challenge')) {
        P.phase = 'challenge';
        P.challenge = { target: nxt, by: id };
        this.setDeadline(CHALLENGE_TIME);
        this.emit({ type: 'play', by: id, card, claim: true }, text);
      } else {
        P.phase = 'checking'; P.deadline = 0;
        this.emit({ type: 'play', by: id, card, claim: true }, text);
        this.later(() => this.resolveClaim(null), CHECK_DELAY);
      }
      return OK;
    }

    let steps = 1, text = `${nm} วาง ${cardLabel(card)}`;
    if (card.color) P.color = card.color;
    switch (card.kind) {
      case 'skip': steps = 2; text += ` — ${this.name(this.nextId(1))} ถูกข้าม`; break;
      case 'reverse':
        if (P.order.length === 2) steps = 2; else P.dir *= -1;
        text += ' — กลับทิศทางการเล่น'; break;
      case 'draw2': { const v = this.nextId(1); this.drawCards(v, 2); steps = 2; text += ` — ${this.name(v)} จั่ว 2 ใบและเสียตา`; break; }
      case 'wild': P.color = a.color; text = `${nm} เปลี่ยนเป็นสี${COLOR_TH[a.color]}`; break;
      case 'wild4': { P.color = a.color; const v = this.nextId(1); this.drawCards(v, 4); steps = 2; text = `${nm} เปลี่ยนเป็นสี${COLOR_TH[a.color]} และให้ ${this.name(v)} จั่ว 4 ใบ`; break; }
      case 'setratio': P.color = null; P.forced = ratio; this.forcedPasses = 0; text = `🎯 ${nm} ตั้งโจทย์: ต้องวางอัตราส่วนที่เท่ากับ ${ratioText(ratio)}`; break;
      case 'missing': this.questionFor = this.nextId(1); text += ` — ${this.name(this.questionFor)} ต้องหาค่าที่หายไป`; break;
    }
    const ev = { type: 'play', by: id, card, color: P.color };
    if (left === 0) { this.questionFor = null; this.finish(id, ev, text); return OK; }
    this.advance(steps);
    this.emit(ev, text);
    return OK;
  }

  resolveClaim(ch) {
    const p = this.pending, P = this.pub;
    if (!p || P.phase === 'ended') return;
    this.pending = null; P.claim = null; P.challenge = null;
    const ev = { type: 'resolve', by: p.by, card: p.card, against: p.against, valid: p.valid,
      challenger: ch || null, explain: explain(p.card.terms, p.against) };
    const nm = this.name(p.by);
    let text;
    if (p.valid) {
      this.stats[p.by].claimRight++;
      P.forced = null;
      text = `✔ ${ratioText(p.card.terms)} เท่ากับ ${ratioText(p.against)} จริง`;
      if (ch) { this.drawCards(ch, 2); this.stats[ch].chLost++; text += ` — ${this.name(ch)} ท้าไม่สำเร็จ จั่ว 2 ใบ`; }
      if (this.hands[p.by].length === 0) { this.finish(p.by, ev, text); return; }
    } else {
      this.stats[p.by].claimWrong++;
      const ms = this.stats[p.by].mistakes;
      ms.push(`${ratioText(p.card.terms)} กับ ${ratioText(p.against)}`); if (ms.length > 20) ms.shift();
      // ย้อนกองการ์ดกลับ และคืนการ์ดเข้ามือ
      P.top = p.prev.top;
      let k = this.discard.findIndex(c => c.id === p.prev.top.id);
      if (k >= 0) this.discard.splice(k, 1);
      else { k = this.deck.findIndex(c => c.id === p.prev.top.id); if (k >= 0) this.deck.splice(k, 1); }
      P.color = p.prev.color; P.forced = p.prev.forced;
      this.hands[p.by].push(p.card);
      const n = ch ? 4 : 1;
      this.drawCards(p.by, n);
      if (ch) this.stats[ch].chWon++;
      text = `✘ ${ratioText(p.card.terms)} ไม่เท่ากับ ${ratioText(p.against)} — การ์ดกลับเข้ามือ ${nm} และจั่ว ${n} ใบ`;
      if (ch) text += ` (${this.name(ch)} ท้าถูก!)`;
      text += this.noteForcedPass();
    }
    if (ch && this.hands[ch].length === 0) { this.finish(ch, ev, text); return; }
    // ตาต่อไปคือคนถัดจากผู้วาง
    P.turn = P.order.indexOf(p.by);
    this.advance(1);
    this.emit(ev, text);
  }

  doDraw(id) {
    const P = this.pub;
    if (this.cur() !== id || P.phase !== 'turn') return err('ยังไม่ถึงตาของคุณ');
    if (P.uncalled && P.uncalled !== id) P.uncalled = null;
    const got = this.drawCards(id, 1);
    if (!got.length) { this.passTurn(id, `${this.name(id)} ไม่มีการ์ดให้จั่ว ผ่าน`); return OK; }
    this.drawnId = got[0].id; P.drawn = got[0].id; P.phase = 'afterDraw';
    this.setDeadline(this.turnTime ? Math.min(this.turnTime, 15) : 0);
    this.emit({ type: 'draw', by: id }, `${this.name(id)} จั่วการ์ด 1 ใบ`);
    return OK;
  }

  doPass(id) {
    if (this.cur() !== id || this.pub.phase !== 'afterDraw') return err('ผ่านได้หลังจากจั่วการ์ดแล้ว');
    this.passTurn(id, `${this.name(id)} ผ่าน`);
    return OK;
  }
  passTurn(id, text) {
    const extra = this.noteForcedPass();
    this.advance(1);
    this.emit({ type: 'pass', by: id }, text + extra);
  }

  doAnswer(id, a) {
    const P = this.pub;
    if (P.phase !== 'question' || P.question.target !== id) return err('');
    const q = P.question;
    const right = Number(a.value) === this.answer;
    const eq = `${ratioText(q.left)} = ${ratioText(q.right.map(x => (x === '?' ? this.answer : x)))}`;
    P.question = null; P.phase = 'turn'; this.setDeadline(this.turnTime);
    if (right) {
      this.stats[id].qRight++;
      this.emit({ type: 'answer', by: id, right: true, eq }, `${this.name(id)} ตอบถูก! ${eq}`);
    } else {
      this.stats[id].qWrong++;
      const ms = this.stats[id].mistakes; ms.push(`หาค่าที่หายไป ${eq}`); if (ms.length > 20) ms.shift();
      this.drawCards(id, 2);
      this.emit({ type: 'answer', by: id, right: false, eq }, `${this.name(id)} ตอบผิด คำตอบคือ ${eq} — จั่ว 2 ใบ`);
    }
    return OK;
  }

  doChallenge(id, a) {
    const P = this.pub;
    if (P.phase !== 'challenge' || P.challenge.target !== id) return err('');
    if (a.yes) {
      const hand = this.hands[id];
      const i = hand.findIndex(c => c.kind === 'challenge');
      if (i < 0) return err('คุณไม่มีการ์ดท้าพิสูจน์');
      const c = hand.splice(i, 1)[0];
      this.discard.unshift(c);
      this.stats[id].plays++;
      P.phase = 'checking'; P.deadline = 0; P.challenge = null;
      this.emit({ type: 'challenge', by: id, target: this.pending.by }, `⚖️ ${this.name(id)} ท้าพิสูจน์ ${this.name(this.pending.by)}!`);
      this.later(() => this.resolveClaim(id), CHECK_DELAY);
    } else {
      this.resolveClaim(null);
    }
    return OK;
  }

  // ---------- เวลา ----------
  tick() {
    const P = this.pub;
    if (this.dead || !P || P.phase === 'ended' || !P.deadline) return;
    if (this.now() >= P.deadline) this.timeout();
  }
  timeout() {
    const P = this.pub, id = this.actor();
    if (!id) return;
    const nm = this.name(id);
    if (P.phase === 'turn') {
      if (P.uncalled && P.uncalled !== id) P.uncalled = null;
      this.drawCards(id, 1); this.stats[id].timeouts++;
      this.passTurn(id, `⏰ ${nm} หมดเวลา จั่ว 1 ใบและผ่าน`);
    } else if (P.phase === 'afterDraw') {
      this.stats[id].timeouts++;
      this.passTurn(id, `⏰ ${nm} หมดเวลา ผ่าน`);
    } else if (P.phase === 'question') {
      this.stats[id].timeouts++;
      this.doAnswer(id, { value: -1 });
    } else if (P.phase === 'challenge') {
      this.resolveClaim(null);
    }
  }

  finish(id, ev, text) {
    const P = this.pub;
    P.phase = 'ended'; P.deadline = 0; P.claim = null; P.challenge = null; P.question = null; P.uncalled = null;
    const others = P.order.filter(x => x !== id).sort((a, b) => this.hands[a].length - this.hands[b].length);
    P.final = [id, ...others].map((pid, i) => ({
      id: pid, name: this.name(pid), rank: i + 1, cards: this.hands[pid].length, bot: !!P.bots[pid],
      stats: { ...this.stats[pid], mistakes: this.stats[pid].mistakes.slice(-10) }
    }));
    this.emit({ ...ev, type: 'win', winner: id, from: ev.type }, (text ? text + ' ' : '') + `🏆 ${this.name(id)} ชนะ!`);
    this.onEnd(clone(P.final));
  }

  // ---------- บอต ----------
  scheduleBots() {
    const P = this.pub;
    if (this.dead || P.phase === 'ended') return;
    const act = this.actor();
    if (act && P.bots[act]) {
      const key = this.seq;
      this.later(() => { if (this.seq === key) this.botAct(act); }, 900 + Math.random() * 1000);
    }
    if (P.uncalled && this.catchFor !== P.uncalled) {
      const target = P.uncalled;
      this.catchFor = target;
      for (const b of shuffle(Object.keys(P.bots))) {
        if (b === target) continue;
        if (Math.random() < CATCH_P[P.bots[b]]) {
          this.later(() => { if (this.pub.uncalled === target) this.doCatch(b); }, 1200 + Math.random() * 1500);
          break;
        }
      }
    } else if (!P.uncalled) this.catchFor = null;
  }

  botAct(id) {
    const P = this.pub, skill = P.bots[id], p = SKILL_P[skill], hand = this.hands[id];
    if (P.phase === 'question') {
      const right = Math.random() < p;
      const wrongs = P.question.choices.filter(v => v !== this.answer);
      this.handle(id, { type: 'answer', value: right || !wrongs.length ? this.answer : pick(wrongs) });
      return;
    }
    if (P.phase === 'challenge') {
      const v = this.pending.valid;
      const thinksValid = Math.random() < p ? v : !v;
      this.handle(id, { type: 'challenge', yes: !thinksValid && Math.random() < 0.9 });
      return;
    }
    if (P.phase !== 'turn' && P.phase !== 'afterDraw') return;
    const thinksEq = (t, against) => {
      const v = isEquivalent(t, against);
      if (v) return Math.random() < p + (1 - p) * 0.5;
      return Math.random() < (1 - p) * 0.3;
    };
    const consider = card => {
      if (card.kind === 'challenge') return null;
      if (P.forced) return card.kind === 'ratio' && thinksEq(card.terms, P.forced) ? 50 : null;
      if (card.kind === 'ratio') {
        if (card.color === P.color) return 40;
        if (P.top.kind === 'ratio' && thinksEq(card.terms, P.top.terms)) return 35;
        return null;
      }
      if (card.kind === 'setratio') return 12;
      if (card.kind === 'wild') return 10;
      if (card.kind === 'wild4') return 8;
      if (card.color === P.color || card.kind === P.top.kind) return card.kind === 'missing' ? 30 : 25;
      return null;
    };
    const pool = P.phase === 'afterDraw' ? hand.filter(c => c.id === this.drawnId) : hand;
    const nextCount = this.hands[this.nextId(1)].length;
    const cands = [];
    for (const c of pool) {
      let s = consider(c);
      if (s == null) continue;
      if (nextCount <= 2 && ['draw2', 'wild4', 'skip'].includes(c.kind)) s += 40;
      cands.push({ c, s: s + Math.random() * 8 });
    }
    const fallback = () => this.handle(id, { type: P.phase === 'afterDraw' ? 'pass' : 'draw' });
    if (!cands.length) { fallback(); return; }
    cands.sort((a, b) => b.s - a.s);
    const best = cands[0].c;
    const a = { type: 'play', cardId: best.id };
    if (best.kind === 'wild' || best.kind === 'wild4') a.color = this.botColor(id, best);
    if (best.kind === 'setratio') a.ratio = this.botRatio(id, best);
    if (hand.length === 2 && Math.random() < CALL_P[skill]) a.call = true;
    const r = this.handle(id, a);
    if (!r.ok) fallback();
  }
  botColor(id, except) {
    const cnt = { red: 0, yellow: 0, green: 0, blue: 0 };
    for (const c of this.hands[id]) if (c !== except && c.color) cnt[c.color]++;
    let best = pick(COLORS);
    for (const c of COLORS) if (cnt[c] > cnt[best]) best = c;
    return best;
  }
  botRatio(id, except) {
    const own = this.hands[id].filter(c => c !== except && c.kind === 'ratio' && (c.terms.length === 2 || this.level === 'hard'));
    if (own.length && Math.random() < 0.8) return simplify(pick(own).terms);
    return pick([[1, 2], [2, 3], [3, 4], [2, 5], [3, 5]]);
  }
}
