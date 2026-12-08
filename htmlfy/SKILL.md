---
name: htmlfy
description: 요청 내용(조사 정리, 기획·스펙 정의서, 전후 비교, 보고서)을 단독 실행 HTML 문서로 만들어 대상 프로젝트 저장소 docs/에 저장·검증·로컬 커밋하고 로컬 문서 허브(설정 시) 또는 브라우저로 띄워 보여 준다. 사용자가 "htmlfy", "html 문서화", "html로 만들어줘/정리해줘/띄워줘/보여줘", "문서로 보기 좋게 만들어줘", "전후 비교 페이지" 등을 말하면 반드시 이 스킬을 쓴다. 예 - LiveKit 정리 문서, ficside 기사 전후 비교, 소곤 유료·무료 기능 스펙 정의서. 디자인 시안·목업 여러 개를 보여 달라는 요청("시안 N개", "시안 뽑아줘", "lookfy")은 lookfy 스킬이 맡는다. 단순 마크다운 답변, 운영 사이트 페이지 구현, 외부 공유용 게시만 요청한 경우는 제외.
---

# htmlfy — 요청 내용을 HTML 문서로 만들어 보여 주기

## 환경 (처음 한 번 확인)
- 경로·허브·열기 명령 등은 설정에서 읽는다(환경 변수 > `~/.config/agent-skills/config.json` > 기본값). 값·출처: `node <htmlfy>/scripts/config.cjs`(값 하나: `--get <키>`), 의존 점검: `node <htmlfy>/scripts/doctor.cjs`. `<htmlfy>`는 이 스킬 폴더(보통 `~/.claude/skills/htmlfy`). 키 설명은 저장소 README "설정".
- 설정 `nodeSetup`이 있으면 node 명령 전에 실행한다(예: nvm 전환). 없으면 PATH의 node(18+)를 쓴다.
- 운영 저장소(`agencyDir`)가 있으면 그 AGENTS.md·`templates/`·역할 파일·티켓 정책을 따른다. 없으면 `references/default-handoff.md` 내장 양식을 쓰고, 위임 구조가 없으면 에이전트가 직접 모든 단계를 수행한다.
- 설정 `excludePaths` 하위는 대상·참조로 쓰지 않는다.
- 이 문서의 `~/.claude/skills/<스킬>` 경로는 설치 위치를 뜻한다. 다른 곳(`install.sh --target`, Codex 등)에 설치했으면 그 경로로 바꿔 읽는다.
- 파일 이름·작성일의 날짜·시각 기본은 KST(Asia/Seoul)다. 사용자·프로젝트가 다른 시간대를 정했으면 그 시간대를 쓰고 문서에 표기한다.
- 보고 형식 기본은 "핵심 요약 → 상세 내용" 두 섹션(한국어)이다. 운영 저장소·사용자가 다른 형식을 정했으면 그것을 따른다.

## 0. 누가 쓰는가
- 운영 저장소에 위임 규칙이 있으면 따른다(작성자 환경: 접수 비서는 직접 작성하지 않고 해당 역할 — 조사=researcher, 스펙·기획=pm 등, 시안은 lookfy 스킬 — 하위 에이전트(Agent 도구)에 `<agencyDir>/templates/agent-handoff.md` 양식으로 위임). 양식이 없으면 `references/default-handoff.md`.
- 인계에 반드시: 작업 ID, 대상 저장소 경로, 그 저장소에서 읽을 문서(AGENTS.md/CLAUDE.md, 관련 docs·결정 기록), 사용자 결정 원문과 출처, 아래 1~6단계와 완료 조건, 보고 양식.
- 실행 에이전트(인계받은 쪽)가 아래 단계를 수행한다.

## 1. 대상 프로젝트와 저장 위치
- 등록부(설정 `projectsJson`)가 있으면 그 `path`로 저장소를 찾는다. 없으면 현재 git 저장소에 둔다. 프로젝트는 대화 맥락으로 판단하고 정말 모를 때만 (비서가 있으면 비서를 통해) 묻는다.
- 여러 프로젝트 공통 운영 문서만 운영 저장소(`agencyDir`)에 둔다. `excludePaths` 하위는 대상·참조로 쓰지 않는다.
- 작업 전 경로·브랜치·미커밋 변경을 확인하고 남의 변경은 건드리지 않는다.
- 파일: `docs/<종류>/YYYY-MM-DD-<slug>.html` (날짜는 KST)

