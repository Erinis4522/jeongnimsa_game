window.GAMES = window.GAMES || {};

// 장면 하나에서 실제로 달라질 부분을 고른다. 양쪽 그림과 정답이 모두 이 결과 하나에서 나온다.
const SpotMaker = {
  pick(scene, difficulty, rng, canShape = () => true) {
    const lv = RULES.spot[difficulty];
    if (scene.differences) return scene.differences.slice(0, lv.count).map((d, index) => ({
      index, kind: 'painted', side: rng.int(2), label: d.label, rect: { ...d.rect }
    }));
    const pool = scene.objects.map((o, i) => i).filter(i => SPOT_PROPS[scene.objects[i].prop].tier === lv.tier);
    return rng.shuffle(pool).slice(0, lv.count).map(i => {
      const o = scene.objects[i], pr = SPOT_PROPS[o.prop];
      const kinds = lv.kinds.filter(k =>
        k === 'shape' ? canShape(o.prop) : k === 'direction' ? pr.flip : k === 'position' ? !!o.shift : true);
      // 난수를 쓰는 횟수를 늘 같게 해 시드가 흐트러지지 않게 한다
      const kind = kinds[Math.floor(rng.next() * kinds.length)] || 'position';
      return { index: i, kind, side: rng.int(2), rect: SpotMaker.rect(o, kind) };
    });
  },
  rect(o, kind) {
    const s = SPOT_PROPS[o.prop].size;
    return { x: o.x, y: o.y, w: s + (kind === 'position' ? o.shift : 0), h: s };
  },
  // 화면에서 44px보다 작아지지 않도록 넓힌 터치 영역(장면 단위)
  hit(rect, scale) {
    const min = RULES.spot.minHitPx / scale, w = Math.max(rect.w, min), h = Math.max(rect.h, min);
    return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w, h };
  }
};

