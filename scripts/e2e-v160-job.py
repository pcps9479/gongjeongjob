"""v1.6.0 공고 등록 E2E — Supabase 저장과 새로고침 후 유지 확인."""
import re
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

DIST = "/workspace/tile-job-app/dist"
PORT = 8082


class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path.startswith("/gongjeongjob"):
            path = path[len("/gongjeongjob"):] or "/"
        return super().translate_path(path)

    def log_message(self, *a):
        pass


srv = ThreadingHTTPServer(("127.0.0.1", PORT), partial(H, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()

STAMP = str(int(time.time()))[-6:]
EMAIL = f"job{STAMP}@gongjeongjob.test"
PW = "test1234!"
TITLE = f"E2E 성수동 화장실 타일 공고 {STAMP}"

def click_visible(locator, timeout=8000):
    for i in range(locator.count()):
        el = locator.nth(i)
        try:
            if el.is_visible():
                el.scroll_into_view_if_needed(timeout=timeout)
                el.click(timeout=timeout)
                return True
        except Exception:
            continue
    raise RuntimeError("visible element not found")


def fill_visible(locator, text, timeout=8000):
    for i in range(locator.count()):
        el = locator.nth(i)
        try:
            if el.is_visible():
                el.fill(text, timeout=timeout)
                return True
        except Exception:
            continue
    raise RuntimeError("visible input not found")


errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))
    page.on("dialog", lambda d: d.accept())
    page.goto(f"http://127.0.0.1:{PORT}/gongjeongjob/", wait_until="networkidle")
    page.wait_for_timeout(1200)

    # 가입
    page.get_by_label("이메일로 계속하기").first.click()
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(700)
    page.get_by_test_id("auth-name").fill("공고테스트")
    page.get_by_test_id("auth-phone").fill("01055556666")
    page.get_by_label("타일 공정").first.click()
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(500)
    page.get_by_text("전체 동의하기").click()
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(3500)

    # 공고 등록 (FAB → 현장 공고 올리기)
    page.get_by_test_id("fab-compose").click()
    page.wait_for_timeout(700)
    page.get_by_test_id("compose-job").click()
    page.wait_for_timeout(1500)
    page.screenshot(path="/workspace/downloads/e2e-debug-compose.png")
    print("compose screen text:", page.get_by_text("현장 공고 올리기").count(), page.get_by_text("현장명 / 공고 제목").count())
    fill_visible(page.locator('input[placeholder*="헬리오시티"]'), TITLE)
    print("A. title ok")
    page.locator('[aria-label="증가"]').first.click(timeout=8000)  # 기공 1명
    page.wait_for_timeout(300)
    print("B. role ok")
    fill_visible(page.locator('input[placeholder="320000"]'), "300000")
    print("C. amount ok")
    print("chips 졸리컷:", page.get_by_text("졸리컷", exact=True).count())
    click_visible(page.get_by_text("졸리컷", exact=True))
    page.wait_for_timeout(200)
    print("D. worktype ok")
    click_visible(page.get_by_text("600×600 포세린", exact=True))
    page.wait_for_timeout(300)
    print("E. spec ok")
    page.screenshot(path="/workspace/downloads/e2e-job-form.png")
    try:
        page.get_by_role("button", name=re.compile("타일 공고 등록하기")).first.click(timeout=6000)
    except Exception:
        box = page.get_by_text("타일 공고 등록하기").last.bounding_box()
        print("fallback box:", box)
        page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.wait_for_timeout(2500)
    print("toast:", page.get_by_text(re.compile("공고를 등록했어요")).count(), page.get_by_text(re.compile("필수 항목")).count())
    errs = page.locator('text=/입력해 주세요|선택해 주세요/')
    print("form errors:", [errs.nth(i).inner_text() for i in range(min(errs.count(), 6))])
    print("1. toast/feed:", page.get_by_text(TITLE).count())
    page.screenshot(path="/workspace/downloads/e2e-job-created.png")

    page.reload(wait_until="networkidle")
    page.wait_for_timeout(3000)
    persisted = page.get_by_text(TITLE).count()
    print("2. job persisted after reload:", persisted)
    page.screenshot(path="/workspace/downloads/e2e-job-persisted.png")

    # 로그아웃 → 이메일 재로그인
    page.get_by_role("tab", name=re.compile("내 정보")).click()
    page.wait_for_timeout(1200)
    for _ in range(8):
        page.mouse.wheel(0, 900)
        page.wait_for_timeout(200)
    page.get_by_text("로그아웃", exact=True).first.click()
    page.wait_for_timeout(600)
    page.get_by_text(re.compile("한 번 더 누르면 로그아웃")).first.click()
    page.wait_for_timeout(2500)
    print("3. back to auth:", page.get_by_text("공정별 현장 구인·구직").count())

    page.get_by_label("이메일로 계속하기").first.click()
    page.wait_for_timeout(600)
    page.get_by_text("로그인", exact=True).last.click()
    page.wait_for_timeout(400)
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(4000)
    print("4. relogin feed:", page.get_by_text("현장 일감").count(), "my job:", page.get_by_text(TITLE).count())
    page.screenshot(path="/workspace/downloads/e2e-relogin.png")

    # 정리: 회원탈퇴 (공고도 cascade 삭제)
    page.get_by_role("tab", name=re.compile("내 정보")).click()
    page.wait_for_timeout(1200)
    for _ in range(8):
        page.mouse.wheel(0, 900)
        page.wait_for_timeout(200)
    page.get_by_text("회원탈퇴", exact=True).first.click()
    page.wait_for_timeout(600)
    page.get_by_text(re.compile("한 번 더 누르면 회원탈퇴")).first.click()
    page.wait_for_timeout(3500)
    print("5. after delete, auth:", page.get_by_text("공정별 현장 구인·구직").count())
    print("CONSOLE_ERRORS:", errors)
    b.close()