| 종류 | 폴더 |
|---|---|
| 조사·기술 정리 | docs/research |
| 기획·스펙·정책 | docs/product |
| 디자인 시안(lookfy 스킬) | docs/design |
| 보고·전후 비교 | docs/reports |

  허브(설정 `hubUrl`)는 `docs/`·`knowledge/` 아래만 서빙하므로 그 밖에 두지 않는다(허브가 없어도 같은 위치를 쓴다).

## 2. 문서 규칙
- 한국어. 맨 위 **핵심 요약**(결과·결론, 사용자 할 일/결정 필요) → **상세 내용**.
- 단독 실행: CSS/JS 인라인, 외부 폰트·CDN·이미지 요청 없음. 이미지는 같은 폴더 상대 경로.
- `:root` 색 토큰 + `prefers-color-scheme: dark` 대응. `body` 배경 명시.
- **진한 그림자 금지**(사용자 지시 2026-12-07 "* 나: 모든 버튼을 옅은 1px로 바꿉니다. -> 굵고 검은 그림자는 시선을 빼앗는 느낌이야. 앞으로 모든 ui에서 하지 말아줘.", SEC-AGENCY-RULES-0032): 굵고 진한(검은) 그림자를 쓰지 않는다. 필요하면 옅은 1px 수준(예 `0 1px 2px rgba(0,0,0,.06)`)만 쓰고, 카드·패널·토스트처럼 떠 있는 요소는 테두리와 배경으로 구분한다. lookfy 시안·dcfy 문서와 문서에 넣는 이미지에도 같다.
- 휴대폰 폭(390px)에서 가로 스크롤 없음: 넓은 표는 `overflow-x:auto` 래퍼 또는 카드로 전환, 긴 URL·코드는 `overflow-wrap:anywhere`.
- 컴팩트하고 읽기 쉬운 표/카드, 목차가 길면 상단 앵커 목록.
- 근거·출처 표기: 파일 경로, 결정 번호, URL, 조사일. 사실을 추정하지 않고 확인 못 한 것은 "미확인"으로 표시.
- 스펙·기획·결정 문서는 `[사용자 확인]`/`[제안]` 배지로 구분하고 범례를 둔다. 사용자 확인 근거(날짜·원문 출처)를 붙인다.
- 결정 필요 항목은 선택지 + 추천안(이유 한 줄).
- 모든 htmlfy 문서 head에 `assets/favicon.svg`를 인라인 data URI(`<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,...">`, URL 인코딩)로 넣는다(단독 실행 유지). 문서 자체에 다른 favicon이 필요한 시안 문서는 예외로 한다.
- 비밀값·토큰·개인정보를 넣지 않는다.
- 문서 하단에 작성일, 작업 ID, 원본 경로를 적는다.
- **제목 복사**(사용자 지시 2026-12-03 "htmlfy의 문서 제목 클릭 및 제목 옆에 복사 버튼을 둬서 어떤 문서인지 파일명과 문서 제목이 복사되게 해줘", 이어서 사용자 지시 2026-12-03 "lookfy, dcfy도 문서 타이틀 정보 복사되는거 동일하게 해줘.", OPS-AGENCY-HTMLFY_SKILL-0001): htmlfy·lookfy·dcfy가 같은 부품을 쓴다(lookfy·dcfy는 build가 자동으로 넣음, 공용 도우미 `scripts/lib/title-copy.cjs`). 토스트는 화면 위쪽에 뜬다(lookfy·dcfy 하단 패널과 겹치지 않게). 모든 htmlfy 문서는 제목(h1) 옆에 복사 버튼을 둔다. 손으로 쓴 문서도 저장한 뒤 아래 한 줄로 부품을 넣는다(여러 번 실행해도 하나만 남고, 부품이 바뀌면 다시 실행해 갱신).
  ```bash
  node ~/.claude/skills/htmlfy/scripts/add-title-copy.cjs <문서.html> --path <저장소 안 경로> --repo <저장소 이름>
  ```
  - 부품 원본: `assets/title-copy.css`·`assets/title-copy.js`. 문서 head에 표시 주석 `<!-- htmlfy:title-copy:start/end -->`로 인라인되고 `<meta name="htmlfy-path">`·`<meta name="htmlfy-repo">`가 들어간다. 제목은 첫 `h1`(또는 `data-hf-title`이 붙은 요소)이다.
  - 제목을 누르거나 버튼을 누를 때만(클릭·Enter·Space) 복사한다. 복사 내용:
    - 1줄: 문서 제목
    - 2줄: `문서: <저장소> <경로>`(meta가 없으면 파일 이름만)
    - 3줄: `주소: <허브 URL>`(http·https로 열었을 때만)
  - 커서 옆 '복사' 표시(사용자 지시 2026-12-07 "문서제목에 마우스 올리면 마우스 옆에 + 표시가 나와. 보사 표시 나오게 해줘." / "복사표시", OPS-AGENCY-HTMLFY_SKILL-0006): 제목·버튼 커서는 pointer다('+' 모양의 copy 커서는 쓰지 않는다). 마우스·펜으로 제목 글자 위에 있으면 커서 오른쪽 아래에 작은 '복사' 표시가 따라 붙는다. 그 자리가 화면 밖이거나 복사 버튼과 겹치면 커서 왼쪽 아래 → 오른쪽 위 → 왼쪽 위 → 커서 옆 같은 높이 → 화면 안으로 당긴 위·아래 → 버튼 옆 순으로 옮겨, 표시가 버튼을 가리지 않게 한다. 떠 있는 토스트(제목 복사·dcfy·lookfy 알림)도 같은 방식으로 피한다. 피할 자리가 하나도 없으면(예: 스크롤해서 제목이 화면 위 끝에 걸린 경우) 표시를 숨긴다. 테스트는 제목 전체를 4px 간격으로 훑어 겹침 0을 확인하며, 맨 위 상태뿐 아니라 스크롤한 상태(제목이 화면 위 6px)와 토스트가 떠 있는 상태도 본다. 복사 버튼 위, 누르는 중, 글자 선택 중, 스크롤, 터치에서는 숨긴다. 키보드로 버튼에 포커스(focus-visible)가 가면 버튼 옆에 같은 표시를 띄운다(Safari는 기본 설정에서 Option+Tab으로 버튼에 간다). 표시는 aria-hidden이고 복사 동작·알림 문구는 그대로다.
  - 제목 글자 선택을 막지 않는다: 드래그(누른 곳에서 5px 넘게 움직임), 두 번·세 번 누르기(단어·줄 선택), 제목 안 선택 글자가 있으면 복사하지 않는다. 한 번 누르기는 280ms 기다렸다가 복사해 두 번 누르기와 구분한다. 제목은 heading 그대로 두고(포커스 대상 아님), 키보드 사용자는 버튼(접근성 라벨 "문서 제목과 파일 경로 복사")으로 복사한다.
  - 버튼 모양(사용자 선택 2026-12-04, 원문 "선택: 09 올리면 나타나는 아이콘", OPS-AGENCY-HTMLFY_SKILL-0003): 글자 '복사' 대신 복사 아이콘(인라인 SVG, 외부 요청 없음)이다. 마우스·트랙패드 기기에서는 평소 흐리게(투명도 .25) 두고, 제목 줄에 마우스를 올리거나 키보드로 버튼에 포커스하면(`:focus-visible`) 또렷하게 보인다. 터치 기기(`hover: none` 또는 `pointer: coarse`)에서는 항상 또렷하고 누르기 영역이 40px이다. 흐릴 때도 display·visibility를 바꾸지 않아 탭 순서·화면 읽기 도구에서 그대로 접근된다. 복사가 성공하면 1.8초 동안 체크 아이콘(초록)으로 바뀌고, 실패하면 아이콘은 그대로 두고 오류 토스트만 띄운다.
  - 버튼 위치(사용자 지시 2026-12-06 "htmlfy, lookfy, dcfy 에 대해 문서 제목 끝에 멀리에 복사 버튼이 있는데 제목 문자열 마지막 바로 옆에 복사버튼이 위치하게 해줘", OPS-AGENCY-HTMLFY_SKILL-0005): 줄 오른쪽 끝이 아니라 제목 마지막 글자 바로 뒤(인라인)에 둔다. 제목이 여러 줄이면 마지막 줄 끝이다. 마지막 단어(12자가 넘으면 마지막 글자)와 버튼을 `.hf-tc-tail`(nowrap)로 묶어 버튼만 다음 줄로 떨어지지 않는다. 마지막 글자가 링크·코드·버튼(`a`·`code`·`button`) 안이면 버튼을 그 요소 안이 아니라 바로 뒤에 붙이고, 줄바꿈은 단어 결합 문자(CSS 생성 내용, 복사 내용에 안 들어감)로 막는다. 버튼이 제목 안에 들어가므로 제목 요소(h1~h6·role=heading)에는 `aria-label`(제목 글자)을 붙여 화면 읽기 도구가 제목을 읽을 때 버튼 라벨이 섞이지 않게 한다(이미 이름이 있으면 둔다. `[data-hf-title]`이 일반 div·span이면 붙이지 않는다). 버튼 클릭은 제목 누르기로 번지지 않는다(한 번만 복사).
  - 성공·실패 토스트(role=status)를 띄우고, `navigator.clipboard`가 안 되면 execCommand로 다시 시도한다. 색은 부품 전용 토큰(`--hf-tc-*`)이라 문서 토큰과 겹치지 않는다.
  - 검사: verify가 `titleCopy`(버튼·제목 옆·경로 meta)를 보고한다(없으면 안내만). 동작은 `node ~/.claude/skills/htmlfy/tests/test-title-copy.cjs <문서.html>`로 확인한다(아이콘 버튼 기본 흐림·마우스 올림·Tab focus-visible·터치 항상 또렷·성공 체크와 복귀·실패 시 체크 없음, 포커스만으로 복사 안 됨, 클릭·Enter·Space·제목 누르기 복사, 드래그·두 번 누르기 복사 안 됨, 폴백, 1280·390 × 라이트·다크 넘침 0·대비 AA). 주입 스크립트는 `node ~/.claude/skills/htmlfy/tests/test-add-title-copy.cjs`로 확인한다(부품이 이미 있는 문서에 다시 실행해도 head의 경로·저장소 meta가 정확히 1개, 주석·script 안 meta 예시는 무시 — 2026-12-05 결함 회귀).

