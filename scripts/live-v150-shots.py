import os
from playwright.sync_api import sync_playwright

URL = "https://pcps9479.github.io/gongjeongjob/"
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)

console_errors, bad = [], []
with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append("PAGEERROR: " + str(e)))
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    page.goto(URL, wait_until="networkidle", timeout=60000)
    page.get_by_text("로그인 없이 둘러보기").first.wait_for(timeout=30000)
    page.wait_for_timeout(600)
    page.get_by_text("로그인 없이 둘러보기").first.click()
    page.get_by_text("현장 일감").first.wait_for(timeout=20000)
    page.wait_for_timeout(3200)
    assert page.get_by_role("tab", name="커뮤니티·장터").count() == 1
    page.screenshot(path=f"{OUT}/gongjeongjob-v150-jobs.png")
    print("jobs screenshot ok")

    page.get_by_role("tab", name="커뮤니티·장터").click()
    page.wait_for_timeout(800)
    page.get_by_role("tab", name="공구·자재 장터").click()
    page.wait_for_timeout(900)
    page.screenshot(path=f"{OUT}/gongjeongjob-v150-market.png")
    print("market screenshot ok")
    print("TITLE:", page.title())
    print("CONSOLE_ERRORS:", console_errors)
    print("BAD_RESPONSES:", bad)
    browser.close()
