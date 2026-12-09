"""문장 → 설정. 선택지와 문장 틀은 web/js/options.js 하나만 본다."""
import json
import os
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

_text = (Path(__file__).resolve().parent.parent / "web" / "js" / "options.js").read_text(encoding="utf-8")
OPTIONS = json.loads(_text[_text.index("{"): _text.rindex("}") + 1])
SLOTS = ("gameType", "theme", "difficulty", "durationSec")
TIME_LIMIT = 2.7  # 화면 쪽 제한 3초 안에 대신할 답까지 보내기 위한 여유

_client = None
_pool = ThreadPoolExecutor(max_workers=4)
_free = threading.Semaphore(4)


def _choices(slot):
    return OPTIONS["slots"][slot]["options"]


def is_allowed(slot, value):
    # bool 은 int 로도 취급되므로 자료형까지 똑같아야 한다
    return any(type(o["key"]) is type(value) and o["key"] == value for o in _choices(slot))


def is_valid(data):
    return isinstance(data, dict) and set(data) == set(SLOTS) and all(is_allowed(s, data[s]) for s in SLOTS)


def sentence(sel):
    label = {s: next(o["label"] for o in _choices(s) if o["key"] == sel[s]) for s in SLOTS}
    return "\n".join("".join(p if isinstance(p, str) else label[p["slot"]] for p in line) for line in OPTIONS["template"])


def warm_up():
    """AI 준비 상태를 확인한다. 준비가 안 되어도 게임은 고른 설정으로 그대로 동작한다."""
    global _client
    _client = None
    model = os.environ.get("JEONGNIM_AI_MODEL")
    if not model:
        return "쓰지 않음 (고른 설정으로 바로 준비)"
    try:
        import anthropic
        _client = anthropic.Anthropic(timeout=TIME_LIMIT, max_retries=0)
    except ImportError:
        return "anthropic 패키지가 없어 쓰지 않음 (README의 AI 연결 참고)"
    except Exception as e:  # 인증 정보 없음 등
        return f"연결 준비 실패, 쓰지 않음 ({type(e).__name__})"
    return f"사용 ({model})"


def _schema():
    return {
        "type": "object",
        "properties": {s: {"type": "integer" if s == "durationSec" else "string",
                           "enum": [o["key"] for o in _choices(s)]} for s in SLOTS},
        "required": list(SLOTS),
        "additionalProperties": False,
    }


def _system():
    lines = ["학생이 완성한 문장을 읽고 게임 설정 네 개를 고른다. 아래 허용 값만 쓴다."]
    for s in SLOTS:
        lines.append(f"{s}: " + ", ".join(f"{o['label']} = {o['key']}" for o in _choices(s)))
    return "\n".join(lines)


def _ask(text):
    output = {"format": {"type": "json_schema", "schema": _schema()}}
    effort = os.environ.get("JEONGNIM_AI_EFFORT", "low")
    if effort != "none":
        output["effort"] = effort
    res = _client.messages.create(
        model=os.environ["JEONGNIM_AI_MODEL"], max_tokens=1024, system=_system(),
        messages=[{"role": "user", "content": text}], output_config=output)
    if res.stop_reason != "end_turn":
        raise ValueError(f"stop_reason={res.stop_reason}")
    return json.loads(next(b.text for b in res.content if b.type == "text"))


def make_settings(sel):
    """sel 은 이미 검사된 선택. 돌려주는 설정은 언제나 학생이 고른 값과 같다."""
    fallback = {"source": "selected", "settings": sel}
    if _client is None or not _free.acquire(blocking=False):
        return fallback
    job = _pool.submit(_ask, sentence(sel))
    job.add_done_callback(lambda _: _free.release())
    try:
        answer = job.result(timeout=TIME_LIMIT)
        if is_valid(answer) and answer == sel:
            return {"source": "ai", "settings": answer}
        print("AI 답이 선택과 달라 고른 설정을 사용", file=sys.stderr)
    except Exception as e:  # 시간 초과, 연결 실패, 형식 오류 모두 같은 방법으로 이어 간다
        print(f"AI 실패로 고른 설정을 사용 ({type(e).__name__})", file=sys.stderr)
    return fallback
