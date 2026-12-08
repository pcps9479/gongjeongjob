"""라이브(v1.7.0)에서 새 계정으로 3가지 기능을 실제로 눌러 보고 스크린샷을 남긴다.

- 빈 날짜 공개(역매칭) + 기술자 찾기 빈 날짜 배지
- 내 팀(⭐) 추가
- 공수 시공 사진 증빙(선택) 업로드 + 크게 보기
"""
import json
import os
import re
import time

from playwright.sync_api import sync_playwright

BASE = "https://pcps9479.github.io/gongjeongjob/"
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

STAMP = str(int(time.time()))[-6:]
EMAIL = f"live170{STAMP}@gongjeongjob.test"
PW = "test1234!"
results = {}
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)))

    resp = page.goto(BASE, wait_until="networkidle", timeout=90000)
    results["status"] = resp.status if resp else None

    page.get_by_label("발주처 · 현장소장 역할 선택").first.click()
    page.wait_for_timeout(400)
    page.get_by_test_id("auth-email-start").click()
    page.wait_for_timeout(500)
    page.get_by_test_id("auth-email").fill(EMAIL)
    page.get_by_test_id("auth-password").fill(PW)
    page.get_by_test_id("auth-submit").click()
    page.wait_for_timeout(900)
    page.get_by_test_id("auth-name").fill("현장소장")
    page.get_by_test_id("auth-phone").fill("01055556666")
    page.get_by_test_id("auth-business").fill("라이브테스트건설")
    page.get_by_text("다음", exact=True).last.click()
    page.wait_for_timeout(600)
    page.get_by_text("전체 동의하기").click()
    page.wait_for_timeout(300)
    page.get_by_test_id("auth-signup-complete").click()
    page.wait_for_timeout(5000)
    results["signed_up"] = page.get_by_text("현장 일감").count() > 0

    # 기술자 찾기 → ⭐ 내 팀
    page.get_by_role("tab", name=re.compile("기술자 찾기")).first.click()
    page.wait_for_timeout(2500)
    results["date_badges"] = page.get_by_text(re.compile(r"(오늘|\d{1,2}/\d{1,2}) 가능")).count()
    page.get_by_label(re.compile("내 팀 추가$")).first.click()
    page.wait_for_timeout(1500)
    results["team"] = page.get_by_text(re.compile(r"내 팀 \d+명")).first.inner_text()
    page.screenshot(path=f"{OUT}/gongjeongjob-v170-live.png")

    # 공수달력 → 빈 날짜 2일 공개 → 공수 + 사진
    page.get_by_role("tab", name=re.compile("공수달력")).first.click()
    page.wait_for_timeout(1500)
    slots = page.locator("[data-testid^='slot-']")
    slots.nth(0).click()
    page.wait_for_timeout(400)
    slots.nth(2).click()
    page.wait_for_timeout(1500)
    results["slots"] = page.get_by_text(re.compile(r"\d일 공개")).first.inner_text()

    page.get_by_text("공수 추가", exact=True).first.click()
    page.wait_for_timeout(800)
    page.get_by_placeholder("예) 송파 헬리오시티 화장실").fill("라이브 시공 사진 증빙 현장")
    with page.expect_file_chooser(timeout=8000) as fc:
        page.get_by_test_id("shift-photo-picker").click()
    fc.value.set_files("/workspace/v170-tmp/proof.png")
    page.wait_for_timeout(3500)
    page.get_by_text("공수 추가", exact=True).last.click()
    page.wait_for_timeout(3000)
    results["proof"] = page.get_by_text(re.compile(r"증빙 \d+장")).count()
    page.screenshot(path=f"{OUT}/gongjeongjob-v170-calendar.png")

    if results["proof"]:
        page.get_by_text(re.compile(r"증빙 \d+장")).first.click()
        page.wait_for_timeout(1500)
        page.screenshot(path=f"{OUT}/gongjeongjob-v170-photo-viewer.png")
        page.get_by_label("사진 닫기").first.click()
        page.wait_for_timeout(600)

    results["console_errors"] = errors[:5]
    json.dump({"email": EMAIL, "password": PW}, open("/workspace/v170-tmp/live-account.json", "w"))
    print("RESULTS:", json.dumps(results, ensure_ascii=False, indent=2))
    browser.close()
