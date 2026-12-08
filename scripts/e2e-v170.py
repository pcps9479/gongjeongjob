import atexit
import json
import os
import re
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

DIST = "/workspace/tile-job-app/dist"
PORT = 8081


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
STAMP = str(int(time.time()))[-6:]
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

EMAIL = f"v170{STAMP}@gongjeongjob.test"
PW = "test1234!"
NAME = "발주테스트"
PHONE = "01098765432"
BIZ = "테스트건설"
TITLE = f"역매칭 E2E 타일 현장 {STAMP}"

console_errors = []
bad_responses = []
results = {}


def dump_results():
    print("RESULTS:", json.dumps(results, ensure_ascii=False, indent=2))
    print("CONSOLE_ERRORS:", console_errors[:10])
    print("BAD_RESPONSES:", [b for b in bad_responses if "supabase" not in b[2]][:10])
    print("SUPABASE_ERRORS:", [b for b in bad_responses if "supabase" in b[2]][:12])


atexit.register(dump_results)

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad_responses.append((r.status, r.request.method, r.url)) if r.status >= 400 else None)

    def shot(name):
        page.screenshot(path=f"{OUT}/e2e-v170-{name}.png")

    page.goto(BASE, wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(1200)
    shot("01-auth")

    # 발주처 회원가입 (역할 선택은 첫 화면에서)
    page.get_by_label("발주처 · 현장소장 역할 선택").first.click()
    page.wait_for_timeout(400)
    page.get_by_test_id("auth-email-start").click()
    page.wait_for_timeout(500)
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(900)
    page.get_by_test_id("auth-name").fill(NAME)
    page.get_by_test_id("auth-phone").fill(PHONE)
    page.get_by_test_id("auth-business").fill(BIZ)
    page.wait_for_timeout(200)
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(600)
    page.get_by_text("전체 동의하기").click()
    page.wait_for_timeout(300)
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(4500)
    results["signed_up"] = page.get_by_text("현장 일감").count() > 0
    shot("02-jobs-feed")

    # ── 기술자 찾기: 빈 날짜 배지 · 필터 · 내 팀 ──
    page.get_by_role("tab", name=re.compile("기술자 찾기")).click()
    page.wait_for_timeout(1500)
    results["date_badges"] = page.get_by_text(re.compile(r"(오늘|\d{1,2}/\d{1,2}) 가능")).count()
    results["team_entry"] = page.get_by_test_id("my-team-entry").count()
    shot("03-workers")

    before = page.get_by_text(re.compile(r"기술자 \d+명")).first.inner_text()
    page.get_by_test_id("filter-available").click()
    page.wait_for_timeout(700)
    after = page.get_by_text(re.compile(r"기술자 \d+명")).first.inner_text()
    results["available_filter_before"] = before
    results["available_filter_after"] = after
    results["available_cards"] = page.get_by_text("빈 날짜", exact=True).count()
    results["available_pill_state"] = page.get_by_test_id("filter-available").get_attribute("aria-checked")
    shot("04-workers-available-only")
    page.get_by_test_id("filter-available").click()
    page.wait_for_timeout(500)

    # ⭐ 내 팀 추가 (첫 카드)
    star = page.get_by_label(re.compile("내 팀 추가$")).first
    star.click()
    page.wait_for_timeout(1200)
    results["team_after_add"] = page.get_by_text(re.compile(r"내 팀 \d+명")).first.inner_text()
    shot("05-team-added")

    # 내 팀 시트 → 섭외 요청
    page.get_by_test_id("my-team-entry").click()
    page.wait_for_timeout(800)
    results["team_sheet_visible"] = page.get_by_text(re.compile(r"내 팀 \d+명")).count() > 0
    shot("06-team-sheet")
    req = page.get_by_label(re.compile("섭외 요청$")).first
    req.click()
    page.wait_for_timeout(1200)
    results["scout_sent"] = page.get_by_text("요청함").count() > 0
    shot("07-team-scout-sent")
    page.get_by_label("닫기").first.click(force=True)
    page.wait_for_timeout(600)

    # ── 공수달력: 역매칭 토글 ──
    page.get_by_role("tab", name=re.compile("공수달력")).click()
    page.wait_for_timeout(1200)
    results["reverse_card"] = page.get_by_test_id("reverse-match").count()
    shot("08-calendar")
    slots = page.locator("[data-testid^='slot-']")
    results["slot_chips"] = slots.count()
    slots.nth(0).click()
    page.wait_for_timeout(500)
    slots.nth(2).click()
    page.wait_for_timeout(1200)
    results["reverse_badge"] = page.get_by_text(re.compile(r"\d일 공개")).first.inner_text()
    shot("09-calendar-slots-on")

    # ── 공수 추가 + 시공 사진 증빙(선택) ──
    page.get_by_text("공수 추가", exact=True).first.click()
    page.wait_for_timeout(800)
    page.get_by_placeholder("예) 송파 헬리오시티 화장실").fill(f"역매칭 테스트 현장 {STAMP}")
    shot("10-shift-sheet")
    try:
        with page.expect_file_chooser(timeout=6000) as fc:
            page.get_by_test_id("shift-photo-picker").click()
        fc.value.set_files("/workspace/v170-tmp/proof.png")
        page.wait_for_timeout(3500)
        results["photo_picked"] = True
    except Exception as exc:
        results["photo_picked"] = f"failed: {exc}"
    shot("11-shift-photo")
    page.get_by_text("공수 추가", exact=True).last.click()
    page.wait_for_timeout(3000)
    results["proof_badge"] = page.get_by_text(re.compile(r"증빙 \d+장")).count()
    shot("12-proof-badge")

    # ── 팀 선공개 공고 등록 ──
    page.get_by_role("tab", name=re.compile("구인구직")).first.click()
    page.wait_for_timeout(600)
    page.get_by_role("tab", name=re.compile("^현장 일감")).first.click()
    page.wait_for_timeout(800)
    page.get_by_test_id("fab-compose").click()
    page.wait_for_timeout(700)
    page.get_by_test_id("compose-job").click()
    page.wait_for_timeout(900)
    page.get_by_placeholder("예) 송파 헬리오시티 84㎡ 화장실 2실").fill(TITLE)
    amount = page.get_by_placeholder("예) 330000")
    if amount.count() == 0:
        amount = page.locator("input[inputmode='numeric']").first
    amount.fill("350000")
    page.wait_for_timeout(300)
    for _ in range(9):
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(150)
    page.wait_for_timeout(500)
    shot("13-post-before-team")
    page.get_by_test_id("team-first-toggle").scroll_into_view_if_needed()
    page.get_by_test_id("team-first-toggle").click()
    page.wait_for_timeout(600)
    results["team_flow_steps"] = page.get_by_text("① 팀원에게 공고 알림이 먼저 갑니다").count()
    shot("14-post-team-first-on")
    submit = page.get_by_text("타일 공고 등록하기", exact=True).last
    submit.scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    submit.click()
    page.wait_for_timeout(3500)
    page.get_by_role("tab", name=re.compile("^현장 일감")).first.click()
    page.wait_for_timeout(1200)
    results["team_badge_in_feed"] = page.get_by_text("팀 선공개").count()
    results["job_created"] = page.get_by_text(TITLE).count()
    shot("15-feed-team-first")

    # 새로고침 후 서버 저장 유지 확인
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(3500)
    page.get_by_role("tab", name=re.compile("공수달력")).click()
    page.wait_for_timeout(2000)
    results["reverse_after_reload"] = page.get_by_text(re.compile(r"\d일 공개")).first.inner_text()
    results["proof_after_reload"] = page.get_by_text(re.compile(r"증빙 \d+장")).count()
    shot("16-calendar-reload")
    page.get_by_role("tab", name=re.compile("구인구직")).first.click()
    page.wait_for_timeout(600)
    page.get_by_role("tab", name=re.compile("기술자 찾기")).first.click()
    page.wait_for_timeout(2000)
    results["team_after_reload"] = page.get_by_text(re.compile(r"내 팀 \d+명")).first.inner_text()
    shot("17-workers-reload")

    json.dump({"email": EMAIL, "password": PW, "title": TITLE, "stamp": STAMP}, open("/workspace/v170-tmp/e2e-account.json", "w"))
    print("ACCOUNT:", EMAIL)

    browser.close()