## 2-1. 시안 문서 → lookfy 스킬
디자인 시안·목업을 보여 주는 문서는 **lookfy 스킬**(`~/.claude/skills/lookfy/SKILL.md`)을 따른다. 시안 규칙(개수 그대로·기본 30, 서로 다른 방향, 핵심 요약·비교표·현재안·시안 카드·봐야 할 포인트, 포인트 버튼은 필요한 경우만, 카드별 선택 버튼+의견 입력, 하단 프롬프트 실시간 작성·복사 버튼, 라운드 2 반영표·조합 분석, 넘침 0)과 부품(`lookfy/assets/focus-points.*`, `lookfy/assets/mockup-picker.*`)·검사 스크립트의 원본은 그 스킬 한 곳이며 여기에 복제하지 않는다. htmlfy 문서 안에 시안 비교가 일부 들어가는 경우에도 그 부분은 lookfy 규칙과 부품을 쓴다.

## 2-2. 예시 이미지 기본 포함 (htmlfy·dcfy·lookfy 공통)
사용자 지시(2026-12-01): "lookfy dcfy htmlfy는 각 예시 이미지도 같이 넣으면 좋겠어".
- **기본**: 문서가 설명하는 대상이 있으면 그 대상의 이미지를 최소 1개 넣는다. 대상은 화면, 흐름, 구조, 전후 변화 등이다.
  - 화면이면 화면 캡처 png를 넣는다.
  - 흐름이나 구조면 도식을 넣는다. 도식은 인라인 SVG로 그리고 색 토큰을 써서 다크 모드에 맞춘다.
  - 전후 비교면 같은 조건으로 캡처한 전·후 한 쌍을 넣는다.
  - 이미지는 그 내용을 설명하는 본문 바로 옆에 두고 캡션을 단다.
