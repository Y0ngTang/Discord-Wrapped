"""
DiscordChatExporter 채널별 JSON 집계 스크립트 (KST, UTC+9 기준)

특징:
- raw-data/ 하위의 모든 JSON 파일을 재귀 탐색 (연도별 폴더 구조 지원)
- message.id 기준으로 중복 제거 (연말/연초 1월 1일 경계 오버랩 방지)
- 파일명이 아닌 메시지의 timestamp를 KST(UTC+9)로 변환해 연/월/일/요일/시간 집계
- kiwipiepy 형태소 분석기(명사/영문 단어 중심) + scripts/stopwords.txt 불용어 필터
- 원본 메시지 본문 및 첨부파일/아바타 URL은 출력 JSON(src/data/stats.json)에 포함하지 않음
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

KST = timezone(timedelta(hours=9))
ROOT_DIR = Path(__file__).resolve().parent.parent

DEFAULT_CONFIG: dict[str, Any] = {
    "rawDataDir": "raw-data",
    "outputFile": "src/data/stats.json",
    "stopwordsFile": "scripts/stopwords.txt",
    "excludeBots": True,
    "emojiRelayBotIds": ["595258464729825290"],
    "emojiRelayBotNames": ["미니쿠다"],
    "excludedChannelIds": [],
    "excludedMemberIds": [],
    "includedMessageTypes": ["Default", "Reply"],
    "useKiwi": True,
    "topWordsLimit": 25,
    "topEmojisLimit": 20,
    "topMemberWordsLimit": 15,
    "topMemberEmojisLimit": 10,
    "topChannelsLimit": 10,
    "topInteractionsLimit": 5,
    "minWordLength": 2,
    "serverName": "",
}

FALLBACK_PALETTE = [
    "#7c8cff",
    "#ff7ab6",
    "#38d9a9",
    "#ffb347",
    "#60a5fa",
    "#f87171",
    "#c084fc",
    "#22d3ee",
    "#a3e635",
    "#fb923c",
    "#f472b6",
    "#2dd4bf",
]

URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
CODE_BLOCK_RE = re.compile(r"```[\s\S]*?```")
INLINE_CODE_RE = re.compile(r"`[^`]+`")
MENTION_RE = re.compile(r"<(?:@!?|#|&)\d+>|@(?:everyone|here)\b", re.IGNORECASE)
CUSTOM_EMOJI_RE = re.compile(r"<(a?):([A-Za-z0-9_~]+):(\d+)>")
SHORTCODE_RE = re.compile(r":(?=[A-Za-z0-9_~]*[A-Za-z])[A-Za-z0-9_~]{2,32}:")
JAMO_ONLY_RE = re.compile(r"^[ㄱ-ㅎㅏ-ㅣ]+$")
DIGITS_ONLY_RE = re.compile(r"^\d+$")
WORD_TOKEN_RE = re.compile(r"[가-힣A-Za-z0-9_]+")
ISO_RE = re.compile(
    r"^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$"
)
EMBED_EMOJI_URL_RE = re.compile(r"/emojis/(\d+)\.([A-Za-z0-9]+)", re.IGNORECASE)
EMBED_AVATAR_USER_ID_RE = re.compile(
    r"/(?:guilds/\d+/users|avatars)/(\d+)/", re.IGNORECASE
)


def load_config(config_path: Path | None) -> dict[str, Any]:
    config = dict(DEFAULT_CONFIG)
    if config_path and config_path.exists():
        with config_path.open("r", encoding="utf-8") as f:
            user_cfg = json.load(f)
        config.update(user_cfg)
    return config


def load_stopwords(path: Path) -> set[str]:
    if not path.exists():
        return set()
    words: set[str] = set()
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            cleaned = line.strip()
            if not cleaned or cleaned.startswith("#"):
                continue
            words.add(cleaned.lower())
    return words


def parse_kst_datetime(raw: str) -> datetime | None:
    """Python 3.10 호환: Z 접미사 및 가변 소수초를 안전하게 파싱해 KST로 변환."""
    if not raw or not isinstance(raw, str):
        return None
    raw = raw.strip()
    m = ISO_RE.match(raw)
    if not m:
        return None
    base, frac, tz = m.groups()
    base = base.replace(" ", "T")
    if frac:
        # Python 3.10 fromisoformat은 3자리 또는 6자리 마이크로초만 허용
        frac_padded = (frac + "000000")[:6]
        normalized = f"{base}.{frac_padded}"
    else:
        normalized = base
    if tz:
        if tz == "Z":
            normalized += "+00:00"
        elif len(tz) == 5 and ":" not in tz:
            normalized += f"{tz[:3]}:{tz[3:]}"
        else:
            normalized += tz
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(KST)


def color_for_member(member_id: str, author_color: str | None) -> str:
    if author_color and re.fullmatch(r"#[0-9a-fA-F]{6}", author_color):
        # 너무 어두운 색은 다크 배경에서 안 보이므로 기본 팔레트로 대체
        r = int(author_color[1:3], 16)
        g = int(author_color[3:5], 16)
        b = int(author_color[5:7], 16)
        luminance = 0.299 * r + 0.587 * g + 0.114 * b
        if luminance >= 75:
            return author_color
    digest = hashlib.sha256(member_id.encode("utf-8")).digest()
    return FALLBACK_PALETTE[digest[0] % len(FALLBACK_PALETTE)]


def compute_longest_streak(sorted_dates: list[str]) -> int:
    if not sorted_dates:
        return 0
    best = 1
    current = 1
    prev = datetime.strptime(sorted_dates[0], "%Y-%m-%d").date()
    for ds in sorted_dates[1:]:
        cur = datetime.strptime(ds, "%Y-%m-%d").date()
        if (cur - prev).days == 1:
            current += 1
            if current > best:
                best = current
        elif cur != prev:
            current = 1
        prev = cur
    return best


def clean_text_for_words(content: str, inline_emojis: list[dict[str, Any]] | None = None) -> str:
    if not content:
        return ""
    text = CODE_BLOCK_RE.sub(" ", content)
    text = INLINE_CODE_RE.sub(" ", text)
    text = URL_RE.sub(" ", text)
    text = MENTION_RE.sub(" ", text)
    text = CUSTOM_EMOJI_RE.sub(" ", text)
    # DiscordChatExporter가 내보내는 :emoji_63:, :etc4: 형태의 이모지 쇼트코드 제거
    if inline_emojis:
        for emoji in inline_emojis:
            code = str(emoji.get("code") or "").strip()
            name = str(emoji.get("name") or "").strip()
            if code:
                text = text.replace(f":{code}:", " ")
            if name and name != code:
                text = text.replace(f":{name}:", " ")
    text = SHORTCODE_RE.sub(" ", text)
    return text.strip()


def extract_text_emojis(content: str, inline_emojis: list[dict[str, Any]]) -> list[tuple[str, str, bool, int]]:
    """(key, name, is_custom, count) 리스트 반환."""
    results: list[tuple[str, str, bool, int]] = []
    seen_custom_ids: set[str] = set()

    if content:
        custom_counts: Counter[tuple[str, str]] = Counter()
        for match in CUSTOM_EMOJI_RE.finditer(content):
            _, name, eid = match.groups()
            custom_counts[(eid, name)] += 1
            seen_custom_ids.add(eid)
        for (eid, name), cnt in custom_counts.items():
            results.append((f"custom:{eid}", name, True, cnt))

    for emoji in inline_emojis or []:
        eid = str(emoji.get("id") or "").strip()
        name = str(emoji.get("name") or "").strip()
        code = str(emoji.get("code") or "").strip()
        is_custom = bool(eid)
        if is_custom:
            if eid in seen_custom_ids:
                continue
            key = f"custom:{eid}"
            label = name or code or eid
            # DiscordChatExporter는 본문에 <:name:id> 대신 :name: 쇼트코드로 저장함
            cnt = 0
            if content:
                if code:
                    cnt = content.count(f":{code}:")
                if cnt == 0 and name and name != code:
                    cnt = content.count(f":{name}:")
            results.append((key, label, True, max(cnt, 1)))
        else:
            # 유니코드 이모지는 DiscordChatExporter에서 name="👍", code="thumbsup" 형태
            symbol = name or code
            if not symbol:
                continue
            cnt = 0
            if content:
                if name:
                    cnt = content.count(name)
                if cnt == 0 and code:
                    cnt = content.count(f":{code}:")
            results.append((symbol, symbol, False, max(cnt, 1)))
    return results


def build_tokenizer(use_kiwi: bool):
    if not use_kiwi:
        print("[안내] 정규식 기반 단어 추출 모드를 사용합니다.")
        return None
    try:
        from kiwipiepy import Kiwi  # type: ignore

        kiwi = Kiwi()
        print("[안내] kiwipiepy 형태소 분석기를 로드했습니다.")
        return kiwi
    except ImportError:
        print(
            "[경고] kiwipiepy가 설치되어 있지 않아 정규식 기반 추출로 대체합니다. "
            "설치: python -m pip install -r scripts/requirements.txt",
            file=sys.stderr,
        )
        return None


def filter_token(token: str, stopwords: set[str], min_len: int) -> str | None:
    t = token.strip().lower()
    if len(t) < min_len:
        return None
    if t in stopwords:
        return None
    if JAMO_ONLY_RE.match(t) or DIGITS_ONLY_RE.match(t):
        return None
    if re.fullmatch(r"[^가-힣a-z0-9]+", t):
        return None
    return t


def tokenize_batch(
    texts: list[str],
    kiwi: Any | None,
    stopwords: set[str],
    min_len: int,
) -> list[list[str]]:
    if not texts:
        return []

    output: list[list[str]] = []
    if kiwi is not None:
        # 명사(NNG, NNP) 및 외국어(SL) 중심 추출 — 채팅 빈도 순위가 가장 깔끔함
        allowed_tags = {"NNG", "NNP", "SL"}
        for tokens in kiwi.tokenize(texts):
            extracted: list[str] = []
            for tok in tokens:
                if tok.tag not in allowed_tags:
                    continue
                cleaned = filter_token(tok.form, stopwords, min_len)
                if cleaned:
                    extracted.append(cleaned)
            output.append(extracted)
    else:
        for text in texts:
            extracted = []
            for raw_word in WORD_TOKEN_RE.findall(text):
                cleaned = filter_token(raw_word, stopwords, min_len)
                if cleaned:
                    extracted.append(cleaned)
            output.append(extracted)
    return output


def make_year_bucket() -> dict[str, Any]:
    return {
        "total_messages": 0,
        "total_chars": 0,
        "total_replies": 0,
        "total_attachments": 0,
        "total_reactions": 0,
        "relay_emoji_count": 0,
        "daily": Counter(),
        "monthly_messages": [0] * 12,
        "monthly_members": [set() for _ in range(12)],
        "heatmap": [[0] * 24 for _ in range(7)],
        "channels": {},
        "words": Counter(),
        "emojis": {},
        "members": {},
    }


def is_emoji_relay_bot(
    author: dict[str, Any], relay_bot_ids: set[str], relay_bot_names: set[str]
) -> bool:
    aid = str(author.get("id") or "").strip()
    if aid and aid in relay_bot_ids:
        return True
    if bool(author.get("isBot")):
        name = str(author.get("name") or "").strip().lower()
        nickname = str(author.get("nickname") or "").strip().lower()
        if name in relay_bot_names or nickname in relay_bot_names:
            return True
    return False


def extract_relay_emojis(embeds: list[dict[str, Any]]) -> list[tuple[str, str, str | None, str | None]]:
    """
    미니쿠다 등 이모지 확대 봇 embed에서 커스텀 이모지 정보 추출.
    반환: [(emoji_id, ext, matched_author_id, author_name), ...]
    """
    results: list[tuple[str, str, str | None, str | None]] = []
    for embed in embeds or []:
        image_obj = embed.get("image") or None
        if not image_obj:
            images = embed.get("images") or []
            if images and isinstance(images, list):
                image_obj = images[0]
        if not isinstance(image_obj, dict):
            continue

        candidate_url = str(image_obj.get("canonicalUrl") or image_obj.get("url") or "")
        match = EMBED_EMOJI_URL_RE.search(candidate_url)
        if not match:
            fallback_url = str(image_obj.get("url") or "")
            match = EMBED_EMOJI_URL_RE.search(fallback_url)
        if not match:
            continue

        emoji_id, ext = match.group(1), match.group(2).lower()
        embed_author = embed.get("author") or {}
        author_name = str(embed_author.get("name") or "").strip() or None
        icon_url = str(
            embed_author.get("iconCanonicalUrl") or embed_author.get("iconUrl") or ""
        )
        uid_match = EMBED_AVATAR_USER_ID_RE.search(icon_url)
        matched_uid = uid_match.group(1) if uid_match else None
        results.append((emoji_id, ext, matched_uid, author_name))
    return results


def ensure_member_bucket(
    bucket: dict[str, Any], member_id: str, name: str, avatar_color: str
) -> dict[str, Any]:
    members = bucket["members"]
    if member_id not in members:
        members[member_id] = {
            "id": member_id,
            "name": name,
            "avatarColor": avatar_color,
            "messages": 0,
            "total_chars": 0,
            "daily": Counter(),
            "monthly": [0] * 12,
            "heatmap": [[0] * 24 for _ in range(7)],
            "replies_sent": 0,
            "replies_received": 0,
            "attachments": 0,
            "reactions_given": 0,
            "reactions_received": 0,
            "relay_emoji_count": 0,
            "channels": Counter(),
            "channel_names": {},
            "words": Counter(),
            "emojis": {},
            "replied_to": Counter(),
            "replied_by": Counter(),
        }
    return members[member_id]


def finalize_year(
    bucket: dict[str, Any],
    member_names_global: dict[str, str],
    custom_emoji_names: dict[str, str],
    config: dict[str, Any],
) -> dict[str, Any]:
    total_messages = bucket["total_messages"]
    total_chars = bucket["total_chars"]
    daily_counter: Counter[str] = bucket["daily"]
    sorted_dates = sorted(daily_counter.keys())
    active_days = len(sorted_dates)

    most_active_date = None
    if daily_counter:
        d_str, d_cnt = daily_counter.most_common(1)[0]
        most_active_date = {"date": d_str, "count": d_cnt}

    monthly = [
        {
            "month": idx + 1,
            "messages": bucket["monthly_messages"][idx],
            "activeMembers": len(bucket["monthly_members"][idx]),
        }
        for idx in range(12)
    ]

    daily = [{"date": d, "messages": daily_counter[d]} for d in sorted_dates]

    channels_list = sorted(
        bucket["channels"].values(),
        key=lambda c: c["messages"],
        reverse=True,
    )
    channels_out = [
        {
            "id": c["id"],
            "name": c["name"],
            "category": c["category"],
            "messages": c["messages"],
            "activeMembers": len(c["members"]),
            "replies": c["replies"],
            "attachments": c["attachments"],
        }
        for c in channels_list
    ]

    top_words = [
        {"word": w, "count": cnt}
        for w, cnt in bucket["words"].most_common(config["topWordsLimit"])
    ]

    emoji_items = sorted(
        bucket["emojis"].values(),
        key=lambda e: e["count"],
        reverse=True,
    )[: config["topEmojisLimit"]]

    top_emojis = [
        {
            "key": e["key"],
            "name": (
                custom_emoji_names.get(e["key"][7:], e["name"])
                if e["isCustom"] and e["key"].startswith("custom:")
                else e["name"]
            ),
            "isCustom": e["isCustom"],
            "count": e["count"],
            "inTextCount": e["inTextCount"],
            "reactionCount": e["reactionCount"],
            "relayCount": e["relayCount"],
        }
        for e in emoji_items
    ]

    members_sorted = sorted(
        bucket["members"].values(),
        key=lambda m: (m["messages"], m["reactions_received"]),
        reverse=True,
    )

    members_out: list[dict[str, Any]] = []
    for rank, m in enumerate(members_sorted, start=1):
        m_daily: Counter[str] = m["daily"]
        m_dates = sorted(m_daily.keys())
        m_most_active = None
        if m_daily:
            md, mc = m_daily.most_common(1)[0]
            m_most_active = {"date": md, "count": mc}

        # 피크 시간 / 요일
        hourly_totals = [sum(m["heatmap"][wd][h] for wd in range(7)) for h in range(24)]
        weekday_totals = [sum(m["heatmap"][wd]) for wd in range(7)]
        peak_hour = max(range(24), key=lambda h: hourly_totals[h]) if m["messages"] > 0 else 0
        peak_weekday = max(range(7), key=lambda wd: weekday_totals[wd]) if m["messages"] > 0 else 0

        fav_channels = [
            {
                "id": cid,
                "name": m["channel_names"].get(cid, cid),
                "messages": cnt,
            }
            for cid, cnt in m["channels"].most_common(config["topChannelsLimit"])
        ]

        m_top_words = [
            {"word": w, "count": cnt}
            for w, cnt in m["words"].most_common(config["topMemberWordsLimit"])
        ]

        m_top_emojis = [
            {
                "key": e["key"],
                "name": (
                    custom_emoji_names.get(e["key"][7:], e["name"])
                    if e["isCustom"] and e["key"].startswith("custom:")
                    else e["name"]
                ),
                "isCustom": e["isCustom"],
                "count": e["count"],
            }
            for e in sorted(m["emojis"].values(), key=lambda x: x["count"], reverse=True)[
                : config["topMemberEmojisLimit"]
            ]
        ]

        top_replied_to = [
            {
                "memberId": tid,
                "name": member_names_global.get(tid, tid),
                "count": cnt,
            }
            for tid, cnt in m["replied_to"].most_common(config["topInteractionsLimit"])
        ]
        top_replied_by = [
            {
                "memberId": tid,
                "name": member_names_global.get(tid, tid),
                "count": cnt,
            }
            for tid, cnt in m["replied_by"].most_common(config["topInteractionsLimit"])
        ]

        share = round((m["messages"] / total_messages) * 100, 1) if total_messages else 0.0
        avg_len = round(m["total_chars"] / m["messages"], 1) if m["messages"] else 0.0

        members_out.append(
            {
                "id": m["id"],
                "name": m["name"],
                "avatarColor": m["avatarColor"],
                "rank": rank,
                "sharePercent": share,
                "summary": {
                    "messages": m["messages"],
                    "activeDays": len(m_dates),
                    "totalChars": m["total_chars"],
                    "avgMessageLength": avg_len,
                    "longestStreakDays": compute_longest_streak(m_dates),
                    "repliesSent": m["replies_sent"],
                    "repliesReceived": m["replies_received"],
                    "attachments": m["attachments"],
                    "reactionsGiven": m["reactions_given"],
                    "reactionsReceived": m["reactions_received"],
                    "relayEmojiCount": m["relay_emoji_count"],
                    "mostActiveDate": m_most_active,
                    "peakHour": peak_hour,
                    "peakWeekday": peak_weekday,
                },
                "monthly": m["monthly"],
                "heatmap": m["heatmap"],
                "favoriteChannels": fav_channels,
                "topWords": m_top_words,
                "topEmojis": m_top_emojis,
                "interactions": {
                    "topRepliedTo": top_replied_to,
                    "topRepliedBy": top_replied_by,
                },
            }
        )

    return {
        "summary": {
            "totalMessages": total_messages,
            "totalChars": total_chars,
            "avgMessageLength": round(total_chars / total_messages, 1) if total_messages else 0.0,
            "activeMembers": len(members_out),
            "activeDays": active_days,
            "avgMessagesPerActiveDay": round(total_messages / active_days, 1) if active_days else 0.0,
            "longestStreakDays": compute_longest_streak(sorted_dates),
            "mostActiveDate": most_active_date,
            "totalReplies": bucket["total_replies"],
            "totalAttachments": bucket["total_attachments"],
            "totalReactions": bucket["total_reactions"],
            "relayEmojiCount": bucket["relay_emoji_count"],
        },
        "monthly": monthly,
        "daily": daily,
        "heatmap": bucket["heatmap"],
        "channels": channels_out,
        "topWords": top_words,
        "topEmojis": top_emojis,
        "members": members_out,
    }


def record_emoji(
    store: dict[str, dict[str, Any]],
    key: str,
    name: str,
    is_custom: bool,
    count: int,
    kind: str,
) -> None:
    if key not in store:
        store[key] = {
            "key": key,
            "name": name,
            "isCustom": is_custom,
            "count": 0,
            "inTextCount": 0,
            "reactionCount": 0,
            "relayCount": 0,
        }
    store[key]["count"] += count
    if kind == "text":
        store[key]["inTextCount"] += count
    elif kind == "reaction":
        store[key]["reactionCount"] += count
    elif kind == "relay":
        store[key]["relayCount"] += count


def main() -> None:
    parser = argparse.ArgumentParser(description="DiscordChatExporter JSON -> Wrapped 통계 JSON 집계")
    parser.add_argument(
        "--config",
        type=str,
        default=str(ROOT_DIR / "scripts" / "config.json"),
        help="설정 JSON 경로 (기본값: scripts/config.json, 없으면 기본 설정 사용)",
    )
    parser.add_argument("--raw-dir", type=str, default=None, help="원본 JSON 폴더 경로 재정의")
    parser.add_argument("--out", type=str, default=None, help="출력 stats.json 경로 재정의")
    parser.add_argument("--no-kiwi", action="store_true", help="kiwipiepy 대신 정규식 토큰화 사용")
    args = parser.parse_args()

    config = load_config(Path(args.config))
    raw_dir = Path(args.raw_dir) if args.raw_dir else ROOT_DIR / config["rawDataDir"]
    output_file = Path(args.out) if args.out else ROOT_DIR / config["outputFile"]
    stopwords_file = ROOT_DIR / config["stopwordsFile"]

    if not raw_dir.exists():
        print(f"[오류] 원본 데이터 폴더를 찾을 수 없습니다: {raw_dir}", file=sys.stderr)
        sys.exit(1)

    json_files = sorted(raw_dir.rglob("*.json"))
    if not json_files:
        print(f"[오류] {raw_dir} 내에 JSON 파일이 없습니다.", file=sys.stderr)
        sys.exit(1)

    stopwords = load_stopwords(stopwords_file)
    exclude_bots = bool(config["excludeBots"])
    relay_bot_ids = set(str(x).strip() for x in config.get("emojiRelayBotIds", []))
    relay_bot_names = set(str(x).strip().lower() for x in config.get("emojiRelayBotNames", []))
    excluded_channels = set(str(x) for x in config["excludedChannelIds"])
    excluded_members = set(str(x) for x in config["excludedMemberIds"])
    included_types = set(config["includedMessageTypes"])
    min_word_len = int(config["minWordLength"])

    print(f"[1/4] JSON 파일 {len(json_files)}개 스캔 및 중복 메시지 제거 중...")

    dedup_messages: dict[str, dict[str, Any]] = {}
    dedup_relay_records: dict[str, dict[str, Any]] = {}
    msg_author_lookup: dict[str, str] = {}
    member_meta: dict[str, dict[str, str]] = {}
    member_latest_ts: dict[str, datetime] = {}
    member_name_aliases: dict[str, set[str]] = defaultdict(set)
    custom_emoji_names: dict[str, str] = {}
    server_name = str(config.get("serverName") or "").strip()
    channel_ids_seen: set[str] = set()
    skipped_duplicates = 0
    skipped_invalid_ts = 0

    for fp in json_files:
        with fp.open("r", encoding="utf-8") as f:
            try:
                data = json.load(f)
            except json.JSONDecodeError as exc:
                print(f"[경고] JSON 파싱 실패 ({fp}): {exc}", file=sys.stderr)
                continue

        guild = data.get("guild") or {}
        if not server_name and guild.get("name"):
            server_name = str(guild["name"])

        channel = data.get("channel") or {}
        channel_id = str(channel.get("id") or fp.stem)
        if channel_id in excluded_channels:
            continue
        channel_name = str(channel.get("name") or fp.stem)
        channel_category = channel.get("category") or None
        messages = data.get("messages") or []

        for msg in messages:
            msg_id = str(msg.get("id") or "")
            if not msg_id:
                continue
            if msg_id in dedup_messages or msg_id in dedup_relay_records:
                skipped_duplicates += 1
                continue

            author = msg.get("author") or {}
            author_id = str(author.get("id") or "")
            if not author_id:
                continue

            # 미니쿠다(이모지 확대 봇) 예외 처리:
            # 일반 메시지·단어 집계에서 제외하고 embed 내 커스텀 이모지만 별도 수집
            if is_emoji_relay_bot(author, relay_bot_ids, relay_bot_names):
                dt_kst = parse_kst_datetime(str(msg.get("timestamp") or ""))
                if dt_kst is None:
                    skipped_invalid_ts += 1
                    continue
                relay_items = extract_relay_emojis(msg.get("embeds") or [])
                if relay_items:
                    channel_ids_seen.add(channel_id)
                    dedup_relay_records[msg_id] = {
                        "dt": dt_kst,
                        "channel_id": channel_id,
                        "items": relay_items,
                    }
                continue

            if exclude_bots and bool(author.get("isBot")):
                continue
            if author_id in excluded_members:
                continue

            msg_type = str(msg.get("type") or "Default")
            if msg_type not in included_types:
                continue

            dt_kst = parse_kst_datetime(str(msg.get("timestamp") or ""))
            if dt_kst is None:
                skipped_invalid_ts += 1
                continue

            raw_name = str(author.get("name") or "").strip()
            raw_nick = str(author.get("nickname") or "").strip()
            display_name = raw_nick or raw_name or author_id
            color = color_for_member(author_id, author.get("color"))

            if raw_name:
                member_name_aliases[raw_name.lower()].add(author_id)
            if raw_nick:
                member_name_aliases[raw_nick.lower()].add(author_id)

            if author_id not in member_latest_ts or dt_kst >= member_latest_ts[author_id]:
                member_latest_ts[author_id] = dt_kst
                member_meta[author_id] = {"name": display_name, "avatarColor": color}

            msg_author_lookup[msg_id] = author_id
            channel_ids_seen.add(channel_id)

            dedup_messages[msg_id] = {
                "dt": dt_kst,
                "author_id": author_id,
                "channel_id": channel_id,
                "channel_name": channel_name,
                "channel_category": channel_category,
                "content": str(msg.get("content") or ""),
                "type": msg_type,
                "reference": msg.get("reference") or {},
                "attachments": msg.get("attachments") or [],
                "inlineEmojis": msg.get("inlineEmojis") or [],
                "reactions": msg.get("reactions") or [],
            }

    records = sorted(dedup_messages.values(), key=lambda r: r["dt"])
    relay_records = sorted(dedup_relay_records.values(), key=lambda r: r["dt"])
    total_relay_items = sum(len(r["items"]) for r in relay_records)
    print(
        f"      유효 메시지 {len(records):,}건 / 이모지 확대 봇 치환 {total_relay_items:,}건 "
        f"(중복 제거 {skipped_duplicates:,}건, 타임스탬프 오류 {skipped_invalid_ts:,}건)"
    )

    if not records:
        print("[오류] 집계할 유효 메시지가 없습니다.", file=sys.stderr)
        sys.exit(1)

    print(f"[2/4] 단어 추출 실행 중... (불용어 {len(stopwords)}개)")
    kiwi = build_tokenizer(use_kiwi=(bool(config["useKiwi"]) and not args.no_kiwi))
    cleaned_texts = [clean_text_for_words(r["content"], r["inlineEmojis"]) for r in records]
    tokenized_records = tokenize_batch(cleaned_texts, kiwi, stopwords, min_word_len)

    print("[3/4] KST 연도별 / 전체 누적 통계 집계 중...")
    year_buckets: dict[str, dict[str, Any]] = defaultdict(make_year_bucket)
    all_bucket = make_year_bucket()
    member_names_global = {mid: meta["name"] for mid, meta in member_meta.items()}

    for rec, words in zip(records, tokenized_records):
        dt: datetime = rec["dt"]
        year_key = str(dt.year)
        month_idx = dt.month - 1
        weekday = dt.weekday()  # 0=월 .. 6=일
        hour = dt.hour
        date_str = dt.strftime("%Y-%m-%d")

        author_id = rec["author_id"]
        meta = member_meta[author_id]
        content = rec["content"]
        char_len = len(content)
        is_reply = rec["type"] == "Reply"
        reply_target_id: str | None = None
        if is_reply:
            ref_msg_id = str((rec["reference"] or {}).get("messageId") or "")
            if ref_msg_id and ref_msg_id in msg_author_lookup:
                cand = msg_author_lookup[ref_msg_id]
                if cand != author_id:
                    reply_target_id = cand

        att_count = len(rec["attachments"])
        text_emojis = extract_text_emojis(content, rec["inlineEmojis"])
        reactions = rec["reactions"]

        target_buckets = [year_buckets[year_key], all_bucket]
        for b in target_buckets:
            b["total_messages"] += 1
            b["total_chars"] += char_len
            b["daily"][date_str] += 1
            b["monthly_messages"][month_idx] += 1
            b["monthly_members"][month_idx].add(author_id)
            b["heatmap"][weekday][hour] += 1
            if is_reply:
                b["total_replies"] += 1
            b["total_attachments"] += att_count

            ch_id = rec["channel_id"]
            if ch_id not in b["channels"]:
                b["channels"][ch_id] = {
                    "id": ch_id,
                    "name": rec["channel_name"],
                    "category": rec["channel_category"],
                    "messages": 0,
                    "members": set(),
                    "replies": 0,
                    "attachments": 0,
                }
            ch = b["channels"][ch_id]
            ch["messages"] += 1
            ch["members"].add(author_id)
            if is_reply:
                ch["replies"] += 1
            ch["attachments"] += att_count

            m = ensure_member_bucket(b, author_id, meta["name"], meta["avatarColor"])
            m["messages"] += 1
            m["total_chars"] += char_len
            m["daily"][date_str] += 1
            m["monthly"][month_idx] += 1
            m["heatmap"][weekday][hour] += 1
            m["channels"][ch_id] += 1
            m["channel_names"][ch_id] = rec["channel_name"]
            m["attachments"] += att_count
            if is_reply:
                m["replies_sent"] += 1
                if reply_target_id and reply_target_id in member_meta:
                    tmeta = member_meta[reply_target_id]
                    tm = ensure_member_bucket(b, reply_target_id, tmeta["name"], tmeta["avatarColor"])
                    tm["replies_received"] += 1
                    m["replied_to"][reply_target_id] += 1
                    tm["replied_by"][author_id] += 1

            for w in words:
                b["words"][w] += 1
                m["words"][w] += 1

            for e_key, e_name, e_custom, e_cnt in text_emojis:
                if e_custom and e_key.startswith("custom:") and e_name:
                    custom_emoji_names[e_key[7:]] = e_name
                record_emoji(b["emojis"], e_key, e_name, e_custom, e_cnt, "text")
                record_emoji(m["emojis"], e_key, e_name, e_custom, e_cnt, "text")

            for rx in reactions:
                rx_emoji = rx.get("emoji") or {}
                rx_id = str(rx_emoji.get("id") or "").strip()
                rx_name = str(rx_emoji.get("name") or "").strip()
                rx_code = str(rx_emoji.get("code") or "").strip()
                is_custom = bool(rx_id)
                if is_custom and (rx_name or rx_code):
                    custom_emoji_names[rx_id] = rx_name or rx_code
                # 유니코드 이모지 리액션도 name="👍", code="thumbsup" 형태이므로 name 우선
                key = f"custom:{rx_id}" if is_custom else (rx_name or rx_code)
                label = (rx_name or rx_code or rx_id) if is_custom else (rx_name or rx_code)
                if not key:
                    continue
                rx_count = int(rx.get("count") or 0)
                if rx_count <= 0:
                    continue
                b["total_reactions"] += rx_count
                m["reactions_received"] += rx_count
                record_emoji(b["emojis"], key, label, is_custom, rx_count, "reaction")

                rx_users = rx.get("users") or []
                for u in rx_users:
                    uid = str(u.get("id") or "")
                    if not uid:
                        continue
                    if exclude_bots and bool(u.get("isBot")):
                        continue
                    if uid in excluded_members:
                        continue
                    if uid not in member_meta:
                        uname = str(u.get("nickname") or u.get("name") or uid).strip()
                        member_meta[uid] = {
                            "name": uname,
                            "avatarColor": color_for_member(uid, u.get("color")),
                        }
                        member_names_global[uid] = uname
                    umeta = member_meta[uid]
                    um = ensure_member_bucket(b, uid, umeta["name"], umeta["avatarColor"])
                    um["reactions_given"] += 1
                    record_emoji(um["emojis"], key, label, is_custom, 1, "reaction")

    # 미니쿠다 등 이모지 확대 봇 별도 집계 (일반 메시지 수 / 단어 빈도에 합산하지 않음)
    relay_matched_member = 0
    relay_unmatched = 0
    for rrec in relay_records:
        dt = rrec["dt"]
        year_key = str(dt.year)
        target_buckets = [year_buckets[year_key], all_bucket]

        for emoji_id, _ext, avatar_uid, embed_author_name in rrec["items"]:
            e_key = f"custom:{emoji_id}"
            e_label = custom_emoji_names.get(emoji_id, f"emoji_{emoji_id}")

            matched_member_id: str | None = None
            if avatar_uid and avatar_uid in member_meta and avatar_uid not in excluded_members:
                matched_member_id = avatar_uid
            elif embed_author_name:
                candidates = member_name_aliases.get(embed_author_name.lower(), set())
                # 동명이인 충돌 방지: 정확히 1명일 때만 보조 매칭
                if len(candidates) == 1:
                    only_id = next(iter(candidates))
                    if only_id in member_meta and only_id not in excluded_members:
                        matched_member_id = only_id

            if matched_member_id:
                relay_matched_member += 1
            else:
                relay_unmatched += 1

            for b in target_buckets:
                b["relay_emoji_count"] += 1
                record_emoji(b["emojis"], e_key, e_label, True, 1, "relay")
                if matched_member_id and matched_member_id in b["members"]:
                    mb = b["members"][matched_member_id]
                    mb["relay_emoji_count"] += 1
                    record_emoji(mb["emojis"], e_key, e_label, True, 1, "relay")

    if relay_records:
        print(
            f"      이모지 확대 봇 매칭: 멤버 연결 {relay_matched_member:,}건 / "
            f"미매칭(서버 합계만 반영) {relay_unmatched:,}건"
        )

    sorted_years = sorted(year_buckets.keys(), reverse=True)
    years_output: dict[str, Any] = {}
    available_years = list(sorted_years)
    for yk in sorted_years:
        years_output[yk] = finalize_year(
            year_buckets[yk], member_names_global, custom_emoji_names, config
        )

    if len(sorted_years) > 1:
        available_years.append("all")
        years_output["all"] = finalize_year(
            all_bucket, member_names_global, custom_emoji_names, config
        )

    payload = {
        "meta": {
            "generatedAt": datetime.now(KST).isoformat(timespec="seconds"),
            "timezone": "Asia/Seoul",
            "serverName": server_name or "Discord Server",
            "availableYears": available_years,
            "channelCount": len(channel_ids_seen),
            "excludedBots": exclude_bots,
            "tokenizer": "kiwipiepy" if kiwi is not None else "regex",
            "isSampleData": False,
        },
        "years": years_output,
    }

    output_file.parent.mkdir(parents=True, exist_ok=True)
    with output_file.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = output_file.stat().st_size / 1024
    print(f"[4/4] 완료! 출력: {output_file} ({size_kb:.1f} KB)")
    print(f"      집계 연도(KST): {', '.join(available_years)}")
    for yk in sorted_years:
        s = years_output[yk]["summary"]
        print(
            f"      - {yk}: 메시지 {s['totalMessages']:,}건 / "
            f"멤버 {s['activeMembers']}명 / 활성일 {s['activeDays']}일"
        )


if __name__ == "__main__":
    main()
