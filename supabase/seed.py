"""공정잡 데모 시드 데이터 (Supabase REST + service_role). 실제 사용자 실명/핸들은 포함하지 않습니다."""
import json
import os
import urllib.request

URL = "https://auvvxrshohnyviglmnoh.supabase.co"
KEY = os.environ["SERVICE_KEY"]


def post(table, rows):
    req = urllib.request.Request(
        f"{URL}/rest/v1/{table}",
        data=json.dumps(rows).encode(),
        headers={
            "apikey": KEY,
            "Authorization": f"Bearer {KEY}",
            "Content-Type": "application/json",
            "Prefer": "return=minimal",
        },
        method="POST",
    )
    with urllib.request.urlopen(req) as res:
        print(table, res.status, len(rows))


def cond(**extra):
    base = {
        "site": {"materials": True, "hoisting": False, "parking": True, "meal": False, "sameDayPay": False},
        "siteChecks": [],
        "roles": [{"role": "기공", "count": 1}],
        "workTypes": [],
        "tileSpec": "",
        "memo": "",
        "district": "",
        "startTime": "07:30",
        "contractorVerified": True,
        "contractorRating": 4.8,
        "contractorDeals": 0,
    }
    base.update(extra)
    return json.dumps(base, ensure_ascii=False)


JOBS = [
    {
        "author_name": "정한건설",
        "trade": "타일",
        "sub_trades": ["타일"],
        "title": "하남 미사 아파트 욕실 타일 2건 시공",
        "region": "경기",
        "pay_type": "일당",
        "pay_amount": 320000,
        "headcount": "기공 1명",
        "work_date": "2026-12-10",
        "conditions": cond(
            district="하남시 미사동",
            siteChecks=["자재 현장 도착", "양중 엘리베이터"],
            roles=[{"role": "기공", "count": 1}],
            workTypes=["화장실"],
            tileSpec="600x300 포세린, 벽체+바닥",
            memo="철거·방수 완료된 상태에서 압착 시공. 줄눈 포함. 2일 예상.",
            contractorDeals=27,
            contractorRating=4.9,
        ),
        "rating": 4.9,
        "is_urgent": False,
        "created_at": "2026-12-08T08:40:00+09:00",
    },
    {
        "author_name": "우성인테리어",
        "trade": "목공",
        "sub_trades": ["목공"],
        "title": "성수동 사무실 가벽·몰딩 목공 급구",
        "region": "서울",
        "pay_type": "일당",
        "pay_amount": 300000,
        "headcount": "기공 2명",
        "work_date": "2026-12-09",
        "conditions": cond(
            district="성동구 성수동",
            siteChecks=["자재 현장 도착"],
            roles=[{"role": "기공", "count": 2}],
            workTypes=["가벽·천장", "몰딩"],
            tileSpec="석고 2P + 경량철골",
            memo="오전 7시 30분 현장 집결, 하루 완료 목표. 공구 지참.",
            contractorDeals=41,
            contractorRating=4.7,
            site={"materials": True, "hoisting": True, "parking": False, "meal": True, "sameDayPay": False},
        ),
        "rating": 4.7,
        "is_urgent": True,
        "created_at": "2026-12-08T07:15:00+09:00",
    },
    {
        "author_name": "한빛리모델링",
        "trade": "철거",
        "sub_trades": ["철거"],
        "title": "동탄 상가 전체 철거 (폐기물 반출 포함)",
        "region": "경기",
        "pay_type": "도급",
        "pay_amount": 28000,
        "headcount": "조공 3명",
        "work_date": "2026-12-11",
        "conditions": cond(
            district="화성시 동탄2신도시",
            payUnit="평",
            area=45,
            roles=[{"role": "조공", "count": 3}],
            workTypes=["전체 철거", "폐기물 반출"],
            tileSpec="",
            memo="상가 45평 전체 철거. 폐기물 차량 지원, 엘리베이터 없음 2층.",
            contractorDeals=12,
            contractorRating=4.5,
        ),
        "rating": 4.5,
        "is_urgent": False,
        "created_at": "2026-12-07T18:20:00+09:00",
    },
    {
        "author_name": "대성도배마루",
        "trade": "도배·마루",
        "sub_trades": ["도배·마루"],
        "title": "수원 영통 아파트 실크 도배 + 강마루 시공",
        "region": "경기",
        "pay_type": "일당",
        "pay_amount": 290000,
        "headcount": "기공 1명",
        "work_date": "2026-12-12",
        "conditions": cond(
            district="수원시 영통구",
            siteChecks=["자재 현장 도착", "주차 가능"],
            roles=[{"role": "기공", "count": 1}],
            workTypes=["실크", "강마루"],
            tileSpec="실크 벽지 24롤, 강마루 33평",
            memo="24평 아파트. 도배 1일, 마루 1일 예상. 자재는 현장 도착 완료.",
            contractorDeals=19,
            contractorRating=4.8,
        ),
        "rating": 4.8,
        "is_urgent": False,
        "created_at": "2026-12-07T14:05:00+09:00",
    },
    {
        "author_name": "필름하우스",
        "trade": "필름",
        "sub_trades": ["필름"],
        "title": "인천 송도 오피스텔 문·문틀 필름 30짝",
        "region": "인천",
        "pay_type": "도급",
        "pay_amount": 18000,
        "headcount": "기공 1명",
        "work_date": "2026-12-09",
        "conditions": cond(
            district="연수구 송도동",
            payUnit="개소",
            area=30,
            roles=[{"role": "기공", "count": 1}],
            workTypes=["문·문틀"],
            tileSpec="무광 화이트 필름",
            memo="문 30짝 + 문틀 포함. 공정별 사진 제출 필수.",
            contractorDeals=33,
            contractorRating=4.6,
        ),
        "rating": 4.6,
        "is_urgent": True,
        "created_at": "2026-12-07T11:30:00+09:00",
    },
    {
        "author_name": "세명전기",
        "trade": "전기·설비",
        "sub_trades": ["전기·설비"],
        "title": "부천 신축 빌라 배선·조명 설치",
        "region": "경기",
        "pay_type": "일당",
        "pay_amount": 330000,
        "headcount": "기공 2명",
        "work_date": "2026-12-13",
        "conditions": cond(
            district="부천시 중동",
            siteChecks=["자재 현장 도착", "양중 있음"],
            roles=[{"role": "기공", "count": 2}],
            workTypes=["배선", "조명·스위치"],
            tileSpec="",
            memo="4층 빌라 3세대. 도면 지참, 자격증 소지자 우대.",
            contractorDeals=8,
            contractorRating=4.4,
        ),
        "rating": 4.4,
        "is_urgent": False,
        "created_at": "2026-12-06T16:45:00+09:00",
    },
    {
        "author_name": "동원타일",
        "trade": "타일",
        "sub_trades": ["타일"],
        "title": "평택 물류창고 바닥 포세린 300㎡",
        "region": "경기",
        "pay_type": "도급",
        "pay_amount": 26000,
        "headcount": "기공 2명 · 조공 2명",
        "work_date": "2026-12-15",
        "conditions": cond(
            district="평택시 청북읍",
            payUnit="㎡",
            area=300,
            roles=[{"role": "기공", "count": 2}, {"role": "조공", "count": 2}],
            workTypes=["포세린·대형", "바닥·벽"],
            tileSpec="600x600 포세린, 300㎡",
            memo="창고 바닥 300㎡. 장비(그라인더·컷팅) 지참. 3일 예상.",
            contractorDeals=15,
            contractorRating=4.7,
        ),
        "rating": 4.7,
        "is_urgent": False,
        "created_at": "2026-12-05T10:10:00+09:00",
    },
]

