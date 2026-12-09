// 효과음: 파일 없이 브라우저에서 바로 만든다. 소리가 꺼져 있어도 게임은 모두 화면으로 이해된다.
const Sound = (() => {
  let ctx = null, muted = false;
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, when = 0) {
    if (muted) return;
    const a = ac(); if (!a) return;
    const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    tap: () => tone(620, 0.07, 'triangle', 0.12),
    good: () => { tone(740, 0.1, 'triangle', 0.14); tone(988, 0.14, 'triangle', 0.12, 0.06); },
    miss: () => tone(220, 0.14, 'sine', 0.14),
    wrong: () => { tone(392, 0.09, 'triangle', 0.16); tone(294, 0.16, 'triangle', 0.16, 0.1); }, // 삐-빅
    bonus: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, i * 0.06)),
    end: () => [659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', 0.13, i * 0.12)),
    toggle: () => (muted = !muted),
    get muted() { return muted; }
  };
})();
