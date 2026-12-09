window.GAMES = window.GAMES || {};

GAMES.tower = {
  cue: '가운데에 맞춰 톡!',
  art: theme => [`background/${theme}`, `guide/${theme}`, 'tower/base', ...[1, 2, 3, 4, 5].map(n => `tower/floor_${n}`),
    `tower/deco_${theme}`, 'effect/success', 'effect/fail', 'effect/complete'],

  create(ctx) {
    const R = RULES.tower, lv = R[ctx.config.difficulty], theme = ctx.config.theme;
    const W = 1000, H = 640, CX = W / 2, GROUND = 606, HOVER = 46, VIEW_TOP = 330;
    const stage = new Stage(ctx.root, theme);
    // 탑이 높아지면 world를 아래로 내려 늘 꼭대기가 보이게 한다
    const world = document.createElement('div');
    world.className = 'abs tower-world';
    const night = theme === 'moonlight' ? ' night' : '';
    stage.el.append(world);
    const fx = new Effects(() => world);
    const rng = makeRng(ctx.config.seed);
    const dims = Placeholder.FLOORS;
    // 1~4층 다음부터는 4층 모양을 계속 올린다(5층 그림은 꼭대기 장식이 있어 완성 탑에만 쓴다)
    const art = n => Math.min(n, 4);
    let level = 1, topY = GROUND - 70, cam = 0, last = 0, moving = null, anim = null, towers = 0, floors = 0, side = rng.int(2) ? 1 : -1;
    const placed = [];

    const guideLine = document.createElement('div');
    guideLine.className = 'abs aim';
    const target = document.createElement('div');
    target.className = 'abs aim-box';
    world.append(
      stage.place(Art.img(`tower/deco_${theme}`, 'abs'), 60, GROUND - 118, 190, 119),
      stage.place(Art.img(`guide/${theme}`, 'abs'), 800, GROUND - 120, 100, 120),
      guideLine, target, stage.place(Art.img('tower/base', 'abs' + night), CX - 160, GROUND - 70, 320, 70));

    function offer(now) { // 다음 층을 가장자리에서 내보낸다
      const d = dims[art(level)];
      const el = stage.place(Art.img(`tower/floor_${art(level)}`, 'abs floor' + night), 0, topY - HOVER - d.h, d.w, d.h);
      world.append(el);
      moving = { el, w: d.w, h: d.h, from: now, side };
      side = -side;
      stage.place(guideLine, CX - 1.5, topY - d.h - 400, 3, 400);
      stage.place(target, CX - d.w / 2, topY - d.h, d.w, d.h);
      position(now);
    }
    function position(now) { // 좌우 끝 사이를 일정한 속도로 왕복
      const span = W - moving.w, dist = (now - moving.from) / 1000 * lv.speed / 100 * W;
      const k = dist % (span * 2), off = k <= span ? k : span * 2 - k;
      moving.cx = moving.side > 0 ? moving.w / 2 + off : W - moving.w / 2 - off;
      moving.el.style.left = moving.cx - moving.w / 2 + 'px';
    }
    function tap(e, now) {
      if (anim || !moving) return; // 떨어지는 동안에는 입력을 받지 않는다
      const m = moving, err = Math.abs(m.cx - CX) / m.w * 100, ok = err <= lv.tolerance;
      moving = null;
      if (!ok) {
        anim = { kind: 'fail', m, t0: now, ms: R.failMs };
        m.el.classList.add('bad');
        fx.image('effect/fail', { left: m.cx - 60 + 'px', top: topY - 100 + 'px', width: '120px', height: '120px' }, now, R.failMs);
        fx.text('다시 한 번!', { left: m.cx + 'px', top: topY - HOVER - m.h - 20 + 'px' }, now, 'soft', R.failMs);
        Sound.miss();
        return;
      }
      floors++;
      const perfect = err <= R.perfect, done = level % 5 === 0;
      const gain = R.point + (perfect ? R.perfectBonus : 0) + (done ? R.completeBonus : 0);
      ctx.addScore(gain);
      if (done) towers++;
      m.el.classList.add('good');
      anim = { kind: 'drop', m, t0: now, ms: R.dropMs, done };
      fx.image('effect/success', { left: CX - 90 + 'px', top: topY - m.h / 2 - 90 + 'px', width: '180px', height: '180px' }, now, 300, 'under');
      fx.text((done ? `${level}층 달성! ` : perfect ? '딱 맞았어! ' : '') + '+' + gain, { left: CX + 'px', top: topY - m.h - HOVER + 'px' }, now, perfect || done ? 'big' : '');
      done ? Sound.bonus() : Sound.good();
    }
    function update(now) {
      const want = Math.max(0, VIEW_TOP - topY); // 꼭대기가 화면 위쪽에 가까워지면 부드럽게 따라 올라간다
      cam += (want - cam) * Math.min(1, (now - last) / 120);
      last = now;
      world.style.transform = `translateY(${cam}px)`;
      if (anim) {
        const a = anim, k = Math.min(1, (now - a.t0) / a.ms), m = a.m;
        if (a.kind === 'drop') {
          const q = Math.min(1, k * 1.25);
          m.el.style.left = m.cx + (CX - m.cx) * q - m.w / 2 + 'px';
          m.el.style.top = topY - m.h - HOVER * (1 - q * q) + 'px';
        } else if (a.kind === 'fail') {
          m.el.style.transform = `translate(${Math.sin(k * 25) * 12 * (1 - k)}px, ${Math.sin(k * Math.PI) * 24}px)`;
          m.el.style.opacity = 1 - k * k;
        }
        if (k === 1) {
          anim = null;
          if (a.kind === 'fail') { m.el.remove(); offer(now); }
          else if (a.kind === 'drop') {
            m.el.classList.remove('good');
            placed.push(m.el); topY -= m.h;
            if (a.done) {
              anim = { kind: 'complete', t0: now, ms: R.completeMs, m };
              target.style.width = guideLine.style.width = '0';
              fx.image('effect/complete', { left: CX - 300 + 'px', top: topY - 330 + 'px', width: '600px', height: '450px' }, now, R.completeMs);
            } else { level++; offer(now); }
          } else { level++; offer(now); }
        }
      } else if (moving) position(now);
      fx.update(now);
    }
    offer(0);
    return {
      layout() { stage.fit(W, H); return true; }, update, tap, anyKey: true,
      result: () => ({ count: floors, text: floors ? `탑을 ${floors}층까지 쌓았어!` : '아직 쌓는 중이야! 다시 해 볼까?' }),
      debug: () => ({ cx: moving && moving.cx, w: moving && moving.w, busy: !!anim, level, floors, towers, cam, placed: placed.map(el => parseFloat(el.style.left) + parseFloat(el.style.width) / 2) }),
      destroy() { fx.clear(); ctx.root.innerHTML = ''; }
    };
  }
};
