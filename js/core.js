// 공통 도구: 문장 조립, 설정 검사, 시드 난수, 멈출 수 있는 시계, 게임 규칙 수치
const SLOT_ORDER = ['gameType', 'theme', 'difficulty', 'durationSec'];

const Prompt = {
  option(slot, key) { return GAME_OPTIONS.slots[slot].options.find(o => o.key === key) || null; },
  isComplete(sel) { return SLOT_ORDER.every(s => Prompt.option(s, sel[s])); },
  lines(sel) {
    return GAME_OPTIONS.template.map(line => line.map(p =>
      typeof p === 'string' ? p : Prompt.option(p.slot, sel[p.slot]).label).join(''));
  },
  same(a, b) { return !!a && !!b && SLOT_ORDER.every(s => a[s] === b[s]); },
  // 키가 정확히 네 개이고, 학생이 고른 값과 완전히 같을 때만 통과
  accept(answer, sel) {
    return !!answer && typeof answer === 'object' &&
      Object.keys(answer).length === 4 && Prompt.isComplete(answer) && Prompt.same(answer, sel);
  }
};

const RULES = {
  cueMs: 800,
  mice: {
    easy:   { showMs: 1800, everyMs: 1100, max: 1 },
    normal: { showMs: 1300, everyMs: 850,  max: 2 },
    hard:   { showMs: 900,  everyMs: 650,  max: 3 },
    point: 100, streak: 5, streakBonus: 200, caughtMs: 350
  },
  tower: { // speed: 놀이 영역 너비의 %/초, tolerance: 현재 층 너비의 %
    easy:   { speed: 25, tolerance: 30 },
    normal: { speed: 40, tolerance: 22 },
    hard:   { speed: 55, tolerance: 15 },
    point: 100, perfect: 5, perfectBonus: 50, completeBonus: 500, // 5층마다 +500
    dropMs: 350, failMs: 480, completeMs: 480
  },
  spot: {
    easy:   { count: 3, tier: 'large',  kinds: ['presence', 'shape'] },
    normal: { count: 4, tier: 'medium', kinds: ['shape', 'direction', 'position'] },
    hard:   { count: 5, tier: 'small',  kinds: ['shape', 'direction', 'position', 'presence'] },
    point: 100, completeBonus: 300, restMs: 500, completeMs: 480,
    minHitPx: 44, minPanelPx: 280
  }
};

function makeRng(seed) { // mulberry32
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: n => Math.floor(next() * n),
    pick: arr => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      const r = arr.slice();
      for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
      return r;
    }
  };
}
function newSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }

// 멈춘 동안은 흐르지 않는 시계. 게임 안의 모든 시간은 이 값만 쓴다.
class Clock {
  constructor() { this.t = 0; this.last = null; this.running = false; }
  start() { if (!this.running) { this.running = true; this.last = performance.now(); } }
  stop() { this.sync(); this.running = false; this.last = null; }
  sync() {
    if (!this.running) return this.t;
    const now = performance.now();
    // 절전 등으로 1초 넘게 화면이 멈췄다면 그만큼은 놀이 시간에서 빼지 않는다
    this.t += Math.min(Math.max(now - this.last, 0), 1000);
    this.last = now;
    return this.t;
  }
}
