window.GAME_OPTIONS = {
  "contentVersion": "1.1.0-painted",
  "template": [
    ["정림사지를 배경으로 ", {"slot": "gameType"}, " 게임을 만들어줘."],
    [{"slot": "theme"}, " 테마로 꾸며줘."],
    ["난이도는 ", {"slot": "difficulty"}, "으로 해줘."],
    ["한 판은 ", {"slot": "durationSec"}, " 동안 진행해줘."]
  ],
  "slots": {
    "gameType": {"label": "게임 종류", "options": [
      {"key": "mice", "label": "쥐잡기"},
      {"key": "tower", "label": "탑 쌓기"},
      {"key": "spot_difference", "label": "틀린그림찾기"}
    ]},
    "theme": {"label": "테마", "options": [
      {"key": "animal_friends", "label": "동물 친구들"},
      {"key": "colorful_festival", "label": "알록달록 축제"},
      {"key": "moonlight", "label": "달빛 정림사지"}
    ]},
    "difficulty": {"label": "난이도", "options": [
      {"key": "easy", "label": "쉬움"},
      {"key": "normal", "label": "보통"},
      {"key": "hard", "label": "어려움"}
    ]},
    "durationSec": {"label": "시간", "options": [
      {"key": 30, "label": "30초"},
      {"key": 45, "label": "45초"},
      {"key": 60, "label": "60초"}
    ]}
  }
};