- **예외**: 이미지가 의미 없는 문서에는 억지로 넣지 않는다.
  - 해당하는 경우: 승인 여부만 묻는 문서, 글·문구 시안(예: 홍보글), 정책 문구 정리, 숫자 표가 내용의 전부인 보고.
  - 이때 보고에 "이미지 없음(사유)"를 적는다.
- **만들기**: `node ~/.claude/skills/htmlfy/scripts/shot.cjs <입력.html|http://127.0.0.1:포트/경로> <출력.png> [--selector <CSS>] [--width 390] [--height 844] [--scale 2] [--dark] [--hide <CSS>]`
  - 한 영역을 png로 저장한다. 저장하기 전에 이미지 안 글자 넘침을 검사하고, 넘치면 실패하며 파일을 남기지 않는다.
  - 검사 대상: 잘린 상자, 말줄임, 줄 수 제한, 캡처 영역 밖으로 나간 글자.
  - 숨김 판정: 안 보이는 글자(스크린리더 전용: 1px 이하 상자 + clip, 면적 0 clip·clip-path, opacity 0)만 숨김으로 보고 건너뛴다. 둥근 카드의 일반 clip-path, display:contents 아래 글자는 검사한다.
  - 외부 요청: 미리 끊고 실패로 처리한다.
  - **검사하지 않음**: 글자끼리 겹침, 입력칸(input·textarea) 안 값 잘림. 이 둘은 캡처한 png를 눈으로 확인한다. lookfy 목업의 글자 겹침은 check-focus가 검사한다.
  - 입력은 HTML 파일과 로컬 주소(127.0.0.1·localhost)만 받는다. 앱 화면은 각 저장소 규칙대로 로컬에서 띄워 캡처한다(예: 메모리 모드).
  - 예시 생성기: `references/make-example-images.cjs`.
