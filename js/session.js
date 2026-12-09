// 한 판: 조작 안내(0.8초) → 놀이 → 끝. 멈출 이유가 하나라도 있으면 시계와 게임이 함께 멈춘다.
class Session {
  constructor(config, { arena, onScore, onTime, onNote, onCueEnd, onEnd, onRotate }) {
    this.config = config;
    this.durationMs = config.durationSec * 1000;
    this.arena = arena;
    this.cb = { onTime, onCueEnd, onEnd, onRotate };
    this.score = 0;
    this.phase = 'cue';
    this.holds = new Set();
    this.cueClock = new Clock();
    this.clock = new Clock();
    this.closed = false;

    this.game = GAMES[config.gameType].create({
      root: arena, config, durationMs: this.durationMs,
      addScore: n => { this.score += n; onScore(this.score); },
      note: onNote
    });
    onScore(0);
    onTime(this.durationMs, this.durationMs);

    this.onDown = e => {
      if (e.button > 0) return;
      e.preventDefault();
      this.tap(e);
    };
    this.onKey = e => {
      if (!this.game.anyKey || e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
      if (e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      this.tap(e);
    };
    arena.addEventListener('pointerdown', this.onDown);
    window.addEventListener('keydown', this.onKey);
    this.resize = new ResizeObserver(() => this.layout());
    this.resize.observe(arena);
    this.apply();
    this.loop = () => { this.frame(); if (!this.closed) this.raf = requestAnimationFrame(this.loop); };
    this.raf = requestAnimationFrame(this.loop);
  }
  layout() {
    if (this.closed) return;
    const ok = this.game.layout();
    if (ok === this.holds.has('rotate')) {
      ok ? this.release('rotate') : this.hold('rotate');
      this.cb.onRotate(!ok);
    }
  }
  hold(why) { this.holds.add(why); this.apply(); }
  release(why) { this.holds.delete(why); this.apply(); }
  apply() {
    if (this.closed) return;
    const clock = this.phase === 'cue' ? this.cueClock : this.clock;
    this.holds.size ? clock.stop() : clock.start();
    this.arena.parentElement.classList.toggle('paused', this.holds.size > 0);
  }
  tap(e) {
    if (this.closed || this.phase !== 'play' || this.holds.size) return;
    const now = this.clock.sync();
    if (now < this.durationMs) this.game.tap(e, now);
  }
  frame() {
    if (this.closed || this.holds.size) return;
    if (this.phase === 'cue') {
      if (this.cueClock.sync() < RULES.cueMs) return;
      this.phase = 'play'; // 입력과 시간이 동시에 시작
      this.cb.onCueEnd();
      this.clock.start();
    }
    const now = Math.min(this.clock.sync(), this.durationMs);
    if (now >= this.durationMs) {
      const result = { ...this.game.result(), score: this.score };
      this.cb.onTime(0, this.durationMs);
      this.close();
      this.cb.onEnd(result);
      return;
    }
    this.game.update(now);
    this.cb.onTime(this.durationMs - now, this.durationMs);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    this.arena.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('keydown', this.onKey);
    this.arena.parentElement.classList.remove('paused');
    this.clock.stop();
    this.cueClock.stop();
    this.game.destroy();
  }
}
