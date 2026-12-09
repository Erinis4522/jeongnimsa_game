"""화면 시험: py tests/test_game.py  (playwright와 Edge 필요, 서버는 시험이 직접 띄운다)"""
import io, json, sys, threading, time, unittest
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "server"))
import server

LABEL = {"mice": "쥐잡기", "tower": "탑 쌓기", "spot_difference": "틀린그림찾기", "animal_friends": "동물 친구들",
         "colorful_festival": "알록달록 축제", "moonlight": "달빛 정림사지", "easy": "쉬움", "normal": "보통", "hard": "어려움",
         30: "30초", 45: "45초", 60: "60초"}
SLOTS = ["gameType", "theme", "difficulty", "durationSec"]
D = "__state.session.game.debug()"


class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = server.Server(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.srv.server_port}/"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(channel="msedge")

    @classmethod
    def tearDownClass(cls):
        cls.browser.close(); cls.pw.stop(); cls.srv.shutdown()

    def setUp(self):
        self.errors = []
        self.open(1280, 720)

    def open(self, w, h, **kw):
        self.pg = self.browser.new_page(viewport={"width": w, "height": h}, **kw)
        self.pg.on("pageerror", lambda e: self.errors.append(str(e)))
        self.pg.goto(self.url)

    def tearDown(self):
        self.pg.close()
        self.assertEqual(self.errors, [])

    def ev(self, js, *a): return self.pg.evaluate(js, *a)
    def enter(self):
        self.pg.click("#btn-start"); self.pg.click("text=만들러 가기")
    def pick(self, *keys):
        for s, k in zip(SLOTS, keys):
            self.pg.click(f".blank[data-slot={s}]"); self.pg.click(f'.option:has-text("{LABEL[k]}")')
    def make(self, *keys, wait=True):
        self.pick(*keys); self.pg.click("#btn-make")
        if wait: self.playing()
    def playing(self): self.pg.wait_for_function("__state.session && __state.session.phase === 'play'", polling="raf")
    def score(self): return self.ev("__state.session.score")
    def end(self):
        self.ev("__state.session.clock.t = __state.session.durationMs"); self.pg.wait_for_selector("#result:visible")
        self.pg.wait_for_function("!document.querySelector('.result-card').inert")
    def tap_mouse(self):
        self.pg.wait_for_function(f"{D}.holes.some(h => h.up)", polling="raf")
        q = self.ev(f"(() => {{ const d = {D}, h = d.holes.find(h => h.up), b = d.stage.el.getBoundingClientRect(), k = d.stage.scale; return [b.left + h.x * k, b.top + h.y * k]; }})()")
        self.pg.mouse.click(*q); return q
    def spot_at(self, i, side):
        return self.ev(f"([i, s]) => {{ const h = {D}.diffs[i].hit, b = document.querySelectorAll('.spot-panel')[s].getBoundingClientRect(), k = b.width / 600; return [b.left + (h.x + h.w / 2) * k, b.top + (h.y + h.h / 2) * k]; }}", [i, side])

    # ---- 선택 화면 ----
    def test_first_make_is_four_picks_and_one_click(self):
        self.enter()
        self.assertEqual([self.pg.locator("#sentence .blank.filled").count(), self.ev("__state.open")], [0, "gameType"])
        seen = []
        for k in ["tower", "moonlight", "hard", 45]:
            self.assertTrue(self.pg.is_disabled("#btn-make"))
            seen.append(self.pg.locator(".option").count()); self.pg.click(f'.option:has-text("{LABEL[k]}")')
        self.assertEqual(seen, [3, 3, 3, 3])
        self.assertEqual([t.replace("\n", "") for t in self.ev("[...document.querySelectorAll('#sentence p')].map(p => p.textContent)")],
                         ["정림사지를 배경으로 탑 쌓기 게임을 만들어줘.", "달빛 정림사지 테마로 꾸며줘.", "난이도는 어려움으로 해줘.", "한 판은 45초 동안 진행해줘."])
        self.pg.click("#btn-make"); self.playing()
        c = self.ev("__state.config")
        self.assertEqual([c[s] for s in SLOTS] + [c["contentVersion"]], ["tower", "moonlight", "hard", 45, "1.1.0-painted"])

    def test_every_combination_fills_and_changing_game_keeps_rest(self):
        self.enter(); self.pick("mice", "moonlight", "hard", 60)
        shells = set(); n = 0
        for g in ["mice", "tower", "spot_difference"]:
            self.pick(g)
            self.assertEqual(self.ev("[__state.sel.theme, __state.sel.difficulty, __state.sel.durationSec]"), ["moonlight", "hard", 60])
            for t in ["animal_friends", "colorful_festival", "moonlight"]:
                for d in ["easy", "normal", "hard"]:
                    for s in [30, 45, 60]:
                        n += 1
                        shells.add(self.ev("""sel => { Object.assign(__state.sel, sel);
                          return GAME_OPTIONS.template.map((l, i) => Prompt.lines(sel)[i].replace(Prompt.option(SLOT_ORDER[i], sel[SLOT_ORDER[i]]).label, '[]')).join('|') + Prompt.isComplete(sel); }""",
                                           {"gameType": g, "theme": t, "difficulty": d, "durationSec": s}))
            self.ev("Object.assign(__state.sel, { theme: 'moonlight', difficulty: 'hard', durationSec: 60 })")
        self.assertEqual((n, len(shells)), (81, 1))
        self.assertTrue(shells.pop().endswith("true"))

    def test_no_internal_keys_on_screen(self):
        self.enter(); self.pick("spot_difference", "moonlight", "hard", 45)
        for k in ["spot_difference", "moonlight", "hard", "claude", "seed"]:
            self.assertNotIn(k, self.pg.inner_text("body"))

    def test_keyboard_only(self):
        self.pg.focus("#btn-start"); self.pg.keyboard.press("Enter"); self.pg.keyboard.press("Enter")
        self.pg.focus(".option")
        for _ in range(5): self.pg.keyboard.press("Enter")
        self.playing()
        self.assertEqual(self.ev("__state.config.gameType"), "mice")

    def test_make_mashing_starts_one_game(self):
        self.enter(); self.pick("mice", "moonlight", "easy", 30)
        hits = []
        self.pg.on("request", lambda r: hits.append(r.url) if "api/make" in r.url else None)
        self.ev("() => { window.n = 0; const S = Session.prototype.apply; Session.prototype.apply = function () { if (this.phase === 'cue') window.n++; return S.call(this); }; const b = document.getElementById('btn-make'); for (let i = 0; i < 8; i++) b.click(); }")
        self.playing()
        self.assertEqual((len(hits), self.ev("window.n")), (1, 1))

    # ---- AI와 대신하기 ----
    def ai_case(self, handler, note):
        self.pg.route("**/api/make", handler); self.enter(); t = time.perf_counter()
        self.make("tower", "colorful_festival", "normal", 60, wait=False)
        self.pg.wait_for_selector("#cue:visible", timeout=5000)
        self.assertEqual(self.pg.text_content("#cue-note"), "선택한 설정으로 게임을 준비했어요" if note else "")
        self.assertEqual([self.ev(f"__state.config.{s}") for s in SLOTS], ["tower", "colorful_festival", "normal", 60])
        return time.perf_counter() - t
    def test_ai_ok(self):
        self.ai_case(lambda r: r.fulfill(json={"source": "ai", "settings": json.loads(r.request.post_data)}), False)
    def test_ai_mismatch(self):
        self.ai_case(lambda r: r.fulfill(json={"source": "ai", "settings": {**json.loads(r.request.post_data), "difficulty": "hard"}}), True)
    def test_ai_server_down(self): self.ai_case(lambda r: r.abort(), True)
    def test_ai_garbage(self): self.ai_case(lambda r: r.fulfill(status=500, body="<html>"), True)
    def test_ai_silent(self): self.assertLess(self.ai_case(lambda r: None, True), 4.2)

    # ---- 시간 ----
    def test_real_30_seconds_and_pause_not_counted(self):
        self.enter(); self.make("mice", "animal_friends", "easy", 30)
        t0 = time.perf_counter(); time.sleep(1)
        self.pg.click("#btn-pause"); p0 = time.perf_counter()
        a = self.ev(f"[__state.session.clock.t, {D}.tries]"); time.sleep(2.5)
        self.assertEqual(self.ev(f"[__state.session.clock.t, {D}.tries]"), a)
        self.pg.click("text=계속하기"); paused = time.perf_counter() - p0
        self.pg.wait_for_selector("#result:visible", timeout=40000)
        self.assertAlmostEqual(time.perf_counter() - t0 - paused, 30, delta=0.5)

    def test_leaving_tab_pauses(self):
        self.enter(); self.make("tower", "moonlight", "easy", 30)
        self.ev("() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
        a = self.ev("__state.session.clock.t"); time.sleep(.4)
        self.assertEqual(self.ev("__state.session.clock.t"), a)
        self.assertTrue(self.pg.is_visible("text=계속하기"))

    # ---- 쥐잡기 ----
    def test_mice_scoring(self):
        self.enter(); self.make("mice", "colorful_festival", "hard", 60)
        q = self.tap_mouse(); self.assertEqual(self.score(), 100)
        self.pg.mouse.click(*q); self.assertEqual(self.score(), 100)      # 같은 쥐 중복 없음
        self.assertEqual(self.ev(f"{D}.streak"), 1)
        for _ in range(4): self.tap_mouse()
        self.assertEqual(self.score(), 700)                               # 5×100 + 200
        self.pg.mouse.click(5, 715)
        self.assertEqual((self.score(), self.ev(f"{D}.streak")), (700, 0))
    def test_mice_limits(self):
        self.enter()
        for d, cap, show in [("easy", 1, 1800), ("normal", 2, 1300), ("hard", 3, 900)]:
            r = self.ev("""([d]) => { const root = document.createElement('div'); root.style.cssText = 'position:fixed;width:900px;height:600px'; document.body.append(root);
              const g = GAMES.mice.create({ root, config: { theme: 'moonlight', difficulty: d, seed: 7 }, durationMs: 60000, addScore() {}, note() {} }); g.layout();
              let max = 0, lens = [], born = {}; for (let t = 0; t < 60000; t += 10) { g.update(t); const h = g.debug().holes; max = Math.max(max, h.filter(x => x.up).length);
                h.forEach((x, i) => { if (x.up && born[i] === undefined) born[i] = t; if (!x.up && born[i] !== undefined) { lens.push(t - born[i]); delete born[i]; } }); }
              g.destroy(); root.remove(); return [max, Math.min(...lens), Math.max(...lens)]; }""", [d])
            self.assertEqual(r[0], cap if d != "hard" else min(3, r[0])); self.assertEqual(r[1:], [show, show])

    def test_mice_come_from_every_spot_and_are_tappable(self):
        for w, h in [(1280, 720), (390, 844)]:
            self.pg.close(); self.open(w, h)
            bad = self.ev("""async () => { await Art.prepare(GAMES.mice.art('moonlight')); const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); const bad = [];
              let s = 0; const seen = new Set(); const g = GAMES.mice.create({ root, config: { theme: 'moonlight', difficulty: 'hard', seed: 11 }, durationMs: 60000, addScore(n) { s += n; }, note() {} }); g.layout();
              for (let t = 0; t < 60000; t += 50) { g.update(t); const d = g.debug(); d.holes.forEach((o, i) => { if (!o.up) return; const b = d.stage.el.getBoundingClientRect(), k = d.stage.scale, n = g.debug().caught;
                const x = b.left + o.x * k + 20, y = b.top + o.y * k; g.tap({ clientX: x, clientY: y }, t); if (g.debug().caught !== n + 1) bad.push(i); seen.add(i); if (x > innerWidth || x < 0) bad.push('out' + i); }); }
              g.destroy(); return [bad, seen.size, MICE_STAGE.spots.length]; }""")
            self.assertEqual(bad, [[], 11, 11])

    # ---- 탑 쌓기 ----
    def tower(self, d, offset_pct):
        """가운데에서 offset_pct(층 너비의 %)만큼 벗어났을 때 누른 결과 점수"""
        return self.ev("""([d, off]) => { const root = document.createElement('div'); root.style.cssText = 'position:fixed;width:900px;height:600px'; document.body.append(root);
          let s = 0; const g = GAMES.tower.create({ root, config: { theme: 'moonlight', difficulty: d, seed: 3 }, durationMs: 60000, addScore(n) { s += n; }, note() {} }); g.layout();
          let t = 0; for (; t < 20000; t += 1) { g.update(t); const x = g.debug(); if (Math.abs(Math.abs(x.cx - 500) / x.w * 100 - off) < .12) break; }
          g.tap({}, t); g.tap({}, t); const r = [s, g.debug().level]; for (let e = t + 500; t < e; t += 5) g.update(t); const x = g.debug(); g.destroy(); root.remove(); return [...r, x.level, x.busy, x.placed]; }""", [d, offset_pct])
    def test_tower_tolerance(self):
        for d, tol in [("easy", 30), ("normal", 22), ("hard", 15)]:
            self.assertEqual(self.tower(d, tol - 1), [100, 1, 2, False, [500]])   # 성공, 정확히 정렬, 중복 입력 무시
            self.assertEqual(self.tower(d, tol + 1), [0, 1, 1, False, []])        # 실패, 같은 층 다시
            self.assertEqual(self.tower(d, 3)[0], 150)
    def test_tower_speed_and_completion(self):
        self.enter(); self.make("tower", "animal_friends", "hard", 60)
        v = self.ev(f"new Promise(r => {{ const a = {D}.cx, t = __state.session.clock.t; setTimeout(() => requestAnimationFrame(() => r(Math.abs({D}.cx - a) / (__state.session.clock.t - t))), 400); }})")
        self.assertAlmostEqual(v, .55, delta=.05)
        for _ in range(5):
            self.pg.wait_for_function(f"(() => {{ const d = {D}; if (d.busy || !d.cx || Math.abs(d.cx - 500) / d.w > .14) return false; document.getElementById('arena').dispatchEvent(new PointerEvent('pointerdown', {{ button: 0, bubbles: true }})); return true; }})()", polling="raf", timeout=15000)
        self.assertGreaterEqual(self.score(), 1000)
        self.pg.wait_for_function(f"{D}.level === 6 && !{D}.busy", polling="raf")
        self.assertEqual(self.ev(f"{D}.towers"), 1)
        for _ in range(4):   # 5층 뒤에도 처음부터 다시가 아니라 위로 계속 쌓인다
            self.pg.wait_for_function(f"(() => {{ const d = {D}; if (d.busy || !d.cx || Math.abs(d.cx - 500) / d.w > .14) return false; document.getElementById('arena').dispatchEvent(new PointerEvent('pointerdown', {{ button: 0, bubbles: true }})); return true; }})()", polling="raf", timeout=15000)
        self.pg.wait_for_function(f"!{D}.busy && {D}.cam > 0", polling="raf")
        d = self.ev(D + ".placed.length + ',' + " + D + ".level + ',' + " + D + ".floors")
        self.assertEqual(d, "9,10,9")
        top = self.ev("(() => { const f = [...document.querySelectorAll('.floor')].pop().getBoundingClientRect(), a = document.getElementById('arena').getBoundingClientRect(); return f.top >= a.top && f.bottom <= a.bottom; })()")
        self.assertTrue(top)   # 움직이는 층은 늘 화면 안에 있다
        self.end(); self.assertEqual(self.pg.text_content("#result-line"), "탑을 9층까지 쌓았어!")

    # ---- 틀린그림찾기 ----
    def test_scene_data(self):
        r = self.ev("""() => { const bad = []; const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          for (const [t, list] of Object.entries(SPOT_SCENES)) { if (list.length !== 3) bad.push(t);
            for (const s of list) { const all = s.objects.map(o => ({ t: SPOT_PROPS[o.prop].tier, r: SpotMaker.rect(o, o.shift ? 'position' : 'shape') }));
              for (const [d, n] of [['large', 3], ['medium', 4], ['small', 5]]) if (all.filter(a => a.t === d).length < n) bad.push(s.id + d);
              all.forEach((a, i) => { if (a.r.x < 0 || a.r.y < 0 || a.r.x + a.r.w > 600 || a.r.y + a.r.h > 600) bad.push(s.id + ' out ' + i);
                all.slice(i + 1).forEach((b, j) => { if (hit(a.r, b.r)) bad.push(s.id + ' overlap ' + i);
                  if (a.t === b.t && hit(SpotMaker.hit(a.r, 280 / 600), SpotMaker.hit(b.r, 280 / 600))) bad.push(s.id + ' touch ' + i); }); }); } }
          return bad; }""")
        self.assertEqual(r, [])
    def test_spot_pixels_match_answers(self):
        """두 그림을 실제로 비교해, 정답 영역 밖은 완전히 같고 정답마다 차이가 있는지 본다"""
        self.enter()
        for t in ["animal_friends", "colorful_festival", "moonlight"]:
            for d, n in [("easy", 3), ("normal", 4), ("hard", 5)]:
                self.make("spot_difference", t, d, 60); ids = []
                for _ in range(3):
                    ids.append(self.ev(f"{D}.scene")); self.ev("__state.session.hold('test')")
                    a, b = (Image.open(io.BytesIO(self.pg.locator(".spot-panel").nth(i).screenshot())).convert("RGB") for i in (0, 1))
                    self.assertEqual(a.size, b.size); k = a.width / 600
                    diff = ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 40 else 0)
                    ans = self.ev(f"{D}.diffs"); self.assertEqual(len(ans), n)
                    for x in ans:
                        r = x["rect"]; box = [int(r["x"] * k) - 3, int(r["y"] * k) - 3, int((r["x"] + r["w"]) * k) + 4, int((r["y"] + r["h"]) * k) + 4]
                        box = [max(0, v) for v in box]
                        self.assertGreater(sum(1 for v in diff.crop(box).tobytes() if v), 60, (ids[-1], x)); diff.paste(0, box)
                        gray = ImageChops.difference(a.crop(box).convert("L"), b.crop(box).convert("L"))
                        self.assertGreater(sum(1 for v in gray.tobytes() if v > 25), 40, ("색만 다름", ids[-1], x))
                    diff.paste(0, [0, 0, diff.width, 4]); diff.paste(0, [0, 0, 4, diff.height])
                    diff.paste(0, [0, diff.height - 4, diff.width, diff.height]); diff.paste(0, [diff.width - 4, 0, diff.width, diff.height])
                    self.assertIsNone(diff.getbbox(), ids[-1])
                    self.ev("__state.session.release('test')")
                    for i in range(n): self.pg.mouse.click(*self.spot_at(i, i % 2))   # 양쪽 번갈아 눌러도 정답
                    self.pg.wait_for_function(f"{D}.found.length === 0", polling="raf")
                self.assertEqual(len(set(ids)), 3)                                    # 한 바퀴 돌기 전 반복 없음
                self.assertEqual(self.score(), 3 * (n * 100 + 300))
                self.end(); self.assertEqual(self.pg.text_content("#result-line"), f"다른 부분 {3 * n}곳을 찾았어!")
                self.pg.click("#btn-edit")
    def test_spot_taps(self):
        self.enter(); self.make("spot_difference", "moonlight", "hard", 60)
        self.pg.mouse.click(*self.spot_at(0, 0)); self.pg.mouse.click(*self.spot_at(0, 0)); self.pg.mouse.click(*self.spot_at(0, 1))
        self.assertEqual(self.score(), 100)
        self.assertEqual(self.pg.locator(".spot-mark b").all_inner_texts(), ["1", "1"])
        q = self.ev(f"""(() => {{ const h = {D}.diffs.map(d => d.hit), b = document.querySelector('.spot-panel').getBoundingClientRect(), k = b.width / 600;
          for (let y = 20; y < 590; y += 10) for (let x = 20; x < 590; x += 10) if (!h.some(r => x > r.x - 5 && x < r.x + r.w + 5 && y > r.y - 5 && y < r.y + r.h + 5)) return [b.left + x * k, b.top + y * k]; }})()""")
        self.pg.mouse.click(*q); self.assertTrue(self.ev(f"{D}.resting"))
        self.assertEqual(self.pg.locator('.miss-x').count(), 1); self.assertEqual(self.pg.locator('.spot-board.rest').count(), 0)
        self.pg.mouse.click(*self.spot_at(1, 0)); self.assertEqual(self.score(), 100)  # 쉬는 동안 입력 없음
        self.pg.wait_for_function(f"!{D}.resting", polling="raf")
        self.pg.wait_for_function("!document.querySelector('.miss-x')", polling='raf')   # X는 금방 사라진다
        self.pg.mouse.click(*self.spot_at(1, 0)); self.assertEqual(self.score(), 200)
    def test_small_screens(self):
        for w, h, stacked in [(390, 844, True), (844, 390, False), (1920, 1080, False)]:
            self.pg.close(); self.open(w, h, has_touch=True); self.enter(); self.make("spot_difference", "animal_friends", "hard", 30)
            self.assertEqual(self.ev("document.querySelector('.spot-board').classList.contains('stacked')"), stacked)
            self.assertGreaterEqual(self.ev(f"Math.min(...{D}.diffs.flatMap(d => [d.hit.w, d.hit.h])) * {D}.size / 600"), 43.99)
            self.pg.touchscreen.tap(*self.spot_at(2, 1)); self.assertEqual(self.score(), 100)
        self.pg.set_viewport_size({"width": 500, "height": 330}); self.pg.wait_for_selector("text=화면을 돌리거나")
        a = self.ev("__state.session.clock.t"); time.sleep(.3); self.assertEqual(self.ev("__state.session.clock.t"), a)
        self.pg.set_viewport_size({"width": 1200, "height": 700}); self.pg.wait_for_selector("#dialog", state="hidden")
        self.pg.wait_for_function(f"__state.session.clock.t > {a}")
    def test_sizes(self):
        for w, h in [(1280, 720), (1920, 1080), (1024, 768), (390, 844), (844, 390)]:
            self.pg.close(); self.open(w, h); self.enter(); self.pick("spot_difference", "colorful_festival", "hard", 45)
            self.check_sizes(w); self.pg.click("#btn-make"); self.playing(); self.check_sizes(w); self.end(); self.check_sizes(w)
    def check_sizes(self, w):
        bad = self.ev("""w => { const bad = []; for (const b of document.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.width && (r.width < 44 || r.height < 44 || r.left < 0 || r.right > w + 1 || b.scrollWidth > b.clientWidth + 1)) bad.push(b.textContent); }
          for (const e of document.querySelectorAll('button, p, span, small, b, em, h2')) if (e.getClientRects().length && !e.closest('.spot-mark, .stage') && parseFloat(getComputedStyle(e).fontSize) < 18) bad.push('작은 글자 ' + e.textContent); return bad; }""", w)
        self.assertEqual(bad, [], w)

    # ---- 결과와 다시 하기 ----
    def test_friend_again_edit(self):
        self.enter(); self.make("mice", "animal_friends", "normal", 45); self.tap_mouse(); first = self.ev("__state.config"); self.end()
        self.assertEqual(self.pg.text_content("#result-line"), "쥐 1마리를 잡았어!"); self.assertEqual(self.pg.text_content("#result-compare"), "")
        self.pg.click("#btn-friend"); self.playing()
        self.assertEqual((self.ev("__state.config"), self.score()), (first, 0)); self.assertGreater(self.ev("__state.session.durationMs - __state.session.clock.t"), 44000)
        self.end(); self.assertIn("앞 친구 100점", self.pg.text_content("#result-compare"))
        self.pg.click("#btn-again"); self.playing(); c = self.ev("__state.config")
        self.assertNotEqual(c["seed"], first["seed"]); self.assertEqual({**c, "seed": 0}, {**first, "seed": 0}); self.end()
        self.pg.click("#btn-edit"); self.assertEqual(self.pg.locator("#sentence .blank.filled").count(), 4); self.assertEqual(self.pg.locator("#sentence .blank em").count(), 0)
        self.pick("mice", "moonlight"); self.assertEqual(self.ev("[...document.querySelectorAll('#sentence .blank')].filter(b => b.querySelector('em')).map(b => b.dataset.slot)"), ["theme"])
        self.pg.click("#btn-make"); self.playing(); self.end(); self.assertEqual(self.pg.text_content("#result-compare"), "")
    def test_same_seed_same_game(self):
        self.enter(); out = []
        self.make("spot_difference", "moonlight", "normal", 30); out.append(self.ev(f"JSON.stringify([{D}.scene, {D}.diffs])")); self.end()
        self.pg.click("#btn-friend"); self.playing(); out.append(self.ev(f"JSON.stringify([{D}.scene, {D}.diffs])")); self.assertEqual(*out)
    def test_home_clears_everything(self):
        self.enter(); self.make("tower", "moonlight", "easy", 30)
        self.ev("window.old = __state.session"); self.pg.click("#btn-pause"); self.pg.click("#dialog >> text=처음으로")
        self.pg.click("text=아니요"); self.assertTrue(self.pg.is_visible("text=계속하기"))
        self.pg.click("#dialog >> text=처음으로"); self.pg.click("#dialog .btn:not(.primary)")
        self.assertEqual(self.ev("[old.closed, old.clock.running, __state.session, __state.config, document.getElementById('arena').children.length, __state.screen, Object.values(__state.sel).filter(Boolean).length]"),
                         [True, False, None, None, 0, "start", 0])
        self.enter(); self.assertEqual(self.pg.locator("#sentence .blank.filled").count(), 0)
    def test_home_during_prepare_never_starts_game(self):
        self.pg.route("**/api/make", lambda r: None); self.enter(); self.make("mice", "moonlight", "easy", 30, wait=False)
        self.pg.click("#btn-home"); time.sleep(3.5); self.assertEqual(self.ev("[__state.screen, __state.session]"), ["start", None])

    # ---- 그림 칸 ----
    def test_art_files_replace_and_broken_file_recovers(self):
        f = ROOT / "web/assets/mice/mouse_moonlight_idle.png"; 
        if f.exists(): self.skipTest("이미 넣은 그림이 있어 건너뜀")
        try:
            f.write_bytes(b"broken"); self.pg.reload(); self.enter(); self.make("mice", "moonlight", "easy", 30, wait=False)
            self.pg.wait_for_selector("#btn-retry:visible"); self.assertIsNone(self.ev("__state.session"))
            Image.new("RGBA", (64, 64), "red").save(f); self.pg.click("#btn-retry"); self.playing()
            self.assertIn("assets/mice/mouse_moonlight_idle.png", self.pg.locator(".mouse").first.get_attribute("src"))
        finally: f.unlink()
    def test_every_slot_has_placeholder(self):
        self.assertEqual(self.ev("""() => { const ids = new Set(ART_SLOTS.map(s => s.id)); const bad = []; ids.forEach(i => { if (i.startsWith("painted/")) return; try { Placeholder.svg(i); } catch (e) { bad.push(i); } });
          for (const g of Object.values(GAMES)) for (const t of Object.keys(SPOT_SCENES)) g.art(t).forEach(i => ids.has(i) || bad.push(i)); return bad; }"""), [])
    def test_opens_without_server(self):
        self.pg.goto((ROOT / "web/index.html").as_uri()); self.enter(); self.make("spot_difference", "colorful_festival", "easy", 30)
        self.pg.mouse.click(*self.spot_at(0, 0)); self.assertEqual(self.score(), 100)


if __name__ == "__main__":
    unittest.main()
