import atexit
import json
import os
import re
import urllib.request

from playwright.sync_api import sync_playwright

BASE = "https://pcps9479.github.io/gongjeongjob/"
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)
cred = json.load(open("/workspace/v170-tmp/e2e-account.json"))

results = {}
console_errors = []
bad = []


def dump():
    print("RESULTS:", json.dumps(results, ensure_ascii=False, indent=2))
    print("CONSOLE_ERRORS:", console_errors[:10])
    print("BAD:", bad[:10])


atexit.register(dump)

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)

    resp = page.goto(BASE, wait_until="networkidle", timeout=90000)
    results["http_status"] = resp.status if resp else None
    page.wait_for_timeout(2000)
    results["title"] = page.title()

    # 로그인 (로컬 E2E 에서 만든 발주처 계정 — 서버에 저장된 값이 그대로 보이는지 확인)
    page.get_by_text("로그인", exact=True).first.click()
    page.wait_for_timeout(800)
    page.get_by_test_id("auth-email").fill(cred["email"])
    page.get_by_test_id("auth-password").fill(cred["password"])
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(6000)
    results["logged_in"] = page.get_by_text("현장 일감").count() > 0

    # 기술자 찾기 — 빈 날짜 배지 · 내 팀
    page.get_by_role("tab", name=re.compile("기술자 찾기")).first.click()
    page.wait_for_timeout(2500)
    results["date_badges"] = page.get_by_text(re.compile(r"(오늘|\d{1,2}/\d{1,2}) 가능")).count()
    results["team_label"] = page.get_by_text(re.compile(r"내 팀 \d+명")).first.inner_text()
    results["team_badge"] = page.get_by_text("내 팀", exact=True).count()
    page.screenshot(path=f"{OUT}/gongjeongjob-v170-live.png")
    page.wait_for_timeout(400)

    # 공수달력 — 역매칭 공개 일수 · 시공 사진 증빙
    page.get_by_role("tab", name=re.compile("공수달력")).first.click()
    page.wait_for_timeout(2500)
    results["reverse_badge"] = page.get_by_text(re.compile(r"\d일 공개")).first.inner_text()
    results["proof_badge"] = page.get_by_text(re.compile(r"증빙 \d+장")).count()
    page.screenshot(path=f"{OUT}/gongjeongjob-v170-calendar.png")

    # 증빙 크게 보기
    if results["proof_badge"]:
        page.get_by_text(re.compile(r"증빙 \d+장")).first.click()
        page.wait_for_timeout(1200)
        results["photo_viewer"] = page.get_by_text("시공 사진 증빙").count() > 0
        page.screenshot(path=f"{OUT}/gongjeongjob-v170-photo-viewer.png")
        page.get_by_label("사진 닫기").first.click()
        page.wait_for_timeout(700)

    # 내 팀 선공개 공고가 피드에 남아 있는지
    page.get_by_role("tab", name=re.compile("구인구직")).first.click()
    page.wait_for_timeout(800)
    page.get_by_role("tab", name=re.compile("^현장 일감")).first.click()
    page.wait_for_timeout(2000)
    results["team_first_job"] = page.get_by_text(cred["title"]).count() > 0
    results["team_first_badge"] = page.get_by_text("팀 선공개").count()

    browser.close()
