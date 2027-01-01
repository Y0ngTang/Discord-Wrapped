"""
DiscordChatExporter 형식의 샘플 채널별 JSON 생성기 (개발/검증용).
실제 채팅 로그 없이 집계 파이프라인(연말/연초 KST 경계, 중복 제거, 형태소 분석, 답장/이모지/첨부)을 테스트합니다.

생성 위치: raw-data/sample/ (raw-data/는 .gitignore에 등록되어 Git에 커밋되지 않습니다.)
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT_DIR / "raw-data" / "sample"

GUILD = {"id": "100000000000000001", "name": "밤하늘 수다방"}

CHANNELS = [
    {"id": "200000000000000001", "name": "잡담", "category": "커뮤니티", "weight": 0.42},
    {"id": "200000000000000002", "name": "게임-파티", "category": "취미", "weight": 0.25},
    {"id": "200000000000000003", "name": "개발-질문", "category": "정보", "weight": 0.14},
    {"id": "200000000000000004", "name": "맛집-공유", "category": "라이프", "weight": 0.11},
    {"id": "200000000000000005", "name": "짤방-아카이브", "category": "커뮤니티", "weight": 0.08},
]

MEMBERS = [
    {"id": "3001", "name": "minji_k", "nickname": "민지", "color": "#ff7ab6", "weight": 0.22, "peak": 22},
    {"id": "3002", "name": "junho_dev", "nickname": "준호", "color": "#7c8cff", "weight": 0.19, "peak": 23},
    {"id": "3003", "name": "seoyeon", "nickname": "서연", "color": "#38d9a9", "weight": 0.15, "peak": 20},
    {"id": "3004", "name": "taehyun", "nickname": "태현", "color": "#ffb347", "weight": 0.13, "peak": 1},
    {"id": "3005", "name": "yujin", "nickname": "유진", "color": "#60a5fa", "weight": 0.11, "peak": 19},
    {"id": "3006", "name": "dongha", "nickname": "동하", "color": "#c084fc", "weight": 0.09, "peak": 14},
    {"id": "3007", "name": "haeun", "nickname": "하은", "color": "#22d3ee", "weight": 0.06, "peak": 21},
    {"id": "3008", "name": "jiwon", "nickname": "지원", "color": "#fb923c", "weight": 0.05, "peak": 16},
]

BOT_USER = {"id": "9999", "name": "NoticeBot", "nickname": "알림봇", "isBot": True, "color": None}
MINIKUDA_BOT = {
    "id": "595258464729825290",
    "name": "미니쿠다",
    "discriminator": "1393",
    "nickname": "미니쿠다",
    "color": "#FFFFFF",
    "isBot": True,
    "avatarUrl": "",
}

CHANNEL_SENTENCES = {
    "잡담": [
        "오늘 날씨 진짜 좋더라 산책 다녀왔어",
        "주말에 영화 보러 갈 사람 있어?",
        "퇴근하고 커피 한잔 마시니까 살 것 같다",
        "새해 계획 세웠는데 벌써 야근이라니 😂",
        "오늘 점심 메뉴 추천 좀 해줘",
        "잠깐 낮잠 잤더니 벌써 저녁이네",
        "콘서트 티켓팅 성공했어! 진짜 신난다 🔥",
        "다들 이번 연휴에 어디 놀러 가?",
        "요즘 유튜브 알고리즘 왜 이래 ㅋㅋㅋ",
        "운동 시작했는데 근육통이 장난 아니야",
    ],
    "게임-파티": [
        "오늘 밤 10시에 발로란트 5인큐 모실 분",
        "신규 업데이트 패치 노트 보니까 밸런스 대박이네",
        "디코 통화 들어와 레이드 출발한다",
        "스팀 세일 시작했는데 장바구니 터질 듯",
        "아까 클러치 장면 진짜 레전드였다 🔥",
        "보스 트라이 3트 만에 클리어 성공!",
        "리그 랭크 게임 한 판만 더 돌리자",
        "마이크 설정 확인했는데 소리 잘 들려?",
    ],
    "개발-질문": [
        "타입스크립트 제네릭 타입 추론이 자꾸 꼬이네",
        "리액트 상태 관리 뭘로 가는 게 깔끔할까",
        "파이썬으로 대용량 로그 파싱하는데 속도 최적화 팁 있어?",
        "도커 빌드 캐시 깨져서 다시 올리는 중",
        "클라우드플레어 페이지스 배포 진짜 빠르더라",
        "깃 리베이스 하다가 충돌 났어 살려줘 😭",
        "API 응답 스키마 정리해둔 문서 링크 공유할게",
    ],
    "맛집-공유": [
        "성수동 파스타 집 웨이팅 길었는데 맛있었어",
        "오늘 저녁은 마라탕에 꿔바로우 조합 간다",
        "강남역 근처 조용한 카페 추천 좀",
        "김치찌개에 계란말이 추가는 국룰이지",
        "신상 디저트 케이크 먹어봤는데 당 충전 제대로",
        "주말 브런치 맛집 예약 성공했다 ❤️",
    ],
    "짤방-아카이브": [
        "우리 집 고양이 사진 투척하고 감 🐱",
        "방금 찍은 노을 색감 미쳤다",
        "이 짤 너무 우리 서버 상황 아니냐 ㅋㅋㅋ",
        "여행 가서 찍은 야경 정리해봤어",
        "신발 새거 샀는데 실물 영롱함",
    ],
}

REACTIONS_POOL = [
    {"id": "", "name": "😂", "code": "😂"},
    {"id": "", "name": "❤️", "code": "❤️"},
    {"id": "", "name": "🔥", "code": "🔥"},
    {"id": "", "name": "👍", "code": "👍"},
    {"id": "", "name": "😭", "code": "😭"},
    {"id": "88001", "name": "blob_party", "code": "blob_party"},
    {"id": "88002", "name": "pepe_clap", "code": "pepe_clap"},
]


def pick_hour(rng: random.Random, peak: int) -> int:
    # 피크 시간 주변으로 몰리도록 가중치 생성
    weights = []
    for h in range(24):
        dist = min(abs(h - peak), 24 - abs(h - peak))
        base = 0.6 if 2 <= h <= 7 else 1.2
        weights.append(base + max(0.0, 5.5 - dist * 0.85))
    return rng.choices(range(24), weights=weights, k=1)[0]


def make_inline_emojis(content: str) -> list[dict]:
    found = []
    for sym in ["😂", "❤️", "🔥", "👍", "😭", "🐱"]:
        if sym in content:
            found.append({"id": "", "name": sym, "code": sym, "isAnimated": False, "imageUrl": ""})
    if "<:blob_party:88001>" in content:
        found.append({"id": "88001", "name": "blob_party", "code": "blob_party", "isAnimated": False, "imageUrl": ""})
    return found


def generate_year_channel_messages(
    rng: random.Random,
    ch: dict,
    year: int,
    total_count: int,
    id_counter: list[int],
) -> list[dict]:
    msgs: list[dict] = []
    start = datetime(year, 1, 1, tzinfo=timezone(timedelta(hours=9)))
    days_in_year = 366 if (year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)) else 365

    # 특정 피크 데이 2개 만들어 자연스러운 분포 형성
    spike_days = {rng.randint(20, days_in_year - 20), rng.randint(150, days_in_year - 5)}
    day_weights = [
        4.2 if d in spike_days else (1.35 if (start + timedelta(days=d)).weekday() >= 5 else 1.0)
        for d in range(days_in_year)
    ]

    # 연말/연초 1월 1일 경계(UTC 기준 전년도 12/31 15:00~23:59 -> KST 다음해 1/1 00:00~08:59) 포함
    recent_ids: list[str] = []

    for i in range(total_count):
        day_offset = rng.choices(range(days_in_year), weights=day_weights, k=1)[0]
        member = rng.choices(MEMBERS, weights=[m["weight"] for m in MEMBERS], k=1)[0]
        hour = pick_hour(rng, member["peak"])
        minute = rng.randint(0, 59)
        second = rng.randint(0, 59)
        dt_kst = start + timedelta(days=day_offset, hours=hour, minutes=minute, seconds=second)
        # DiscordChatExporter처럼 UTC(+00:00)로 직렬화
        dt_utc = dt_kst.astimezone(timezone.utc)

        msg_id = str(id_counter[0])
        id_counter[0] += 1

        content = rng.choice(CHANNEL_SENTENCES[ch["name"]])
        if rng.random() < 0.14:
            content += " <:blob_party:88001>"
        if rng.random() < 0.08:
            content += " https://example.com/post"

        is_reply = bool(recent_ids) and rng.random() < 0.24
        msg_type = "Reply" if is_reply else "Default"
        reference = {"messageId": rng.choice(recent_ids[-12:])} if is_reply else None

        attachments = []
        att_prob = 0.45 if ch["name"] == "짤방-아카이브" else 0.08
        if rng.random() < att_prob:
            attachments.append(
                {
                    "id": f"att_{msg_id}",
                    "url": f"https://cdn.discordapp.com/attachments/sample/{msg_id}.png",
                    "fileName": f"photo_{msg_id}.png",
                    "fileSizeBytes": rng.randint(40_000, 1_500_000),
                }
            )

        reactions = []
        if rng.random() < 0.28:
            for rx_emoji in rng.sample(REACTIONS_POOL, k=rng.randint(1, 2)):
                reactors = rng.sample(MEMBERS, k=rng.randint(1, 3))
                reactions.append(
                    {
                        "emoji": rx_emoji,
                        "count": len(reactors),
                        "users": [
                            {
                                "id": u["id"],
                                "name": u["name"],
                                "nickname": u["nickname"],
                                "isBot": False,
                                "color": u["color"],
                            }
                            for u in reactors
                        ],
                    }
                )

        msg_obj: dict = {
            "id": msg_id,
            "type": msg_type,
            "timestamp": dt_utc.isoformat().replace("+00:00", "Z"),
            "content": content,
            "author": {
                "id": member["id"],
                "name": member["name"],
                "nickname": member["nickname"],
                "color": member["color"],
                "isBot": False,
                "avatarUrl": "",
            },
            "attachments": attachments,
            "inlineEmojis": make_inline_emojis(content),
            "reactions": reactions,
        }
        if reference:
            msg_obj["reference"] = reference

        msgs.append(msg_obj)
        recent_ids.append(msg_id)

        # 가끔 봇 알림 메시지 섞기 (excludeBots 동작 검증용)
        if i % 85 == 0:
            bot_id = str(id_counter[0])
            id_counter[0] += 1
            msgs.append(
                {
                    "id": bot_id,
                    "type": "Default",
                    "timestamp": dt_utc.isoformat().replace("+00:00", "Z"),
                    "content": "자동 공지 메시지입니다.",
                    "author": BOT_USER,
                    "attachments": [],
                    "inlineEmojis": [],
                    "reactions": [],
                }
            )

        # 가끔 미니쿠다(이모지 확대 봇) embed 메시지 섞기 (예외 처리 검증용)
        if i % 120 == 15:
            mk_id = str(id_counter[0])
            id_counter[0] += 1
            emoji_id = rng.choice(["88001", "88002", "1503442162375856372"])
            # 10번 중 1번은 미매칭 유저(서버 합계만 반영되는 케이스 검증)
            is_unmatched = (i % 1200 == 15)
            embed_author = (
                {
                    "name": "떠나간멤버",
                    "url": None,
                    "iconUrl": "https://cdn.discordapp.com/embed/avatars/1.png",
                    "iconCanonicalUrl": "https://cdn.discordapp.com/embed/avatars/1.png",
                }
                if is_unmatched
                else {
                    "name": member["nickname"],
                    "url": None,
                    "iconUrl": f"https://images-ext-1.discordapp.net/external/sample/https/cdn.discordapp.com/avatars/{member['id']}/sample.webp",
                    "iconCanonicalUrl": f"https://cdn.discordapp.com/avatars/{member['id']}/sample.webp",
                }
            )
            emoji_url = f"https://cdn.discordapp.com/emojis/{emoji_id}.png"
            msgs.append(
                {
                    "id": mk_id,
                    "type": "Default",
                    "timestamp": dt_utc.isoformat().replace("+00:00", "Z"),
                    "content": "",
                    "author": MINIKUDA_BOT,
                    "attachments": [],
                    "embeds": [
                        {
                            "title": "",
                            "url": None,
                            "timestamp": None,
                            "description": "",
                            "color": member["color"],
                            "author": embed_author,
                            "image": {
                                "url": f"https://images-ext-1.discordapp.net/external/sample/https/cdn.discordapp.com/emojis/{emoji_id}.png",
                                "canonicalUrl": emoji_url,
                                "width": 128,
                                "height": 128,
                            },
                            "images": [
                                {
                                    "url": f"https://images-ext-1.discordapp.net/external/sample/https/cdn.discordapp.com/emojis/{emoji_id}.png",
                                    "canonicalUrl": emoji_url,
                                    "width": 128,
                                    "height": 128,
                                }
                            ],
                            "fields": [],
                            "inlineEmojis": [],
                        }
                    ],
                    "inlineEmojis": [],
                    "reactions": [],
                }
            )

    return msgs


def main() -> None:
    rng = random.Random(20261231)
    id_counter = [700000000000000001]
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    overflow_samples: list[dict] = []

    for year, base_total in [(2025, 2200), (2026, 3600)]:
        year_dir = OUT_DIR / str(year)
        year_dir.mkdir(parents=True, exist_ok=True)
        for ch in CHANNELS:
            count = int(base_total * ch["weight"])
            msgs = generate_year_channel_messages(rng, ch, year, count, id_counter)

            # 2025 파일 끝에 2026-01-01 00:15 KST (= 2025-12-31 15:15 UTC) 경계 메시지 삽입
            if year == 2025 and ch["name"] == "잡담":
                boundary_id = str(id_counter[0])
                id_counter[0] += 1
                boundary_msg = {
                    "id": boundary_id,
                    "type": "Default",
                    "timestamp": "2025-12-31T15:15:00Z",  # KST: 2026-01-01 00:15:00
                    "content": "해피 뉴 이어! 새해 복 많이 받아 🔥",
                    "author": {
                        "id": MEMBERS[0]["id"],
                        "name": MEMBERS[0]["name"],
                        "nickname": MEMBERS[0]["nickname"],
                        "color": MEMBERS[0]["color"],
                        "isBot": False,
                        "avatarUrl": "",
                    },
                    "attachments": [],
                    "inlineEmojis": [{"id": "", "name": "🔥", "code": "🔥", "isAnimated": False, "imageUrl": ""}],
                    "reactions": [],
                }
                msgs.append(boundary_msg)
                # 2026 파일에도 같은 ID를 넣어 중복 제거 검증
                overflow_samples.append(boundary_msg)

            if year == 2026 and ch["name"] == "잡담" and overflow_samples:
                msgs.extend(overflow_samples)

            msgs.sort(key=lambda m: m["timestamp"])
            out_path = year_dir / f"{ch['name']}.json"
            payload = {
                "guild": GUILD,
                "channel": {"id": ch["id"], "name": ch["name"], "category": ch["category"]},
                "messages": msgs,
            }
            with out_path.open("w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"샘플 JSON 생성 완료: {OUT_DIR}")


if __name__ == "__main__":
    main()