TECHS = [
    {
        "name": "김○수",
        "trade": "타일",
        "sub_trades": ["철거"],
        "career_years": 12,
        "region": "경기,서울,인천",
        "pay_amount": 330000,
        "available_date": "2026-12-09",
        "bio": "욕실·주방 타일 전문. 대형 포세린 압착 시공 가능, 장비 보유.",
        "skills": json.dumps(
            {
                "skills": ["화장실", "포세린·대형", "바닥·벽"],
                "tools": ["그라인더", "타일커터", "레이저레벨기"],
                "grade": "기공",
                "availableDays": 10,
                "photos": [],
                "rating": 4.9,
                "deals": 128,
                "urgentToday": True,
            },
            ensure_ascii=False,
        ),
        "verified": True,
        "created_at": "2026-12-08T06:30:00+09:00",
    },
    {
        "name": "박○우",
        "trade": "목공",
        "sub_trades": ["필름"],
        "career_years": 8,
        "region": "서울,경기",
        "pay_amount": 310000,
        "available_date": "2026-12-10",
        "bio": "사무실·상가 경량 목공 전문. 가벽·몰딩·도어 시공 다수.",
        "skills": json.dumps(
            {
                "skills": ["가벽·천장", "몰딩", "도어·중문"],
                "tools": ["타카", "컴프레서", "전동드릴"],
                "grade": "기공",
                "availableDays": 7,
                "photos": [],
                "rating": 4.8,
                "deals": 74,
            },
            ensure_ascii=False,
        ),
        "verified": True,
        "created_at": "2026-12-07T20:10:00+09:00",
    },
    {
        "name": "이○준",
        "trade": "철거",
        "sub_trades": [],
        "career_years": 4,
        "region": "경기,인천",
        "pay_amount": 210000,
        "available_date": "2026-12-09",
        "bio": "상가·주거 철거 및 폐기물 반출. 3인 팀 구성 가능.",
        "skills": json.dumps(
            {
                "skills": ["전체 철거", "부분 철거", "폐기물 반출"],
                "tools": ["브레이커", "그라인더"],
                "grade": "준기공",
                "availableDays": 14,
                "photos": [],
                "rating": 4.6,
                "deals": 31,
                "urgentTomorrow": True,
            },
            ensure_ascii=False,
        ),
        "verified": True,
        "created_at": "2026-12-07T13:40:00+09:00",
    },
    {
        "name": "최○호",
        "trade": "도배·마루",
        "sub_trades": [],
        "career_years": 15,
        "region": "경기,서울",
        "pay_amount": 300000,
        "available_date": "2026-12-11",
        "bio": "실크·합지 도배와 강마루 시공 15년. 아파트 전문.",
        "skills": json.dumps(
            {
                "skills": ["실크", "합지", "강마루"],
                "tools": ["도배기", "마루 절단기"],
                "grade": "기공",
                "availableDays": 20,
                "photos": [],
                "rating": 4.9,
                "deals": 203,
            },
            ensure_ascii=False,
        ),
        "verified": True,
        "created_at": "2026-12-06T09:05:00+09:00",
    },
    {
        "name": "정○민",
        "trade": "전기·설비",
        "sub_trades": ["필름"],
        "career_years": 6,
        "region": "인천,경기",
        "pay_amount": 320000,
        "available_date": "2026-12-12",
        "bio": "전기기능사 보유. 신축 배선·조명·분전반 시공.",
        "skills": json.dumps(
            {
                "skills": ["배선", "조명·스위치", "분전반"],
                "tools": ["테스터", "전동공구 세트"],
                "grade": "기공",
                "availableDays": 5,
                "photos": [],
                "rating": 4.7,
                "deals": 46,
            },
            ensure_ascii=False,
        ),
        "verified": True,
        "created_at": "2026-12-05T17:25:00+09:00",
    },
]

