"""서버 시험: py tests/test_server.py  (AI 대신 가짜 답을 넣어 검사한다. 비용 없음)"""
import itertools, sys, time, unittest
from pathlib import Path
from unittest import mock
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "server"))
import ai, server

KEYS = [[o["key"] for o in ai.OPTIONS["slots"][s]["options"]] for s in ai.SLOTS]
COMBOS = [dict(zip(ai.SLOTS, c)) for c in itertools.product(*KEYS)]
SEL = {"gameType": "spot_difference", "theme": "moonlight", "difficulty": "hard", "durationSec": 45}


class T(unittest.TestCase):
    def run_ai(self, fn, sel=SEL):
        with mock.patch.object(ai, "_client", object()), mock.patch.object(ai, "_ask", fn):
            return ai.make_settings(dict(sel))

    def test_81_sentences_share_one_template(self):
        shells = set()
        for c in COMBOS:
            lines = ai.sentence(c).split("\n")
            for line, tpl in zip(lines, ai.OPTIONS["template"]):
                before = "".join(p for p in tpl[:[isinstance(p, dict) for p in tpl].index(True)])
                slot = next(p["slot"] for p in tpl if isinstance(p, dict))
                word = next(o["label"] for o in ai.OPTIONS["slots"][slot]["options"] if o["key"] == c[slot])
                self.assertTrue(line.startswith(before + word))
            shells.add("\n".join(line.replace(next(o["label"] for o in ai.OPTIONS["slots"][s]["options"] if o["key"] == c[s]), "[]", 1)
                                 for line, s in zip(lines, ai.SLOTS)))
        self.assertEqual(len(COMBOS), 81)
        self.assertEqual(shells, {"정림사지를 배경으로 [] 게임을 만들어줘.\n[] 테마로 꾸며줘.\n난이도는 []으로 해줘.\n한 판은 [] 동안 진행해줘."})

    def test_ai_and_fallback_keep_all_81_choices(self):
        for c in COMBOS:
            self.assertEqual(self.run_ai(lambda _: dict(c), c), {"source": "ai", "settings": c})
            self.assertEqual(ai.make_settings(c), {"source": "selected", "settings": c})

    def test_bad_answers_fall_back(self):
        bad = [{}, None, "x", [], {**SEL, "difficulty": "easy"}, {**SEL, "theme": "space"}, {**SEL, "durationSec": "45"},
               {**SEL, "durationSec": 45.0}, {**SEL, "extra": 1}, {k: v for k, v in SEL.items() if k != "theme"}]
        for answer in bad:
            self.assertEqual(self.run_ai(lambda _: answer), {"source": "selected", "settings": SEL}, answer)

    def test_error_and_timeout_fall_back(self):
        def boom(_): raise RuntimeError
        self.assertEqual(self.run_ai(boom)["source"], "selected")
        t = time.perf_counter()
        self.assertEqual(self.run_ai(lambda _: time.sleep(4) or dict(SEL))["source"], "selected")
        self.assertLess(time.perf_counter() - t, 3)

    def test_selection_check(self):
        self.assertTrue(ai.is_valid(SEL))
        for x in [None, [], {}, {**SEL, "durationSec": True}, {**SEL, "gameType": ["mice"]}]:
            self.assertFalse(ai.is_valid(x))

    def test_stats_drop_unknown_fields(self):
        row = server.clean_stat({"event": "game_end", "name": "홍길동", "theme": "moonlight", "slot": "zzz"})
        self.assertEqual(set(row), {"time", "event", "theme"})
        self.assertIsNone(server.clean_stat({"event": "홍길동"}))


if __name__ == "__main__":
    unittest.main()
