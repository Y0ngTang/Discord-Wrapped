# Discord Wrapped

DiscordChatExporter로 추출한 채널별 JSON을 **한국 시간(KST, UTC+9)** 기준으로 사전 집계해 보여주는 정적 웹사이트입니다.  
DB, 백엔드 API, 로그인 없이 GitHub + **Cloudflare Pages**로 바로 배포할 수 있습니다.

## 개인정보 및 원본 보호 원칙
- 원본 채팅 로그(`raw-data/`)는 `.gitignore`에 등록되어 Git 및 웹 번들에 절대 포함되지 않습니다.
- 집계 결과(`src/data/stats.json`)에는 메시지 원문, 첨부파일 URL, 아바타 URL이 포함되지 않습니다.

## 폴더 구조
- `raw-data/`: DiscordChatExporter 원본 채널별 JSON 위치 (`.gitignore`)
- `scripts/aggregate.py`: 전처리 및 KST 집계 스크립트 (`kiwipiepy` 형태소 분석기 지원)
- `scripts/stopwords.txt`: 한국어/영어 불용어 사전 (한 줄에 하나, `#` 주석)
- `scripts/config.example.json`: 선택 설정 예시 (`scripts/config.json`으로 복사해 사용 가능)
- `scripts/generate_sample.py`: 개발/검증용 샘플 JSON 생성기
- `src/data/stats.json`: 프론트엔드에서 불러오는 사전 집계 데이터

## 사용 방법

### 1. Python 패키지 설치 (최초 1회)
```bash
python -m pip install -r scripts/requirements.txt
```

### 2. 실제 데이터 집계
1. DiscordChatExporter에서 추출한 JSON 파일들을 `raw-data/` 폴더에 넣습니다. (연도별 하위 폴더가 있어도 재귀 탐색합니다.)
   - 파일명이 아닌 `timestamp`를 KST(UTC+9)로 변환해 연도를 재분류합니다.
   - `message.id` 기준으로 중복을 제거하므로 1월 1일 경계 오버랩이 있어도 안전합니다.
   - **미니쿠다(이모지 확대 봇)**(`author.id == "595258464729825290"`) 메시지는 일반 메시지 수·단어 빈도에서 제외하고, `embeds[].image.canonicalUrl`/`url`의 `/emojis/<id>.<ext>`를 커스텀 이모지 통계 및 별도 `relayEmojiCount` 필드로 집계합니다. (`embeds[].author.iconCanonicalUrl`의 유저 ID로 1차 매칭 후, 없으면 `embeds[].author.name` 단일 일치로 보조 매칭)
2. 불용어나 봇/채널 제외 설정이 필요하면 `scripts/stopwords.txt` 또는 `scripts/config.json`(`config.example.json` 복사)을 수정합니다.
3. 집계 실행:
```bash
python scripts/aggregate.py
```
`kiwipiepy` 없이 빠르게 돌리고 싶다면 `--no-kiwi` 옵션을 사용할 수 있습니다.

### 3. 샘플 데이터 재생성 (선택)
```bash
python scripts/generate_sample.py
python scripts/aggregate.py
```

### 4. 프론트엔드 실행 및 빌드
```bash
npm install
npm run dev      # 로컬 개발 서버
npm run build    # Cloudflare Pages 배포용 정적 빌드 (dist/)
```

## Cloudflare Pages 배포 설정
- `src/data/stats.json`은 `.gitignore`로 Git에서 제외되어 있습니다.
- 로컬에서 집계(`python scripts/aggregate.py`) 후 `npm run build`를 실행하고, 생성된 **`dist/` 폴더를 Cloudflare Pages에 Direct Upload**로 배포하세요.
- Git 연동 자동 빌드를 쓰려면 비공개 저장소에서 `stats.json` 추적을 다시 켜면 됩니다.