POSTS = [
    {
        "author_name": "타일기공 9년",
        "category": "현장 팁",
        "trade": "타일",
        "title": "욕실 바닥 구배 잡는 순서 정리해봤습니다",
        "body": "물빠짐 안 잡히면 하자 오면 제일 먼저 연락 옵니다. 저는 ① 배수구 중심선 ② 벽체 먹줄 ③ 1m당 1cm 구배 순서로 잡고, 압착 전에 물 뿌려 테스트합니다. 초보분들 참고하세요.",
        "likes_count": 42,
        "created_at": "2026-12-08T07:50:00+09:00",
    },
    {
        "author_name": "현장소장 12년",
        "category": "시공 질문",
        "trade": "목공",
        "title": "가벽 세울 때 방음까지 생각하려면 어떤 자재가 좋을까요",
        "body": "사무실 파티션 가벽을 세우는데 옆 사무실 소리가 신경 쓰인다고 합니다. 석고 2P + 그라스울이면 충분할까요, 아니면 차음석고를 써야 할까요?",
        "likes_count": 18,
        "created_at": "2026-12-07T19:30:00+09:00",
    },
    {
        "author_name": "미장 겸업",
        "category": "체불·노쇼 주의",
        "trade": "철거",
        "title": "동탄 상가 철거 후 정산 미입금 공유합니다",
        "body": "11월 말 철거 3일 마치고 정산일이 지났는데 연락이 끊겼습니다. 같은 현장 다른 팀도 못 받았다고 하네요. 계약서와 현장 사진은 다 남겨뒀습니다. 신고 접수하고 진행 중입니다.",
        "likes_count": 67,
        "created_at": "2026-12-06T22:15:00+09:00",
    },
    {
        "author_name": "도배 15년차",
        "category": "현장 팁",
        "trade": "도배·마루",
        "title": "겨울철 도배 시 건조 시간 얼마나 두시나요",
        "body": "요즘처럼 기온 떨어지면 실크 도배 후 건조가 늦어서 다음 공정이 밀립니다. 저는 난방 20도 유지하고 24시간 이상 두는데, 다른 분들은 어떻게 하시는지 궁금합니다.",
        "likes_count": 25,
        "created_at": "2026-12-06T08:40:00+09:00",
    },
    {
        "author_name": "필름 시공팀",
        "category": "시공 질문",
        "trade": "필름",
        "title": "오피스텔 문틀 필름 시공 시 모서리 마감 팁 있을까요",
        "body": "문 30짝 도급 받았는데 문틀 모서리에서 자꾸 들뜹니다. 열풍기 온도와 눌러주는 순서 팁 있으면 공유 부탁드립니다.",
        "likes_count": 12,
        "created_at": "2026-12-05T15:20:00+09:00",
    },
    {
        "author_name": "전기 반장",
        "category": "현장 팁",
        "trade": "전기·설비",
        "title": "신축 빌라 분전반 결선 전에 꼭 확인할 것",
        "body": "도면과 실제 배관 위치가 다를 때가 많습니다. 결선 전에 세대별 차단기 용량과 회로 번호를 사진으로 남겨두면 나중에 AS 갈 때 편합니다.",
        "likes_count": 31,
        "created_at": "2026-12-04T11:10:00+09:00",
    },
]

