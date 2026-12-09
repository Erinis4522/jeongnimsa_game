window.GAMES = window.GAMES || {};

GAMES.mice = {
  cue: '나타난 쥐를 톡!',
  art: theme => [`background/${theme}`, `guide/${theme}`, `mice/mouse_${theme}_idle`, `mice/mouse_${theme}_caught`,
    `mice/hall_${theme}`, ...Art.PAGODA, 'effect/success', 'effect/fail'],

  create(ctx) {
    const R = RULES.mice, lv = R[ctx.config.difficulty], theme = ctx.config.theme, M = MICE_STAGE;
    const stage = new Stage(ctx.root, theme), fx = new Effects(() => stage.el);
    const rng = makeRng(ctx.config.seed);
    // 시도마다 난수를 하나씩 미리 정해 두면, 누가 하든 같은 시드에서 같은 흐름이 된다
    const rolls = Array.from({ length: Math.ceil(ctx.durationMs / lv.everyMs) + 1 }, () => rng.next());
    let tries = 0, streak = 0, caught = 0, last = null;

    const put = (el, r) => { stage.el.append(stage.place(el, r.x, r.y, r.w, r.h)); return el; };
    put(Art.img(`mice/hall_${theme}`, 'abs m-hall'), M.hall);
    put(Art.pagoda('abs m-pagoda' + (theme === 'moonlight' ? ' night' : '')), M.pagoda);
    const spots = M.spots.map(s => {
      const box = { x: s.x - s.size / 2, y: s.y - s.size / 2, w: s.size, h: s.size };
      const img = Art.img(`mice/mouse_${theme}_idle`, 'abs mouse');
      const holder = document.createElement('div'); // 문 안의 쥐는 문 구멍 밖으로 나가지 않게 자른다
      holder.className = `abs m-${s.layer}-mouse` + (s.clip ? ' clip' : '');
      const area = s.clip || box;
      put(holder, area);
      holder.append(stage.place(img, box.x - area.x, box.y - area.y, box.w, box.h));
      return { ...s, box, img, holder, mouse: null };
    });

    function setMouse(o, state) {
      o.mouse = state;
      o.holder.classList.toggle('caught', !!state && state.caught);
      Art.show(o.img, `mice/mouse_${theme}_${state && state.caught ? 'caught' : 'idle'}`);
    }
    function draw(o, now) {
      const m = o.mouse;
      let up = 0;
      if (m) up = m.caught ? Math.min(1, (m.leave - now) / 120) : Math.min(1, (now - m.born + 25) / 110, (m.leave - now) / 90);
      const hide = (1 - Math.max(0, up)) * 112;
      o.img.style.transform = o.from === 'down' ? `translateY(${hide}%)`
        : `translateX(${o.from === 'right' ? hide : -hide}%) rotate(${o.from === 'right' ? -14 : 14}deg)`;
      o.holder.style.visibility = up > 0 ? 'visible' : 'hidden';
    }
    function update(now) {
      spots.forEach(o => {
        if (!o.mouse || now < o.mouse.leave) return;
        if (!o.mouse.caught) streak = 0; // 놓친 쥐는 감점 없이 연속 기록만 끊긴다
        setMouse(o, null);
      });
      while (tries * lv.everyMs <= now) {
        const roll = rolls[tries++ % rolls.length];
        const active = spots.filter(o => o.mouse && !o.mouse.caught).length;
        const free = spots.filter(o => !o.mouse && o !== last);
        if (active >= lv.max || !free.length) continue;
        last = free[Math.floor(roll * free.length)];
        setMouse(last, { born: now, leave: now + lv.showMs, caught: false });
      }
      spots.forEach(o => draw(o, now));
      fx.update(now);
    }
    function tap(e, now) {
      const p = stage.toLocal(e);
      const far = o => Math.hypot(p.x - o.x, p.y - o.y);
      const hit = spots.filter(o => {
        const half = Math.max(o.size / 2 + 8, 24 / stage.scale); // 작은 화면에서도 48px 이상
        return o.mouse && Math.abs(p.x - o.x) <= half && Math.abs(p.y - o.y) <= half;
      }).sort((a, b) => a.mouse.caught - b.mouse.caught || far(a) - far(b))[0];
      if (hit && hit.mouse.caught) return; // 이미 잡은 쥐를 또 눌러도 아무 일 없음
      if (!hit) {
        streak = 0;
        Sound.miss();
        fx.image('effect/fail', { left: p.x - 35 + 'px', top: p.y - 35 + 'px', width: '70px', height: '70px' }, now, 350);
        return;
      }
      setMouse(hit, { caught: true, leave: now + R.caughtMs });
      draw(hit, now);
      caught++; streak++;
      ctx.addScore(R.point);
      const { x, y, size } = hit;
      fx.image('effect/success', { left: x + size * .22 + 'px', top: y - size * .62 + 'px', width: '58px', height: '58px' }, now, R.caughtMs);
      const at = { left: x + 'px', top: Math.max(34, y - size * .72) + 'px' };
      if (streak % R.streak === 0) {
        ctx.addScore(R.streakBonus);
        fx.text(`${streak}번 연속! +${R.point + R.streakBonus}`, at, now, 'big');
        Sound.bonus();
      } else { fx.text('+' + R.point, at, now); Sound.good(); }
    }
    spots.forEach(o => draw(o, 0));
    return {
      layout() { stage.fit(M.w, M.h); return true; }, update, tap,
      result: () => ({ count: caught, text: caught ? `쥐 ${caught}마리를 잡았어!` : '쥐가 아주 빨랐어! 다시 해 볼까?' }),
      debug: () => ({ holes: spots.map(o => ({ x: o.x, y: o.y, up: !!o.mouse && !o.mouse.caught, caught: !!o.mouse && o.mouse.caught })), streak, caught, tries, stage }),
      destroy() { fx.clear(); ctx.root.innerHTML = ''; }
    };
  }
};
