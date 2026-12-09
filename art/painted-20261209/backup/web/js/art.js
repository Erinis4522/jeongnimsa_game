// 그림 칸 목록과 불러오기.
// 칸 이름이 곧 파일 이름이다. 예: 'mice/mouse_moonlight_idle' → assets/mice/mouse_moonlight_idle.png (webp, jpg도 가능)
const PICTURE_SLOTS = ['gameType', 'theme']; // 난이도와 시간은 그림 없이 글자로 보여 준다
const ART_SLOTS = (() => {
  const T = GAME_OPTIONS.slots.theme.options;
  const list = [];
  const add = (group, id, desc, w, h, alpha = true) => list.push({ group, id, desc, w, h, alpha });

  add('화면', 'screen/start', '시작 화면 배경. 왼쪽 절반에 제목이 올라가니 탑은 오른쪽에', 1920, 1080, false);
  add('화면', 'screen/result', '결과 화면 메달(점수 옆 장식)', 640, 640);
  T.forEach(t => add('화면', `background/${t.key}`, `${t.label} 놀이 배경(쥐잡기·탑 쌓기·결과). 탑과 건물 없이 풍경만. 전각과 탑은 따로 겹쳐 그린다`, 1920, 1080, false));
  for (const [slot, s] of Object.entries(GAME_OPTIONS.slots).filter(([k]) => PICTURE_SLOTS.includes(k)))
    s.options.forEach(o => add('선택지 그림', `option/${slot}_${o.key}`, `${s.label}: ${o.label}`, 640, 480, false));
  T.forEach(t => add('안내 친구', `guide/${t.key}`, `${t.label} 안내 친구`, 400, 480));
  T.forEach(t => {
    add('쥐잡기', `mice/mouse_${t.key}_idle`, `${t.label} 쥐: 나왔을 때`, 512, 512);
    add('쥐잡기', `mice/mouse_${t.key}_caught`, `${t.label} 쥐: 잡혔을 때`, 512, 512);
    add('쥐잡기', `mice/hall_${t.key}`, `${t.label} 전각. 문 네 칸은 열린 모습으로(자리는 맨 아래 미리 보기)`, 1600, 840);
  });
  add('탑 쌓기', 'tower/base', '기단', 640, 140);
  for (let n = 1; n <= 5; n++) {
    const f = Placeholder.FLOORS[n];
    add('탑 쌓기', `tower/floor_${n}`, `${n}층(여백 없이 좌우를 꽉 채우기)`, f.w * 2, f.h * 2);
  }
  T.forEach(t => add('탑 쌓기', `tower/deco_${t.key}`, `${t.label} 탑 옆 장식`, 640, 400));
  add('효과', 'effect/success', '성공했을 때', 400, 400);
  add('효과', 'effect/fail', '빗나갔을 때', 400, 400);
  add('효과', 'effect/complete', '탑 완성·장면 완성', 800, 600);
  T.forEach(t => [1, 2, 3].forEach(n =>
    add('틀린그림찾기 장면', `spot/scene_${t.key}_${n}`, `${t.label} 장면 ${n}의 바탕(소품 없이)`, 1200, 1200, false)));
  for (const [name, pr] of Object.entries(SPOT_PROPS)) {
    add('틀린그림찾기 소품', `prop/${name}_a`, `${pr.label}: 원래 모양`, 400, 400);
    add('틀린그림찾기 소품', `prop/${name}_b`, `${pr.label}: 바뀐 모양(색 말고 모양이 다르게)`, 400, 400);
  }
  return list;
})();

const Art = (() => {
  const manifest = window.ART_MANIFEST || { files: {} };
  const ready = new Map();   // 칸 → { src, filled }
  const pending = new Map();
  let attempt = 0;
  const placeholderSrc = id => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Placeholder.svg(id));

  function load(url) {
    return new Promise((ok, no) => {
      const im = new Image();
      const timer = setTimeout(() => { im.src = ''; no(new Error('시간 초과: ' + url)); }, 8000);
      im.onload = () => { clearTimeout(timer); ok(url); };
      im.onerror = () => { clearTimeout(timer); no(new Error('불러오기 실패: ' + url)); };
      im.src = url;
    });
  }
  async function resolve(id) {
    const file = manifest.files[id];
    if (file) { // 있다고 적힌 그림을 못 불러오면 진짜 오류
      const url = 'assets/' + file + (location.protocol === 'file:' || !attempt ? '' : (file.includes('?') ? '&' : '?') + 'r=' + attempt);
      return { src: await load(url), filled: true };
    }
    if (location.protocol === 'file:') // 파일을 바로 연 경우에는 목록이 낡았을 수 있어 직접 찾아본다
      for (const ext of ['png', 'webp', 'jpg']) {
        try { return { src: await load(`assets/${id}.${ext}`), filled: true }; } catch (e) { /* 빈 칸 */ }
      }
    const src = placeholderSrc(id);
    await load(src);
    return { src, filled: false };
  }
  function get(id) {
    if (ready.has(id)) return Promise.resolve(ready.get(id));
    if (!pending.has(id))
      pending.set(id, resolve(id).then(v => { ready.set(id, v); return v; }).finally(() => pending.delete(id)));
    return pending.get(id);
  }
  const PAGODA = ['tower/base', ...[1, 2, 3, 4, 5].map(n => `tower/floor_${n}`)];
  return {
    PAGODA,
    // 탑 쌓기 그림을 그대로 쌓아 만든 완성 탑(320:472). floors로 몇 층까지 쌓을지 정한다
    pagoda(cls = '', floors = 5) {
      const el = document.createElement('div');
      el.className = 'pagoda ' + cls;
      let y = 0;
      PAGODA.slice(0, floors + 1).forEach((id, i) => {
        const { w, h } = i ? Placeholder.FLOORS[i] : { w: 320, h: 70 }, im = Art.img(id);
        Object.assign(im.style, { left: (320 - w) / 6.4 + '%', width: w / 3.2 + '%', bottom: y / 4.72 + '%', height: h / 4.72 + '%' });
        y += h;
        el.append(im);
      });
      return el;
    },
    // 칸이 비어 있으면 이미 있는 그림들을 겹쳐 만든 그림을 보여 준다
    scene(id, build, cls = '') {
      const el = document.createElement('div');
      el.className = 'scene-art ' + cls;
      const full = () => el.replaceChildren(Art.img(id, 'full'));
      const now = ready.get(id);
      if (now && now.filled) full();
      else {
        el.append(...build());
        if (!now) get(id).then(v => { if (v.filled) full(); }, () => {});
      }
      return el;
    },
    // 게임에 필요한 그림을 모두 준비한다. 하나라도 실패하면 오류
    async prepare(ids) {
      const res = await Promise.allSettled(ids.map(get));
      const bad = res.find(x => x.status === 'rejected');
      if (bad) { attempt++; throw bad.reason; }
    },
    // 메뉴 그림: 실패해도 임시 그림으로 계속
    show(img, id) {
      img.dataset.art = id;
      const now = ready.get(id);
      if (now) { img.src = now.src; return img; }
      get(id).then(v => v.src, () => placeholderSrc(id)).then(src => { if (img.dataset.art === id) img.src = src; });
      return img;
    },
    img(id, cls = '') {
      const im = document.createElement('img');
      im.className = cls; im.alt = ''; im.draggable = false;
      return Art.show(im, id);
    },
    filled: id => !!(ready.get(id) && ready.get(id).filled),
    get
  };
})();
