(() => {
  const $ = id => document.getElementById(id);
  const app = $('app');
  const manifest = window.ART_MANIFEST || { files: {} };
  const emptySel = () => ({ gameType: null, theme: null, difficulty: null, durationSec: null });
  const settingsOf = c => Object.fromEntries(SLOT_ORDER.map(s => [s, c[s]]));
  const won = n => n.toLocaleString('ko-KR');
  const ROTATE = '그림이 너무 작아요. 화면을 돌리거나 창을 넓혀 주세요.';

  const S = {
    screen: 'start',
    sel: emptySel(), open: 'gameType',
    played: null,                   // 바로 앞에 플레이한 설정(바뀐 항목 표시용)
    config: null, versus: null, lastScore: null,
    session: null, run: 0, abort: null
  };

  // ---------- 화면 바꾸기 ----------
  function go(screen) {
    S.screen = screen;
    app.dataset.screen = screen;
    document.querySelectorAll('.screen').forEach(el => { el.hidden = el.id !== (screen === 'guide' ? 'start' : screen); });
    $('btn-home').hidden = !['select', 'prepare', 'result'].includes(screen);
    $('btn-pause').hidden = screen !== 'play';
    closeDialog();
  }
  function leave() { // 진행 중이던 준비·놀이를 모두 정리
    S.run++;
    if (S.abort) { S.abort.abort(); S.abort = null; }
    if (S.session) { S.session.close(); S.session = null; }
    $('cue').hidden = true;
  }
  function home() {
    leave();
    Object.assign(S, { sel: emptySel(), open: 'gameType', played: null, config: null, versus: null, lastScore: null });
    go('start');
    $('btn-start').focus({ preventScroll: true });
  }

  // ---------- 작은 창 ----------
  let dialogKind = null;
  function openDialog(kind, text, buttons) {
    dialogKind = kind;
    $('dialog').dataset.kind = kind;
    $('dialog-text').textContent = text;
    $('dialog-buttons').replaceChildren(...buttons.map(([label, fn, primary]) => {
      const b = document.createElement('button');
      b.className = 'btn' + (primary ? ' primary' : '');
      b.textContent = label;
      b.onclick = () => { Sound.tap(); fn(); };
      return b;
    }));
    $('dialog').hidden = false;
    $('dialog-buttons').querySelector('button').focus({ preventScroll: true });
  }
  function closeDialog() { dialogKind = null; $('dialog').hidden = true; }

  // ---------- 문장 ----------
  function renderSentence(host, interactive) {
    host.replaceChildren(...GAME_OPTIONS.template.map(line => {
      const row = document.createElement('p');
      line.forEach(part => {
        if (typeof part === 'string') { row.append(part); return; }
        const slot = part.slot, opt = Prompt.option(slot, S.sel[slot]);
        const el = document.createElement(interactive ? 'button' : 'span');
        el.className = 'blank';
        el.dataset.slot = slot;
        if (opt) {
          el.classList.add('filled');
          if (PICTURE_SLOTS.includes(slot)) el.append(Pictures.option(slot, opt.key));
        }
        el.append(opt ? opt.label : GAME_OPTIONS.slots[slot].label);
        if (S.played && opt && S.played[slot] !== S.sel[slot]) {
          if (!interactive || slot === S.justPicked) el.classList.add('flash');
          const tag = document.createElement('em');
          tag.textContent = '바뀜';
          el.append(tag);
        }
        if (interactive) {
          if (slot === S.open) { el.classList.add('open'); el.setAttribute('aria-current', 'true'); }
          el.onclick = () => {
            Sound.tap();
            S.open = slot;
            renderSelect();
            $('sentence').querySelector(`[data-slot="${slot}"]`).focus({ preventScroll: true });
          };
        }
        row.append(el);
      });
      return row;
    }));
  }
  function renderSelect() {
    renderSentence($('sentence'), true);
    const slot = S.open, info = GAME_OPTIONS.slots[slot];
    $('options').dataset.slot = slot;
    $('options').setAttribute('aria-label', info.label);
    $('options').replaceChildren(...info.options.map(o => {
      const b = document.createElement('button');
      b.className = 'option';
      b.setAttribute('aria-pressed', String(S.sel[slot] === o.key));
      const label = document.createElement('span');
      label.textContent = o.label;
      if (PICTURE_SLOTS.includes(slot)) b.append(Pictures.option(slot, o.key));
      else if (slot === 'difficulty') { // 막대 하나, 둘, 셋
        const bars = document.createElement('i');
        bars.className = 'bars';
        bars.dataset.n = info.options.indexOf(o) + 1;
        bars.innerHTML = '<u></u><u></u><u></u>';
        b.append(bars);
      }
      b.append(label);
      b.onclick = e => choose(slot, o.key, e.detail === 0);
      return b;
    }));
    $('btn-make').disabled = !Prompt.isComplete(S.sel);
  }
  function choose(slot, key, byKeyboard) {
    Sound.tap();
    S.sel[slot] = key;
    S.justPicked = slot;
    stat('select', { slot });
    const next = SLOT_ORDER.find(s => S.sel[s] === null);
    if (next) S.open = next;
    renderSelect();
    S.justPicked = null;
    if (byKeyboard) (next ? $('options').querySelector('button') : $('btn-make')).focus({ preventScroll: true });
  }
  function openSelect() {
    S.open = SLOT_ORDER.find(s => S.sel[s] === null) || 'gameType';
    go('select');
    renderSelect();
  }

  // ---------- 준비 ----------
  // AI에는 서버만 말을 건다. 답이 없거나 틀리거나 3초가 넘으면 학생이 고른 값으로 바로 만든다.
  async function askServer(sel, signal) {
    if (!manifest.live) return 'selected';
    const limit = new AbortController(), stop = () => limit.abort();
    const timer = setTimeout(stop, 3000);
    signal.addEventListener('abort', stop);
    try {
      const res = await fetch('api/make', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: limit.signal, body: JSON.stringify(sel)
      });
      const data = await res.json();
      return res.ok && data.source === 'ai' && Prompt.accept(data.settings, sel) ? 'ai' : 'selected';
    } catch (e) {
      return 'selected';
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
    }
  }
  async function prepare(config, ask) {
    leave();
    const run = S.run, abort = S.abort = new AbortController();
    S.config = config;
    go('prepare');
    $('prepare-wait').hidden = false;
    $('prepare-error').hidden = true;
    renderSentence($('prepare-sentence'), false);
    const asking = ask ? askServer(settingsOf(config), abort.signal) : Promise.resolve(null);
    try {
      await Art.prepare(GAMES[config.gameType].art(config.theme));
    } catch (e) {
      if (run !== S.run) return;
      console.warn(e);
      $('prepare-wait').hidden = true;
      $('prepare-error').hidden = false;
      $('btn-retry').onclick = () => prepare(config, ask);
      $('btn-retry').focus({ preventScroll: true });
      return;
    }
    const source = await asking;
    if (run !== S.run) return;
    stat('ready', { source: source || 'replay' });
    play(source === 'selected' ? '선택한 설정으로 게임을 준비했어요' : '');
  }
  function make() {
    if (S.screen !== 'select' || !Prompt.isComplete(S.sel)) return; // 연타해도 한 번만
    Sound.tap();
    S.versus = null;
    prepare({ ...S.sel, seed: newSeed(), contentVersion: GAME_OPTIONS.contentVersion }, true);
  }

  // ---------- 놀이 ----------
  function cueDemo({ gameType, theme }) {
    const p = SPOT_SCENES[theme][0].objects[2].prop;
    const imgs = {
      mice: [[`mice/mouse_${theme}_idle`, 'c-mouse'], ['tower/floor_1', 'c-roof']],
      tower: [['tower/base', 'c-base'], ['tower/floor_1', 'c-floor']],
      spot_difference: [[`prop/${p}_a`, 'c-a'], [`prop/${p}_b`, 'c-b']]
    }[gameType];
    const hand = document.createElement('i');
    hand.className = 'c-hand';
    hand.innerHTML = '<svg viewBox="0 0 60 72"><path d="M20 36V10a6 6 0 0 1 12 0v18l14 4q8 3 7 11l-3 16q-2 8-10 8H28q-6 0-9-5L7 45q-3-6 3-8 4-1 10 6z" fill="#fff" stroke="#24303a" stroke-width="4" stroke-linejoin="round"/></svg>';
    $('cue-demo').className = gameType;
    $('cue-demo').replaceChildren(...imgs.map(([id, cls]) => Art.img(id, cls)), hand);
  }
  function play(note) {
    S.abort = null;
    const config = S.config;
    go('play');
    if (document.activeElement) document.activeElement.blur();
    $('hud-note-box').hidden = config.gameType !== 'spot_difference';
    $('cue-text').textContent = GAMES[config.gameType].cue;
    $('cue-note').textContent = note;
    cueDemo(config);
    $('cue').hidden = false;
    S.session = new Session(config, {
      arena: $('arena'),
      onScore: n => {
        const el = $('hud-score');
        el.textContent = won(n);
        el.classList.remove('bump');
        if (n) { void el.offsetWidth; el.classList.add('bump'); }
      },
      onTime: (left, all) => {
        $('hud-time').textContent = Math.ceil(left / 1000) + '초';
        $('timebar').style.transform = `scaleX(${left / all})`;
        $('timebar').classList.toggle('low', left <= 5000);
      },
      onNote: t => { $('hud-note').textContent = t; },
      onCueEnd: () => { $('cue').hidden = true; stat('game_start', settingsOf(config)); },
      onRotate: need => {
        if (need) openDialog('rotate', ROTATE, [['처음으로', askHome]]);
        else if (S.session.holds.has('user')) showPause();
        else closeDialog();
      },
      onEnd: finish
    });
    S.session.layout(); // 첫 화면이 그려지기 전에 크기를 맞춘다
    if (document.hidden) pause();
  }
  function showPause() {
    openDialog('pause', '잠깐 멈췄어요', [['계속하기', resume, true], ['처음으로', askHome]]);
  }
  function pause() {
    if (!S.session) return;
    S.session.hold('user');
    if (dialogKind === null) showPause();
  }
  function resume() {
    if (!S.session) return;
    S.session.release('user');
    if (S.session.holds.has('rotate')) openDialog('rotate', ROTATE, [['처음으로', askHome]]);
    else closeDialog();
    if (document.activeElement) document.activeElement.blur();
  }
  function askHome() {
    const playing = !!S.session;
    if (!playing && !(S.screen === 'select' && SLOT_ORDER.some(s => S.sel[s] !== null))) { home(); return; }
    if (playing) S.session.hold('user');
    openDialog('home', '처음으로 갈까요? 지금까지 한 것은 사라져요.',
      [['아니요', playing ? showPause : closeDialog, true], ['처음으로', home]]);
  }

  // ---------- 결과 ----------
  function finish(result) {
    S.session = null;
    const config = S.config;
    Sound.end();
    Art.show($('result-bg'), `background/${config.theme}`);
    Art.show($('result-guide'), `guide/${config.theme}`);
    $('result-line').textContent = result.text;
    $('result-score').textContent = won(result.score);
    // 앞 점수는 같은 설정으로 이어서 했을 때만 보여 준다(문장을 고쳐 만들면 versus가 비어 있다)
    const v = S.versus;
    $('result-compare').textContent = v
      ? `${v.mode === 'friend' ? '앞 친구' : '지난번'} ${won(v.score)}점` +
        (result.score > v.score ? ' · 이번이 더 높아!' : result.score === v.score ? ' · 똑같아!' : '')
      : '';
    S.lastScore = result.score;
    S.played = settingsOf(config);
    go('result');
    stat('game_end', settingsOf(config));
    // 게임 중 연타가 결과 버튼으로 이어지지 않게 잠깐 막는다
    const card = $('result').querySelector('.result-card');
    card.inert = true;
    setTimeout(() => {
      card.inert = false;
      if (S.screen === 'result' && dialogKind === null) $('btn-edit').focus({ preventScroll: true });
    }, 600);
  }
  function replay(mode) {
    if (S.screen !== 'result') return;
    Sound.tap();
    S.sel = settingsOf(S.config);
    S.versus = { mode, score: S.lastScore };
    // 친구 도전은 설정·시드·콘텐츠 버전까지 그대로, 한 번 더는 새 시드
    prepare(mode === 'friend' ? { ...S.config } : { ...S.config, seed: newSeed() }, false);
  }

  // ---------- 운영 통계(기본 꺼짐, 개인정보 없음) ----------
  function stat(event, data = {}) {
    if (!manifest.live || !manifest.stats) return;
    navigator.sendBeacon('api/stat', new Blob([JSON.stringify({ event, ...data })], { type: 'application/json' }));
  }

  // ---------- 연결 ----------
  $('start').prepend(Pictures.start());
  Art.show($('result-badge'), 'screen/result');
  for (const s of PICTURE_SLOTS) GAME_OPTIONS.slots[s].options.forEach(o => Art.get(`option/${s}_${o.key}`).catch(() => {}));

  $('btn-start').onclick = () => {
    if (S.screen !== 'start') return;
    Sound.tap();
    stat('start');
    go('guide');
    openDialog('guide', '빈칸을 눌러 원하는 걸 골라봐! 완성한 문장으로 게임을 만들고 직접 해보자.',
      [['만들러 가기', openSelect, true]]);
  };
  $('btn-make').onclick = make;
  $('btn-edit').onclick = () => { if (S.screen === 'result') { Sound.tap(); stat('edit'); openSelect(); } };
  $('btn-again').onclick = () => replay('again');
  $('btn-friend').onclick = () => replay('friend');
  $('btn-home').onclick = () => { Sound.tap(); askHome(); };
  $('btn-pause').onclick = () => { Sound.tap(); pause(); };
  $('btn-sound').onclick = () => {
    const muted = Sound.toggle();
    $('btn-sound').textContent = muted ? '소리 끔' : '소리 켬';
    $('btn-sound').setAttribute('aria-pressed', String(!muted));
    Sound.tap();
    if (S.session) $('btn-sound').blur();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && S.session) {
      if (dialogKind === 'pause') resume(); else if (dialogKind === null) pause();
    }
    if (e.key === 'Tab' && dialogKind) { // 창이 열려 있으면 초점이 밖으로 나가지 않게
      const b = [...$('dialog-buttons').querySelectorAll('button')], i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  });
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());

  window.__state = S; // 자동 시험에서 상태를 들여다보는 용도
})();
