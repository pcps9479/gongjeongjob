"""v1.8.0 일소장 라이브 확인 + 스크린샷 (390x844)."""
import json
import os
import urllib.request

from playwright.sync_api import sync_playwright

BASE = "https://pcps9479.github.io/gongjeongjob/"
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

results = {}
console_errors = []
bad = []
failed = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    page.on("requestfailed", lambda r: failed.append((r.url, r.failure)))

    resp = page.goto(BASE, wait_until="networkidle", timeout=90000)
    results["http_status"] = resp.status if resp else None
    page.wait_for_timeout(2600)
    results["title"] = page.title()
    results["brand"] = page.get_by_text("일소장", exact=True).count() > 0
    results["search_placeholder"] = page.get_by_test_id("feed-search").count() > 0
    results["login_wall_blocked"] = page.get_by_text("어떤 역할로 시작할까요?").count() > 0
    results["home_feed"] = page.get_by_text("현장 일감").count() > 0
    results["fab_visible"] = page.get_by_test_id("fab-compose").count() > 0

    # 색상 확인 — FAB(오렌지), 배경(크림), 카드(화이트)
    results["colors"] = page.evaluate(
        """() => {
          const fab = document.querySelector('[data-testid="fab-compose"]');
          return {
            body: getComputedStyle(document.body).backgroundColor,
            fab: fab ? getComputedStyle(fab).backgroundColor : null,
          };
        }"""
    )

    page.screenshot(path=f"{OUT}/ilsojang-v180-home.png")
    page.wait_for_timeout(400)
    try:
        from PIL import Image
        im = Image.open(f"{OUT}/ilsojang-v180-home.png").convert("RGB")
        w, h = im.size
        results["pixel_bg_margin"] = im.getpixel((3, int(h * 0.18)))
        results["pixel_card"] = im.getpixel((int(w * 0.5), int(h * 0.52)))
        results["pixel_fab"] = im.getpixel((int(w * 0.83), int(h * 0.905)))
    except Exception as exc:  # noqa: BLE001
        results["pixel_err"] = str(exc)

    # 보호 동작 1: 일감 올리기 FAB → 로그인 모달
    page.get_by_test_id("fab-compose").click()
    page.wait_for_timeout(1000)
    results["login_sheet"] = page.get_by_test_id("login-sheet").count() > 0
    results["login_notice"] = (page.get_by_test_id("login-notice").inner_text() or "").strip() if page.get_by_test_id("login-notice").count() else None
    page.screenshot(path=f"{OUT}/ilsojang-v180-login-gate.png")
    page.wait_for_timeout(400)

    # 닫고 공고 상세 → 연락처 보기·지원하기
    page.get_by_test_id("login-close").first.click()
    page.wait_for_timeout(700)
    results["sheet_closed"] = page.get_by_test_id("login-sheet").count() == 0
    cards = page.get_by_role("button", name="타일 공고")
    if cards.count():
        cards.first.click()
        page.wait_for_timeout(900)
        results["detail_open"] = page.get_by_text("원터치 지원하기").count() > 0
        results["contact_btn"] = page.get_by_test_id("job-view-contact").count() > 0
        page.get_by_test_id("job-view-contact").first.click()
        page.wait_for_timeout(800)
        results["contact_login_notice"] = (page.get_by_test_id("login-notice").inner_text() or "").strip() if page.get_by_test_id("login-notice").count() else None
        page.screenshot(path=f"{OUT}/../tmp/ilsojang-v180-contact-gate.png")
        page.get_by_test_id("login-close").first.click()
        page.wait_for_timeout(600)
        page.mouse.click(195, 12)
        page.wait_for_timeout(700)

    # 기술자 찾기 → 섭외 요청 로그인 모달
    page.get_by_role("tab", name="기술자 찾기").first.click()
    page.wait_for_timeout(900)
    results["workers"] = page.get_by_text("구직 자기소개 올리기").count() > 0
    page.get_by_text("섭외 요청", exact=True).first.click()
    page.wait_for_timeout(800)
    results["scout_login_notice"] = (page.get_by_test_id("login-notice").inner_text() or "").strip() if page.get_by_test_id("login-notice").count() else None
    page.get_by_test_id("login-close").first.click()
    page.wait_for_timeout(500)

    # 탭 투어
    page.get_by_role("tab", name="커뮤니티·장터").first.click()
    page.wait_for_timeout(800)
    results["community_ok"] = page.get_by_text("커뮤니티").count() > 0
    page.get_by_role("tab", name="공수달력").first.click()
    page.wait_for_timeout(800)
    page.screenshot(path=f"{OUT}/../tmp/ilsojang-v180-calendar.png")
    page.get_by_role("tab", name="내 정보").first.click()
    page.wait_for_timeout(800)
    results["profile_version"] = page.get_by_text("v1.8.0").count() > 0
    page.screenshot(path=f"{OUT}/../tmp/ilsojang-v180-profile.png")

    print(json.dumps(results, ensure_ascii=False, indent=2))
    print("CONSOLE_ERRORS:", console_errors[:10])
    print("BAD:", bad[:10])
    print("FAILED:", failed[:10])
    browser.close()