- **규칙**
  - 위치: 문서 폴더 안 상대 경로(`docs/<종류>/<slug>-img/`) 또는 `data:image` URI만 쓴다. 외부 요청은 0이어야 한다.
  - 내용: 비밀값, 토큰, 개인정보, 외부 사용자 이메일이 보이는 화면은 캡처하지 않는다. 가상 데이터를 쓰거나 가린 뒤 캡처한다.
  - 글자 넘침: 이미지 안 글자가 넘치면 안 된다. 이미지에 구워진 글자는 문서 검사로 볼 수 없으므로 캡처 단계에서 shot.cjs로 검사한다.
  - `<img>`에는 `alt`(무엇이 보이는지)와 `width`·`height`를 단다.
- **움직이는 GIF 진행 바**(사용자 지시 2026-12-04 "lookfy나 htmlfy, dcfy 등에서 gif를 띄우면 아래에 진행 프로그래스바가 노출되는 규칙을 넣어줘. 2026-12-03-entry-highlight-fx.html 참고", OPS-AGENCY-HTMLFY_SKILL-0002)
  - 문서에 움직이는 GIF(프레임 2개 이상)를 넣으면 GIF 아래 가장자리에 얇은 진행 바(4px)를 붙인다. 바는 한 바퀴 중 지금 재생 위치를 0→100%로 보여 준다.
  - 부품: `assets/gif-progress.css`·`assets/gif-progress.js`, 공용 도우미 `scripts/lib/gif-progress.cjs`.
    - lookfy·dcfy는 GIF가 있으면 build가 자동으로 넣는다.
    - 손으로 쓴 htmlfy 문서는 저장한 뒤 `node ~/.claude/skills/htmlfy/scripts/add-gif-progress.cjs <문서.html>`을 실행한다. GIF를 바꾸거나 추가했으면 다시 실행한다. GIF가 없으면 넣지 않는다.
  - 길이: 빌드·주입 때 GIF 파일의 프레임 지연을 합하고 반복 횟수와 함께 문서에 넣는다. 그래서 file://에서도 동작한다.
    - 고정값을 쓰지 않는다. 지연 0·1(1/100초)은 브라우저처럼 0.1초로 센다.
    - 길이를 알 수 없으면 틀린 바를 보이지 않도록 바를 만들지 않는다.
  - 동기화: 같은 주소 GIF가 처음 화면에 보인 때부터 잰다. Chrome은 GIF를 처음 보일 때 재생하기 시작하고, 같은 주소 GIF끼리 재생 위치를 공유한다(Chrome 실측).
    - 확대 창(dialog)의 같은 GIF도 같은 위치에서 이어진다.
    - 측정 오차는 한 프레임(120ms) 이내다(표본 최대 약 50ms, Chrome, test-gif-progress·QA 재측정).
    - Chrome에서만 실측했고 Safari·Firefox는 미확인이다. 다른 브라우저에서는 바가 GIF와 어긋날 수 있다.
    - 정해진 횟수만 도는 GIF는 끝나면 바가 가득 찬 채 멈춘다.
  - 모양: GIF 위에 겹쳐 그려서 레이아웃과 lookfy 포인트 영역 위치를 바꾸지 않는다.
    - 장식이라 `aria-hidden`이고 누르기는 GIF로 통과한다. 새 화면 문구는 없다.
    - 색은 라이트·다크 공통이다(어두운 띠 + 청록 채움). 인쇄할 때는 숨긴다.
  - 제외: `<img data-gif-progress="off">`, 한 프레임 GIF. 길이를 직접 주려면 `data-gif-ms`와 `data-gif-loops`(0 = 무한)를 단다.
  - 참고 문서(sogon `docs/design/2026-12-03-entry-highlight-fx.html`)는 실제 GIF가 아니라 CSS 애니메이션 목업이다.
    - 같은 12초 CSS 타임라인을 쓰는 `ef-bar`로 맞췄고, 그래서 정확히 함께 움직인다.
    - CSS로 움직이는 목업에 바를 달 때는 그 방식처럼 같은 길이의 CSS 애니메이션을 쓴다. 이 부품은 실제 GIF용이고 모양(아래 가장자리 얇은 바)은 같다.
  - 검사: verify가 `gifProgress`(GIF 수·바 수)를 보고하고, 바가 모자라면 안내한다. 동작 시험은 `node ~/.claude/skills/htmlfy/tests/test-gif-progress.cjs [문서.html]`이다.
