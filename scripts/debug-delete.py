import os, re, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

DIST = "/workspace/tile-job-app/dist"; PORT = 8081
class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path.startswith("/gongjeongjob"):
            path = path[len("/gongjeongjob"):] or "/"
        return super().translate_path(path)
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(("127.0.0.1", PORT), partial(H, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()

STAMP = str(int(time.time()))[-6:]
EMAIL = f"del{STAMP}@gongjeongjob.test"
PW = "test1234!"
calls = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    page.on("request", lambda r: calls.append((r.method, r.url)) if "supabase.co" in r.url else None)
    page.on("console", lambda m: print("[console]", m.type, m.text[:200]) if "supabase" in m.text.lower() or m.type == "error" else None)
    page.on("dialog", lambda d: (print("[dialog]", d.message[:80]), d.accept()))
    page.goto(f"http://127.0.0.1:{PORT}/gongjeongjob/", wait_until="networkidle")
    page.wait_for_timeout(1200)
    page.get_by_label("이메일로 계속하기").first.click()
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(700)
    page.get_by_test_id("auth-name").fill("탈퇴테스트")
    page.get_by_test_id("auth-phone").fill("01099998888")
    page.get_by_label("타일 공정").first.click()
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(500)
    page.get_by_text("전체 동의하기").click()
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(3500)
    print("signed up:", page.get_by_text("현장 일감").count())
    page.get_by_role("tab", name=re.compile("내 정보")).click()
    page.wait_for_timeout(1500)
    for _ in range(8):
        page.mouse.wheel(0, 900); page.wait_for_timeout(200)
    row = page.get_by_text("회원탈퇴", exact=True).first
    print("row count:", page.get_by_text("회원탈퇴", exact=True).count())
    row.click(); page.wait_for_timeout(700)
    print("armed text:", page.get_by_text(re.compile("한 번 더 누르면 회원탈퇴")).count())
    page.get_by_text(re.compile("한 번 더 누르면 회원탈퇴")).first.click()
    page.wait_for_timeout(3000)
    print("auth screen:", page.get_by_text("공정별 현장 구인·구직").count())
    print("rpc calls:", [c for c in calls if "rpc" in c[1]])
    print("delete calls:", [c for c in calls if "delete" in c[1] or "logout" in c[1]])
    b.close()