COMMENTS = [
    {"post_index": 0, "author_name": "초보 타일러", "body": "구배 잡는 순서 정리 감사합니다. 이번 주 욕실 현장에 그대로 적용해볼게요!"},
    {"post_index": 0, "author_name": "준기공 4년", "body": "물 뿌려 테스트하는 방법 처음 알았어요. 좋은 팁 감사합니다."},
    {"post_index": 2, "author_name": "철거팀", "body": "저도 비슷한 일 겪었습니다. 계약서 꼭 남기세요. 신고 잘 진행되길 바랍니다."},
]

MARKET = [
    {
        "author_name": "타일공 장비방",
        "trade": "타일",
        "region": "경기",
        "district": "하남시 망월동",
        "category": "전동공구",
        "title": "보쉬 4인치 그라인더 (사용 3개월)",
        "price": 62000,
        "negotiable": True,
        "status": "판매중",
        "description": "올해 9월 구매해서 개인 현장에서만 사용했습니다. 날 한 장 포함, 케이스 있습니다. 하남 직거래 가능하고 택배는 착불로 보내드립니다.",
        "image_urls": [],
        "created_at": "2026-12-08T09:00:00+09:00",
    },
    {
        "author_name": "마감재 남은팀",
        "trade": "타일",
        "region": "경기",
        "district": "화성시 동탄",
        "category": "타일·자재",
        "title": "600x300 포세린 타일 4박스 남았습니다",
        "price": 40000,
        "negotiable": True,
        "status": "판매중",
        "description": "현장 마감 후 남은 정품 4박스(1.44㎡씩)입니다. 욕실 벽체에 쓰던 제품이고 색상은 무광 화이트입니다. 직접 가져가시면 조금 깎아드려요.",
        "image_urls": [],
        "created_at": "2026-12-07T17:30:00+09:00",
    },
    {
        "author_name": "목공 정비소",
        "trade": "목공",
        "region": "서울",
        "district": "성동구 성수동",
        "category": "전동공구",
        "title": "마끼다 타카 2대 + 컴프레서 세트",
        "price": 220000,
        "negotiable": False,
        "status": "예약중",
        "description": "타카 2대, 컴프레서 1대 세트입니다. 모두 정상 작동하고 호스 포함. 성수동 사무실에서 직접 확인하실 수 있습니다.",
        "image_urls": [],
        "created_at": "2026-12-06T13:15:00+09:00",
    },
    {
        "author_name": "도배 자재상",
        "trade": "도배·마루",
        "region": "인천",
        "district": "남동구 구월동",
        "category": "마감재",
        "title": "실크 벽지 12롤 (미개봉)",
        "price": 54000,
        "negotiable": True,
        "status": "판매중",
        "description": "현장 발주 후 남은 미개봉 실크 벽지 12롤입니다. 무지 화이트 계열, 1롤 5.3평 기준입니다. 인천 직거래 선호합니다.",
        "image_urls": [],
        "created_at": "2026-12-05T10:40:00+09:00",
    },
]

if __name__ == "__main__":
    post("jobs", JOBS)
    post("technicians", TECHS)
    post("community_posts", POSTS)
    # 댓글: 방금 넣은 글 id 를 조회해서 연결
    req = urllib.request.Request(
        f"{URL}/rest/v1/community_posts?select=id,title&order=created_at.desc",
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}"},
    )
    with urllib.request.urlopen(req) as res:
        rows = json.load(res)
    by_title = {r["title"]: r["id"] for r in rows}
    comment_rows = []
    titles = [p["title"] for p in POSTS]
    for c in COMMENTS:
        post_id = by_title.get(titles[c["post_index"]])
        if post_id:
            comment_rows.append(
                {
                    "post_id": post_id,
                    "author_name": c["author_name"],
                    "body": c["body"],
                }
            )
    if comment_rows:
        post("community_comments", comment_rows)
    post("market_items", MARKET)