- **검증**: verify가 지연 로딩 이미지까지 불러와 깨진 이미지가 0인지 확인하고, 이미지·도식 수(`visuals`)를 보고한다.
  - 0이면 `visualsNote`가 안내만 한다(실패는 아님). 예외에 해당하면 그대로 두고, 아니면 이미지를 넣는다.
- **예시**: `examples/example-report.html`(전후 캡처 png 2장 + 인라인 SVG 도식 + 진행 바가 붙은 움직이는 GIF). 이미지는 `examples/example-report-img/`에 있다(GIF는 `references/make-example-gif.cjs`로 만든다).
- dcfy는 결정 항목·선택지의 `media` 이미지(`noImage` 예외), lookfy는 현재안 실제 화면 캡처(`noCapture` 예외)와 렌더 시안으로 적용한다. 세부는 각 SKILL.md에 있다.

## 3. 검증
번들 스크립트로 데스크톱(1280)·휴대폰(390) 폭을 확인한다. 콘솔 오류 0, 외부 요청 0, 가로 넘침 0, 깨진 이미지 0이어야 통과다. 휴대폰 폭 스크린샷 png 1장이 같은 폴더에 생긴다. 결과의 `visuals`는 이미지·도식 수다(2-2절).
```bash
# (설정 nodeSetup이 있으면 먼저 실행)
# 최초 1회(네트워크): mkdir -p ~/.cache/agent-skills && cd ~/.cache/agent-skills && npm i playwright-core
#   브라우저는 Playwright 캐시 → 설치된 Chrome/Chromium/Edge 순으로 자동 선택(설정 browserExecutable로 지정 가능)
node ~/.claude/skills/htmlfy/scripts/verify.cjs <문서.html> [<같은폴더>/<slug>.png]
```
playwright가 없으면 verify는 설치 안내를 내고 exit 2로 끝난다. 이때 검증을 통과로 보고하지 않고 "미검증(playwright 없음)"으로 보고한다.
실패하면 고치고 다시 돌린다. 눈으로도 스크린샷을 한 번 확인한다(겹침·잘림·대비).

시안 문서는 lookfy 4절의 추가 검사(시안 수·목업 글자 넘침·포인트 버튼·선택 프롬프트 클립보드)도 돌린다.

