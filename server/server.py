"""정림사지 게임 서버.

- web/ 폴더만 브라우저에 내보낸다(이 폴더의 설정과 API 키는 나가지 않는다).
- assets 폴더를 훑어 어떤 그림 칸이 채워졌는지 목록을 만든다.
- /api/make: 학생이 고른 네 값으로 문장을 만들어 AI에 보내고, 검사한 설정만 돌려준다.
  AI를 설정하지 않았거나 실패하면 고른 값을 그대로 돌려준다.

파이썬만 있으면 실행된다. AI를 쓸 때만 requirements.txt 설치가 필요하다.
"""
import argparse
import json
import os
import re
import sys
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
ASSETS = WEB / "assets"
EXTS = (".png", ".webp", ".jpg", ".jpeg")  # 같은 칸에 여러 개면 앞쪽이 우선


def load_env(path):
    """server/settings.env 의 NAME=값 줄을 환경 변수로 읽는다(이미 있는 값은 그대로)."""
    if path.exists():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            m = re.match(r"\s*([A-Z_]+)\s*=\s*(.*?)\s*$", line)
            if m and m[2]:
                os.environ.setdefault(m[1], m[2])


sys.path.insert(0, str(HERE))
import ai  # noqa: E402


def scan_assets():
    files = {}
    for p in sorted(ASSETS.rglob("*")):
        if p.suffix.lower() not in EXTS or not p.is_file():
            continue
        rel = p.relative_to(ASSETS)
        slot = rel.with_suffix("").as_posix()
        rank = EXTS.index(p.suffix.lower())
        if slot not in files or rank < files[slot][0]:
            files[slot] = (rank, f"{rel.as_posix()}?v={int(p.stat().st_mtime)}")
    return {k: v[1] for k, v in files.items()}


def manifest_js(live):
    data = {"live": live, "stats": live and os.environ.get("JEONGNIM_STATS") == "1", "files": scan_assets()}
    return "window.ART_MANIFEST = " + json.dumps(data, ensure_ascii=False) + ";\n"


def clean_stat(data):
    """통계에는 정해진 항목만 남긴다. 그 밖의 값은 버린다."""
    if not isinstance(data, dict):
        return None
    if data.get("event") not in ("start", "select", "ready", "game_start", "game_end", "edit"):
        return None
    row = {"time": time.strftime("%Y-%m-%d %H:%M:%S"), "event": data["event"]}
    if data.get("slot") in ai.SLOTS:
        row["slot"] = data["slot"]
    if data.get("source") in ("ai", "selected", "replay"):
        row["source"] = data["source"]
    for slot in ai.SLOTS:
        if ai.is_allowed(slot, data.get(slot)):
            row[slot] = data[slot]
    return row


class Handler(SimpleHTTPRequestHandler):
    stat_lock = threading.Lock()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def reply(self, status, body, ctype="application/json; charset=utf-8"):
        body = body.encode("utf-8")
        try:
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            pass  # 브라우저가 먼저 끊은 경우

    def do_GET(self):
        if self.path.split("?")[0] == "/assets/manifest.js":
            return self.reply(200, manifest_js(live=True), "text/javascript; charset=utf-8")
        return super().do_GET()

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 2000 or "application/json" not in self.headers.get("Content-Type", ""):
                raise ValueError
            data = json.loads(self.rfile.read(size))
        except ValueError:
            return self.reply(400, '{"error":"bad request"}')
        if self.path == "/api/make":
            if not ai.is_valid(data):
                return self.reply(400, '{"error":"invalid selection"}')
            return self.reply(200, json.dumps(ai.make_settings(data)))
        if self.path == "/api/stat" and os.environ.get("JEONGNIM_STATS") == "1":
            row = clean_stat(data)
            if row:
                with self.stat_lock, open(HERE / "stats.jsonl", "a", encoding="utf-8") as f:
                    f.write(json.dumps(row, ensure_ascii=False) + "\n")
            return self.reply(200, "{}")
        return self.reply(404, '{"error":"not found"}')

    def log_message(self, fmt, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False  # 윈도우에서 같은 포트를 두 번 여는 것을 막는다


def main():
    for out in (sys.stdout, sys.stderr):
        out.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8770)
    ap.add_argument("--host", default="127.0.0.1", help="같은 공유기의 태블릿에서 열려면 0.0.0.0")
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    load_env(HERE / "settings.env")
    url = f"http://127.0.0.1:{a.port}/"
    try:
        srv = Server((a.host, a.port), Handler)
    except OSError:
        print(f"이미 실행 중이거나 {a.port} 포트를 쓸 수 없습니다. 열려 있는 게임 창을 확인하세요: {url}")
        if not a.no_browser:
            webbrowser.open(url)
        return
    # 인터넷에 정적으로 올릴 때를 위해 그림 목록 파일도 최신으로 남긴다
    (ASSETS / "manifest.js").write_text(manifest_js(live=False), encoding="utf-8", newline="\n")
    print(f"게임 주소: {url}")
    print(f"그림 칸 확인: {url}art-slots.html")
    print("AI: " + ai.warm_up())
    print("끝내려면 이 창을 닫으세요.")
    if not a.no_browser:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
