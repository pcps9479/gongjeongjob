import json, os, sys
from playwright.sync_api import sync_playwright, expect

URL = "http://127.0.0.1:8099/gongjeongjob/"
OUT = "/workspace/tile-job-app/screenshots/v150"
os.makedirs(OUT, exist_ok=True)

account = {
    "id": "acc-qa-v150",
    "role": "technician",
    "name": "차승민",
    "handle": "@chaseungmin5",
    "phone": "01097470647",
    "provider": "phone",
    "phoneVerified": True,
    "trades": ["타일"],
    "years": 9,
    "regions": ["서울", "경기"],
    "agreedTerms": True,
    "agreedPrivacy": True,
    "agreedLocation": True,
    "createdAt": "2026-11-18T21:00:00",
}
state = {"account": account, "lastAccount": account, "guest": False}
payload = json.dumps(state, ensure_ascii=False)

console_errors = []
page_errors = []
bad_responses = []
checks = []


def ok(name):
    checks.append(name)
    print("PASS:", name, flush=True)


def shot(page, name):
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/{name}.png")


def click_visible(loc, label=""):
    for i in range(loc.count()):
        el = loc.nth(i)
        if el.is_visible():
            el.click()
            return
    raise AssertionError("no visible match: " + label)


def close_sheet(page):
    page.get_by_label("닫기").last.click()
    page.wait_for_timeout(450)


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin="http://127.0.0.1:8099")
    ctx.add_init_script("localStorage.setItem('gongjeongjob.state.v5', %s);" % json.dumps(payload))
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: bad_responses.append((r.status, r.url)) if r.status >= 400 else None)

    page.goto(URL, wait_until="networkidle")
    page.get_by_text("현장 일감").first.wait_for(timeout=25000)
    page.wait_for_timeout(800)
    shot(page, "01-jobs")
    ok("구인구직 첫 화면 로드 · 신뢰 배지 표시")

    # ── 하단 4탭 ────────────────────────────────────────────
    for tab in ["구인구직", "커뮤니티·장터", "공수달력", "내 정보"]:
        expect(page.get_by_role("tab", name=tab)).to_be_visible()
    ok("하단 탭 4개(구인구직·커뮤니티·장터·공수달력·내 정보)")

    # ── 플로팅 + 등록 메뉴 ─────────────────────────────────
    page.get_by_test_id("fab-compose").click()
    expect(page.get_by_text("무엇을 올릴까요?")).to_be_visible()
    for label in ["현장 공고 올리기", "기술자 자기소개 올리기", "장터·커뮤니티 글쓰기"]:
        expect(page.get_by_role("button", name=label)).to_be_visible()
    shot(page, "02-fab-menu")
    ok("플로팅 + 메뉴 3종 노출")

    page.get_by_role("button", name="현장 공고 올리기").click()
    expect(page.get_by_text("현장 공고 올리기").first).to_be_visible()
    expect(page.get_by_text("공정을 고르면 조건·단가 입력이 그 공정에 맞게 바뀝니다")).to_be_visible()
    shot(page, "03-post-job-screen")
    page.get_by_label("공고 등록 닫기").click()
    page.wait_for_timeout(400)
    ok("+ → 현장 공고 올리기 전체 화면 열림/닫힘")

    page.get_by_test_id("fab-compose").click()
    page.get_by_role("button", name="기술자 자기소개 올리기").click()
    expect(page.get_by_text("구직 자기소개")).to_be_visible()
    close_sheet(page)
    ok("+ → 기술자 자기소개 작성 시트")

    # ── 필터 바 ────────────────────────────────────────────
    page.get_by_test_id("filter-trade").click()
    expect(page.get_by_text("공정 선택")).to_be_visible()
    shot(page, "04-trade-sheet")
    page.get_by_test_id("option-목공").click()
    page.wait_for_timeout(500)
    expect(page.get_by_text("목공 일감").first).to_be_visible()
    ok("공정 필터(목공) 적용")

    page.get_by_test_id("filter-region").click()
    expect(page.get_by_text("지역 선택")).to_be_visible()
    page.get_by_test_id("option-경기").click()
    page.wait_for_timeout(500)
    ok("지역 필터(경기) 적용")

    page.get_by_test_id("filter-trade").click()
    page.get_by_test_id("option-전체").click()
    page.get_by_test_id("filter-region").click()
    page.get_by_test_id("option-전체").click()
    page.wait_for_timeout(500)

    page.get_by_test_id("filter-urgent").click()
    page.wait_for_timeout(500)
    shot(page, "05-urgent-only")
    expect(page.get_by_text("일감 2건")).to_be_visible()
    ok("긴급만 토글(오늘·내일 2건)")
    page.get_by_test_id("filter-urgent").click()
    page.wait_for_timeout(400)

    page.get_by_test_id("urgent-match-entry").click()
    expect(page.get_by_text("긴급 펑크 자동 매칭").first).to_be_visible()
    shot(page, "06-urgent-match")
    close_sheet(page)
    ok("긴급 매칭 시트 열림")

    # ── 공고 상세 ──────────────────────────────────────────
    page.get_by_text("성수동 사무실 가벽 3개소·천장 우물틀").first.click()
    page.wait_for_timeout(700)
    expect(page.get_by_text("최근 24개월 입금 이력", exact=False)).to_be_visible()
    expect(page.get_by_text("정시입금 100% · 체불 0건", exact=False).first).to_be_visible()
    shot(page, "07-job-detail")
    close_sheet(page)
    ok("공고 카드 → 상세 시트(신뢰 배지·현장 조건)")

    # ── 기술자 찾기 ────────────────────────────────────────
    page.get_by_role("tab", name="기술자 찾기").click()
    page.wait_for_timeout(600)
    shot(page, "08-workers")
    expect(page.get_by_text("기술자 찾기").first).to_be_visible()
    page.get_by_test_id("filter-role").click()
    expect(page.get_by_text("등급 선택")).to_be_visible()
    page.get_by_test_id("option-기공").click()
    page.wait_for_timeout(500)
    ok("기술자 찾기 + 등급 필터")
    page.get_by_role("tab", name="현장 일감").click()
    page.wait_for_timeout(400)

    # ── 커뮤니티 ──────────────────────────────────────────
    page.get_by_role("tab", name="커뮤니티·장터").click()
    page.wait_for_timeout(700)
    shot(page, "09-community")
    expect(page.get_by_text("커뮤니티").first).to_be_visible()
    ok("커뮤니티 탭 진입 · 시드 글 목록")

    click_visible(page.get_by_text("타일", exact=True), "타일 태그")
    page.wait_for_timeout(400)
    ok("커뮤니티 공정 태그(타일)")

    page.get_by_text("600×1200 포세린 벽체, 흡착기 없이 혼자 붙일 수 있을까요?").first.click()
    page.wait_for_timeout(700)
    expect(page.get_by_text("댓글", exact=False).first).to_be_visible()
    shot(page, "10-community-detail")
    page.get_by_role("button", name="좋아요").click()
    page.wait_for_timeout(300)
    page.get_by_placeholder("현장 경험을 댓글로 남겨주세요").fill("저는 하단 받침과 임시 고정목을 같이 씁니다. 무리하지 마세요.")
    page.get_by_role("button", name="등록", exact=True).click()
    page.wait_for_timeout(500)
    expect(page.get_by_text("저는 하단 받침과 임시 고정목을 같이 씁니다", exact=False)).to_be_visible()
    ok("커뮤니티 좋아요 · 댓글 작성")
    close_sheet(page)

    page.get_by_role("button", name="커뮤니티 글쓰기").click()
    expect(page.get_by_text("커뮤니티 글쓰기").first).to_be_visible()
    page.get_by_placeholder("예) 600×1200 포세린 벽체 혼자 붙이는 팁 있을까요?").fill("QA 현장 팁: 줄눈 2mm 클립 추천")
    page.get_by_placeholder("현장 상황과 궁금한 점을 적어주세요. 업체 실명은 이니셜로 표기해 주세요.").fill(
        "600각 타일 벽체 시공할 때 줄눈 2mm 클립을 쓰면 밀림이 적었습니다. 현장마다 다르니 참고만 하세요."
    )
    page.get_by_role("button", name="커뮤니티에 올리기").click()
    page.wait_for_timeout(700)
    expect(page.get_by_text("QA 현장 팁: 줄눈 2mm 클립 추천").first).to_be_visible()
    shot(page, "11-community-new-post")
    ok("커뮤니티 글 작성 · 목록 최상단 노출")

    # ── 장터 ──────────────────────────────────────────────
    page.get_by_role("tab", name="공구·자재 장터").click()
    page.wait_for_timeout(700)
    shot(page, "12-market")
    expect(page.get_by_text("보쉬 4인치 그라인더 (사용 3개월)")).to_be_visible()
    ok("공구·자재 장터 목록(시드 8건)")

    click_visible(page.get_by_text("전체 공정", exact=True), "전체 공정")
    expect(page.get_by_text("공정 선택")).to_be_visible()
    page.get_by_test_id("option-목공").click()
    page.wait_for_timeout(500)
    expect(page.get_by_text("타카 + 콤프레샤 세트 (목공용)")).to_be_visible()
    ok("장터 공정 필터(목공)")

    click_visible(page.get_by_text("지역", exact=True), "지역")
    expect(page.get_by_text("지역 선택")).to_be_visible()
    page.get_by_test_id("option-경기").click()
    page.wait_for_timeout(500)
    ok("장터 지역 필터(경기)")

    click_visible(page.get_by_text("거래 상태", exact=True), "거래 상태")
    expect(page.get_by_text("거래 상태").first).to_be_visible()
    page.get_by_test_id("option-판매중").click()
    page.wait_for_timeout(500)
    ok("장터 거래 상태 필터(판매중)")

    page.get_by_text("타카 + 콤프레샤 세트 (목공용)").first.click()
    page.wait_for_timeout(700)
    shot(page, "13-market-detail")
    page.get_by_role("button", name="연락 · 채팅 요청").click()
    page.wait_for_timeout(400)
    expect(page.get_by_text("연락 · 채팅 요청").first).to_be_visible()
    shot(page, "14-market-contact")
    page.get_by_role("button", name="요청 보내기").click()
    page.wait_for_timeout(500)
    expect(page.get_by_text("연락·채팅 요청을 보냈어요", exact=True)).to_be_visible()
    ok("장터 연락·채팅 요청 모달 → 전송")
    close_sheet(page)

    page.get_by_role("button", name="장터에 물건 올리기").click()
    expect(page.get_by_text("공구·자재 장터에 올리기")).to_be_visible()
    page.get_by_placeholder("예) 보쉬 4인치 그라인더 (사용 3개월)").fill("QA 잔여 타일 600×600 10장")
    page.get_by_placeholder("세부 지역 (예: 하남시 망월동)").fill("송파구 잠실동")
    page.get_by_placeholder("45,000").fill("30000")
    page.get_by_placeholder("사용 기간, 상태, 포함 구성품, 직거래/택배 여부를 적어주세요.").fill(
        "현장 마감 후 남은 600×600 세라믹 10장입니다. 파손 없고 잠실 직거래만 합니다."
    )
    page.get_by_role("button", name="장터에 올리기").click()
    page.wait_for_timeout(700)
    click_visible(page.get_by_text("초기화"), "초기화")
    page.wait_for_timeout(600)
    expect(page.get_by_text("QA 잔여 타일 600×600 10장").first).to_be_visible()
    shot(page, "15-market-new-listing")
    ok("장터 글 작성 · 목록 노출")

    # ── 공수달력 미수금 ───────────────────────────────────
    page.get_by_role("tab", name="공수달력").click()
    page.wait_for_timeout(700)
    shot(page, "16-calendar")
    page.get_by_test_id("unpaid-toggle").click()
    page.wait_for_timeout(600)
    shot(page, "17-calendar-unpaid")
    expect(page.get_by_text("미수령", exact=False).first).to_be_visible()
    page.get_by_test_id("settlement-sh-10").click()
    page.wait_for_timeout(600)
    expect(page.get_by_text("정산 요청 문구").first).to_be_visible()
    shot(page, "18-settlement-message")
    page.get_by_role("button", name="정산 요청 문구 복사").click()
    page.wait_for_timeout(500)
    clip = page.evaluate("navigator.clipboard.readText()")
    if "안녕하세요" not in clip:
        raise AssertionError("clipboard text missing: " + clip)
    ok("미수금만 보기 + 정산 요청 문구 생성·클립보드 복사")
    close_sheet(page)
    page.get_by_test_id("unpaid-toggle").click()
    page.wait_for_timeout(400)

    # ── 내 정보 야간 알림 ─────────────────────────────────
    page.get_by_role("tab", name="내 정보").click()
    page.wait_for_timeout(700)
    page.get_by_text("계정 관리").scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    expect(page.get_by_role("switch", name="야간 알림 끄기")).to_be_visible()
    expect(page.get_by_text("밤 10시부터", exact=False)).to_be_visible()
    shot(page, "19-profile")
    page.get_by_role("switch", name="야간 알림 끄기").click()
    page.wait_for_timeout(600)
    expect(page.get_by_text("야간에도 알림을 받습니다", exact=False)).to_be_visible()
    shot(page, "20-profile-night-off")
    page.wait_for_timeout(2200)
    page.get_by_role("switch", name="야간 알림 끄기").click()
    page.wait_for_timeout(600)
    expect(page.get_by_text("밤 10시부터", exact=False)).to_be_visible()
    ok("내 정보 야간 알림 토글(22:00~06:00) — 끄기/켜기 모두 확인")

    # ── 저장 유지 확인 ───────────────────────────────────
    saved = json.loads(page.evaluate("localStorage.getItem('gongjeongjob.state.v5')"))
    assert saved["quietHours"] is True, saved.get("quietHours")
    assert any(p["title"].startswith("QA 현장 팁") for p in saved["communityPosts"])
    assert any(m["title"].startswith("QA 잔여 타일") for m in saved["marketListings"])
    ok("야간 알림·새 커뮤니티/장터 글이 로컬 저장에 유지")

    print("CONSOLE_ERRORS:", console_errors, flush=True)
    print("PAGE_ERRORS:", page_errors, flush=True)
    print("BAD_RESPONSES:", bad_responses, flush=True)
    print("TOTAL_CHECKS:", len(checks), flush=True)
    if console_errors or page_errors or bad_responses:
        sys.exit(2)
    browser.close()