## 4. 로컬 커밋
- 대상 저장소에 html + png(예시 이미지 폴더 `<slug>-img/`·시안 이미지 폴더 포함)만 스테이징해 커밋한다. 메시지: `[<작업 ID>] docs: <요약>` + 빈 줄 + `Co-Authored-By:` 줄(저장소 관례가 다르면 관례). 운영 저장소에 티켓 정책(예 `<agencyDir>/docs/code-ticket-policy.md`)이 있으면 그 형식·발급 규칙을 따르고 발급된 ID가 없으면 커밋 보류하고 보고한다.
- push는 운영 저장소·대상 저장소 규칙을 따른다. 작성자 환경 규칙: 커밋한 뒤 묻지 않고 해당 저장소 흐름의 원격 브랜치로 push(사용자 지시 2026-11-26, SEC-AGENCY-RULES-0020), force push 금지, 스토어 업로드·운영 DB·외부 게시는 별도 승인, 배포 연동 저장소는 푸시 후 배포 SHA 확인. 규칙이 없으면 로컬 커밋까지만 하고 push는 사용자에게 확인한다.

## 5. 띄우기
- 띄우기: `node ~/.claude/skills/htmlfy/scripts/open.cjs <문서.html 또는 URL>`. 허브(`hubUrl`)가 설정돼 있고 응답하면 허브 URL(`<hubUrl>/f/<project-id>/<저장소 내 경로>`), 아니면 file://로 연다. '복사' 버튼 클립보드 복사가 필요한 문서(dcfy·lookfy)를 허브 없이 Chromium 계열이 아닌 브라우저로 열거나 복사가 안 되면 `--serve`(임시 로컬 서버 127.0.0.1, 보안 컨텍스트)를 백그라운드로 실행한다. 열기 명령은 설정 `openCommand`(기본 OS별 open / xdg-open / start).
- 같은 문서(같은 파일 — 파일 경로·file://·허브 URL 어느 것으로 넘겨도 같은 문서로 본다 — 또는 해시를 뺀 같은 URL)를 10분 안에 다시 열지 않는다(사용자 요청 2026-12-06 "가끔 문서가 크롬에 두번 열리는데 고쳐줘", OPS-AGENCY-HTMLFY_SKILL-0004). 건너뛰면 출력이 `opened:false, skipped:'recently-opened'`이고 이미 열린 탭을 쓰면 된다. 다시 빌드해 새로 보여 줘야 하면 `--force`. 기록 `~/.cache/agent-skills/recent-opens.json`, 간격 환경 변수 `AGENT_SKILLS_REOPEN_WINDOW_SEC`(초, 0이면 끔, 빈 값이면 기본 600). `--print`·`--serve`는 막지 않는다. 문서는 실행 담당 한 명만 이 명령으로 열고, 위임한 쪽은 URL만 보고받아 다시 열지 않는다(`open -a` 같은 직접 열기는 이 기록을 거치지 않는다).
- 허브가 설정돼 있는데 응답하지 않으면(open.cjs가 알림) 설정 `hubStartCommand`가 있을 때 그것을 백그라운드로 실행하고(포트가 사용 중이면 다음 포트로 뜨므로 시작 로그의 실제 주소 사용) 다시 연다. 없으면 file://로 연 사실을 보고한다.
- 작성자 환경: 사용자에게 보여 주는 문서는 사용자의 크롬으로 연다(`openCommand` = `open -a "Google Chrome"`). 페이지를 조작·점검해야 할 때만 ego lite(`ego-browser` 스킬)를 쓰고 크롬 확장(claude-in-chrome)·내장 브라우저 패널은 쓰지 않는다. 다른 환경에서는 가진 브라우저 도구를 쓴다.
- 파일 전송 도구(예 SendUserFile)가 있으면 스크린샷 png를 보낸다(없으면 경로만 보고).
- 다른 사람에게 공유하거나 외부 링크가 필요하다고 할 때만 Artifact로 게시한다(비공개 기본).

## 6. 보고 (핵심 요약 → 상세)
- 핵심 요약: 된 것 / 안 된 것 / 사용자 할 일·결정.
- 상세: 파일 경로, 허브 URL, 스크린샷 경로, 예시 이미지 수(또는 "이미지 없음(사유)"), 검증 결과(오류·넘침·깨진 이미지 수치), 커밋 저장소·짧은 SHA·push 여부, 확인 못 한 것.
- 하위 에이전트로 일하면 사용자에게 직접 보고하지 않고 부모에게 `<agencyDir>/templates/agent-report.md`(없으면 `references/default-handoff.md` 보고 양식)로 돌려준다.
