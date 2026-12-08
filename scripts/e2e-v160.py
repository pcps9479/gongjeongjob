import os
import re
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

DIST = "/workspace/tile-job-app/dist"
PORT = 8080


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path.startswith("/gongjeongjob"):
            path = path[len("/gongjeongjob"):] or "/"
        return super().translate_path(path)

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=DIST))
threading.Thread(target=server.serve_forever, daemon=True).start()

BASE = os.environ.get("BASE_URL", f"http://127.0.0.1:{PORT}/gongjeongjob/")
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

STAMP = str(int(time.time()))[-6:]
EMAIL = f"e2e{STAMP}@gongjeongjob.test"
PW = "test1234!"
NAME = "테스트기공"
PHONE = "01012345678"
POST_TITLE = f"E2E 타일 현장 질문 {STAMP}"
POST_BODY = "자동화 테스트로 작성한 글입니다. DB 저장 여부를 확인합니다."

console_errors = []
bad_responses = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad_responses.append((r.status, r.request.method, r.url)) if r.status >= 400 else None)

    def shot(name):
        page.screenshot(path=f"{OUT}/e2e-{name}.png")

    page.goto(BASE, wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(1500)
    print("1. landing:", page.get_by_text("공정별 현장 구인·구직").count(), page.title())
    shot("01-auth")

    # 이메일 회원가입
    page.get_by_label("이메일로 계속하기").first.click()
    page.wait_for_timeout(600)
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(800)
    page.get_by_test_id("auth-name").fill(NAME)
    page.get_by_test_id("auth-phone").fill(PHONE)
    page.get_by_label("타일 공정").first.click()
    page.wait_for_timeout(300)
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(600)
    page.get_by_text("전체 동의하기").click()
    page.wait_for_timeout(300)
    shot("02-terms")
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(4000)
    print("2. after signup, jobs tab:", page.get_by_text("현장 일감").count())
    shot("03-feed-after-signup")

    # Supabase 시드 공고가 실제로 보이는지
    has_seed = page.get_by_text("하남 미사 아파트 욕실 타일 2건 시공").count()
    print("3. seed job visible:", has_seed)
    assert has_seed > 0, "시드 공고가 피드에 보이지 않습니다"

    # 커뮤니티 글 작성
    page.get_by_role("tab", name=re.compile("커뮤니티")).click()
    page.wait_for_timeout(800)
    page.get_by_label("커뮤니티 글쓰기").first.click()
    page.wait_for_timeout(700)
    page.get_by_placeholder("예) 600×1200 포세린 벽체 혼자 붙이는 팁 있을까요?").fill(POST_TITLE)
    page.get_by_placeholder(re.compile("현장 상황과 궁금한 점")).fill(POST_BODY)
    page.get_by_text("커뮤니티에 올리기").first.click()
    page.wait_for_timeout(2500)
    created = page.get_by_text(POST_TITLE).count()
    print("4. post created in list:", created)
    shot("04-community-post")

    # 새로고침 후 DB 유지 확인
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(2500)
    page.get_by_role("tab", name=re.compile("커뮤니티")).click()
    page.wait_for_timeout(2000)
    persisted = page.get_by_text(POST_TITLE).count()
    print("5. post persisted after reload:", persisted)
    shot("05-after-reload")

    # 신고 + 차단
    REPORT_TITLE = "철거 현장 폐기물 처리 순서 공유합니다"
    if page.get_by_text(REPORT_TITLE).count():
        page.get_by_label(f"{REPORT_TITLE} 신고·차단").first.click()
        page.wait_for_timeout(800)
        page.get_by_label("신고 사유 스팸·광고").first.click()
        page.wait_for_timeout(200)
        shot("06-report-sheet")
        page.get_by_text("신고 접수하기").first.click()
        page.wait_for_timeout(1800)
        print("6. reported post")

        page.get_by_label(f"{REPORT_TITLE} 신고·차단").first.click()
        page.wait_for_timeout(900)
        page.get_by_role("button", name=re.compile("차단하기")).first.click()
        page.wait_for_timeout(2200)
        hidden = page.get_by_text(REPORT_TITLE).count()
        print("7. blocked author post hidden:", hidden == 0)
        shot("07-after-block")
    else:
        print("6-7. report target post not found")

    # 내 정보 → 차단 목록 / 약관 / 회원탈퇴
    page.get_by_role("tab", name=re.compile("내 정보")).click()
    page.wait_for_timeout(1200)
    shot("08-profile")
    for _ in range(6):
        page.mouse.wheel(0, 900)
        page.wait_for_timeout(300)
    shot("09-profile-bottom")

    page.on("dialog", lambda d: d.accept())
    del_btn = page.get_by_text("회원탈퇴", exact=True).first
    del_btn.click()
    page.wait_for_timeout(600)
    page.get_by_text(re.compile("한 번 더 누르면 회원탈퇴")).first.click()
    page.wait_for_timeout(4000)
    back_to_auth = page.get_by_text("공정별 현장 구인·구직").count()
    print("8. back to auth after delete:", back_to_auth)
    shot("10-after-delete")

    print("CONSOLE_ERRORS:", console_errors[:10])
    print("BAD_RESPONSES:", [b for b in bad_responses if "supabase" not in b[2]][:10])
    print("SUPABASE_ERRORS:", [b for b in bad_responses if "supabase" in b[2]][:10])
    browser.close()
