import re
from playwright.sync_api import sync_playwright

URL = "https://pcps9479.github.io/gongjeongjob/"
OUT = "/workspace/downloads"

console_errors, bad = [], []
with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    page.goto(URL, wait_until="networkidle", timeout=90000)
    page.get_by_text("로그인 없이 둘러보기").first.wait_for(timeout=40000)
    page.wait_for_timeout(800)
    page.get_by_text("로그인 없이 둘러보기").first.click()
    page.get_by_text("현장 일감").first.wait_for(timeout=20000)
    page.wait_for_timeout(3500)
    seed_job = page.get_by_text("하남 미사 아파트 욕실 타일 2건 시공").count()
    page.screenshot(path=f"{OUT}/gongjeongjob-v160-live.png")
    print("seed job from supabase:", seed_job)

    page.get_by_role("tab", name=re.compile("커뮤니티")).click()
    page.wait_for_timeout(1500)
    page.screenshot(path=f"{OUT}/gongjeongjob-v160-live-community.png")
    print("community posts:", page.get_by_text("욕실 바닥 구배 잡는 순서 정리해봤습니다").count())

    page.get_by_role("tab", name=re.compile("공수달력")).click()
    page.wait_for_timeout(1200)
    page.screenshot(path=f"{OUT}/gongjeongjob-v160-live-calendar.png")

    print("TITLE:", page.title())
    print("CONSOLE_ERRORS:", console_errors)
    print("BAD_RESPONSES:", bad)
    browser.close()
