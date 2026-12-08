"""v1.6.0 장터 사진 업로드(Storage) E2E."""
import re
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

DIST = "/workspace/tile-job-app/dist"
PORT = 8085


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
EMAIL = f"img{STAMP}@gongjeongjob.test"
PW = "test1234!"
TITLE = f"E2E 그라인더 판매 {STAMP}"

errors = []
uploads = []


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
    raise RuntimeError("element not found")


def fill_visible(locator, text, timeout=8000):
    for i in range(locator.count()):
        el = locator.nth(i)
        try:
            if el.is_visible():
                el.fill(text, timeout=timeout)
                return True
        except Exception:
            continue
    raise RuntimeError("input not found")


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))
    page.on("request", lambda r: uploads.append(r.url) if "storage/v1/object" in r.url else None)
    page.on("dialog", lambda d: d.accept())
    page.goto(f"http://127.0.0.1:{PORT}/gongjeongjob/", wait_until="networkidle")
    page.wait_for_timeout(1200)

    page.get_by_label("이메일로 계속하기").first.click()
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(700)
    page.get_by_test_id("auth-name").fill("사진테스트")
    page.get_by_test_id("auth-phone").fill("01077778888")
    page.get_by_label("타일 공정").first.click()
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(500)
    page.get_by_text("전체 동의하기").click()
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(3500)

    page.get_by_role("tab", name=re.compile("커뮤니티")).click()
    page.wait_for_timeout(900)
    page.get_by_role("tab", name=re.compile("공구·자재 장터")).click()
    page.wait_for_timeout(900)
    page.get_by_label("장터에 물건 올리기").first.click()
    page.wait_for_timeout(1000)
    fill_visible(page.locator('input[placeholder*="그라인더"]'), TITLE)
    fill_visible(page.locator('input[placeholder="45,000"]'), "55000")
    fill_visible(page.locator('textarea[placeholder*="사용 기간"]'), "3개월 사용했습니다. 케이스 포함, 직거래 가능합니다.")

    with page.expect_file_chooser() as fc:
        page.get_by_test_id("market-pick-photo").click()
    fc.value.set_files("/workspace/tile-job-app/assets/icon.png")
    page.wait_for_timeout(1500)
    page.screenshot(path="/workspace/downloads/e2e-market-photo.png")
    click_visible(page.get_by_text(re.compile("장터에 올리기"), exact=False).last if False else page.get_by_text("장터에 올리기", exact=True))
    page.wait_for_timeout(3500)
    print("1. listing visible:", page.get_by_text(TITLE).count(), "| upload requests:", len(uploads))
    page.screenshot(path="/workspace/downloads/e2e-market-listed.png")

    page.reload(wait_until="networkidle")
    page.wait_for_timeout(2500)
    page.get_by_role("tab", name=re.compile("커뮤니티")).click()
    page.wait_for_timeout(700)
    page.get_by_role("tab", name=re.compile("공구·자재 장터")).click()
    page.wait_for_timeout(1500)
    print("2. listing persisted:", page.get_by_text(TITLE).count())
    if page.get_by_text(TITLE).count():
        page.get_by_text(TITLE).first.click()
        page.wait_for_timeout(1500)
        imgs = page.locator("img").count()
        print("3. detail images:", imgs)
        page.screenshot(path="/workspace/downloads/e2e-market-detail.png")

    print("CONSOLE_ERRORS:", errors)
    b.close()