GAMES.spot_difference = {
  cue: '두 그림에서 다른 곳을 톡!',
  art: theme => [`background/${theme}`, `guide/${theme}`, 'effect/complete',
    ...PAINTED_SCENES[theme].flatMap(scene => [scene.base, scene.edited])],

  create(ctx) {
    const R = RULES.spot, theme = ctx.config.theme, rng = makeRng(ctx.config.seed), SIZE = 600;
    const scenes = PAINTED_SCENES[theme];
    ctx.root.innerHTML = '';
    ctx.root.append(Art.img(`background/${theme}`, 'play-bg dim'));
    const board = document.createElement('div');
    board.className = 'spot-board';
    ctx.root.append(board);
    const fx = new Effects(() => board);
    let bag = [], last = -1, scene, diffs, found, panels, scale = 1, size = 0, restUntil = -1, nextAt = null, total = 0, done = 0;

    function nextScene() {
      if (!bag.length) {
        bag = rng.shuffle([0, 1, 2]);
        if (bag[0] === last) bag.push(bag.shift()); // 한 바퀴가 끝난 직후에도 같은 장면이 이어지지 않게
      }
      last = bag.shift();
      scene = scenes[last];
      diffs = SpotMaker.pick(scene, ctx.config.difficulty, rng);
      found = new Set(); nextAt = null;
      fx.clear();
      board.querySelectorAll('.spot-panel').forEach(el => el.remove());
      panels = [0, 1].map(side => {
        const el = document.createElement('div');
        el.className = 'spot-panel';
        el.append(Pictures.spot(theme, scene.id));
        diffs.filter(d => d.side === side).forEach(d => {
          const im = Art.img(scene.edited, 'spot-edit');
          const r = d.rect;
          // 편집본은 바탕과 같은 크기. 선택한 정답 사각형 바깥은 원본만 보인다.
          im.style.clipPath = `inset(${r.y / 6}% ${(600 - r.x - r.w) / 6}% ${(600 - r.y - r.h) / 6}% ${r.x / 6}%)`;
          el.append(im);
        });
        board.append(el);
        return el;
      });
      layout();
    }
    function pct(el, r) {
      Object.assign(el.style, { left: r.x / SIZE * 100 + '%', top: r.y / SIZE * 100 + '%', width: r.w / SIZE * 100 + '%', height: r.h / SIZE * 100 + '%' });
    }
    function layout() {
      const w = ctx.root.clientWidth, h = ctx.root.clientHeight, gap = 10, pad = 8;
      const wide = Math.min((w - gap - pad * 2) / 2, h - pad * 2), tall = Math.min(w - pad * 2, (h - gap - pad * 2) / 2);
      // 나란히 보기가 기본. 나란히 놓으면 너무 작아지는 좁은 화면에서만 위아래로
      const stacked = wide < tall && w < h;
      size = Math.floor(stacked ? tall : wide);
      board.classList.toggle('stacked', stacked);
      board.style.setProperty('--panel', size + 'px');
      scale = size / SIZE;
      return size >= R.minPanelPx;
    }
    function local(e) {
      for (const el of panels) {
        const b = el.getBoundingClientRect();
        if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom)
          return { el, x: (e.clientX - b.left) / b.width * SIZE, y: (e.clientY - b.top) / b.height * SIZE };
      }
      return null;
    }
    const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    function tap(e, now) {
      if (now < restUntil || nextAt !== null) return;
      const p = local(e);
      if (!p) return; // 그림 바깥은 오답이 아니다
      // 확대된 터치 영역이 겹칠 때는 실제 정답 안쪽과 중심이 가까운 쪽을 우선한다.
      const candidates = diffs.map((d, i) => ({ d, i })).filter(({ d }) => inside(p, SpotMaker.hit(d.rect, scale)));
      candidates.sort((a, b) => {
        const direct = Number(inside(p, b.d.rect)) - Number(inside(p, a.d.rect));
        const distance = d => Math.hypot((p.x - d.rect.x - d.rect.w / 2) / d.rect.w, (p.y - d.rect.y - d.rect.h / 2) / d.rect.h);
        return direct || distance(a.d) - distance(b.d);
      });
      const i = candidates.length ? candidates[0].i : -1;
      if (i < 0) {
        restUntil = now + R.restMs;
        const b = board.getBoundingClientRect();
        fx.cross({ left: e.clientX - b.left + 'px', top: e.clientY - b.top + 'px' }, now, R.restMs);
        Sound.wrong();
        return;
      }
      if (found.has(i)) return;
      found.add(i); total++;
      ctx.addScore(R.point);
      panels.forEach(el => {
        const mark = document.createElement('div');
        mark.className = 'spot-mark';
        mark.innerHTML = `<b>${found.size}</b>`;
        pct(mark, SpotMaker.hit(diffs[i].rect, scale));
        el.append(mark);
      });
      if (found.size === diffs.length) {
        done++;
        ctx.addScore(R.completeBonus);
        fx.image('effect/complete', { left: '50%', top: '50%', width: '320px', height: '240px', margin: '-120px 0 0 -160px' }, now, R.completeMs);
        fx.text(`다 찾았어! +${R.point + R.completeBonus}`, { left: '50%', top: '50%' }, now, 'big', R.completeMs);
        Sound.bonus();
        nextAt = now + R.completeMs;
      } else {
        const h = SpotMaker.hit(diffs[i].rect, scale), b = board.getBoundingClientRect(), q = p.el.getBoundingClientRect();
        const above = q.top - b.top + h.y * scale - 26; // 찾은 표시를 가리지 않게 위쪽에(맨 위라면 아래쪽에)
        fx.text('+' + R.point, {
          left: Math.max(56, Math.min(b.width - 56, q.left - b.left + (h.x + h.w / 2) * scale)) + 'px',
          top: (above > 24 ? above : q.top - b.top + (h.y + h.h) * scale + 36) + 'px'
        }, now);
        Sound.good();
      }
      ctx.note(`${found.size} / ${diffs.length}`);
    }
    function update(now) {
      if (restUntil >= 0 && now >= restUntil) restUntil = -1;
      if (nextAt !== null && now >= nextAt) { nextScene(); ctx.note(`0 / ${diffs.length}`); }
      fx.update(now);
    }
    nextScene();
    ctx.note(`0 / ${diffs.length}`);
    return {
      layout, update, tap,
      result: () => ({ count: total, text: total ? `다른 부분 ${total}곳을 찾았어!` : '꼭꼭 숨어 있었네! 다시 해 볼까?' }),
      debug: () => ({ scene: scene.id, diffs: diffs.map(d => ({ ...d, hit: SpotMaker.hit(d.rect, scale) })), found: [...found], size, total, done, resting: restUntil >= 0 }),
      destroy() { fx.clear(); ctx.root.innerHTML = ''; }
    };
  }
};
