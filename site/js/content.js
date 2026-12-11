/*
 * agent-skills 문서 사이트 본문.
 * 근거: 저장소 README.md·install.sh·각 SKILL.md, OKKY 소개글 초안(2026-12-01).
 * 그림: site/img. 캡처는 모두 가상 예시 데이터(examples/·가상 로그)로 만들었다.
 * 페이지를 더하거나 고칠 곳은 이 파일 한 곳이다. h2는 '이 페이지' 목차와 섹션 묶음이 된다.
 */
(function () {
  // 그림 마크업 도우미. 모든 그림에 alt·width·height를 넣는다.
  const fig = (src, w, h, alt, cap, cls) =>
    `<figure class="fig${cls ? ' ' + cls : ''}"><img src="img/${src}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async">` +
    (cap ? `<figcaption>${cap}</figcaption>` : '') + '</figure>';
  // 휴대폰 폭(600px 이하)에서는 세로 캡처로 바꿔 보여 준다.
  const pic = (narrow, nw, nh, wide, w, h, alt, cap) =>
    `<figure class="fig pic"><picture><source media="(max-width: 600px)" srcset="img/${narrow}" width="${nw}" height="${nh}">` +
    `<img src="img/${wide}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async"></picture>` +
    (cap ? `<figcaption>${cap}</figcaption>` : '') + '</figure>';
  const flow =
    '<figure class="fig"><picture>' +
    '<source media="(max-width: 600px)" srcset="img/flow-narrow.svg" width="640" height="652">' +
    '<img src="img/flow-wide.svg" width="1200" height="552" alt="세 갈래 흐름: htmlfy는 읽고 확인, dcfy와 lookfy는 고른 뒤 프롬프트를 복사해 대화에 붙여 넣는다" decoding="async">' +
    '</picture><figcaption>세 스킬은 서로 거치지 않고 따로 부릅니다</figcaption></figure>';

  window.DOCS = {
    repo: 'https://github.com/yeonpm/agent-skills',
    groups: [
      { title: '시작하기', pages: ['intro', 'install', 'config'] },
      { title: '스킬', pages: ['htmlfy', 'dcfy', 'lookfy', 'brief', 'task-token-report'] },
      { title: '활용', pages: ['examples'] },
    ],
    pages: {
      intro: {
        path: '',
        nav: '소개',
        title: 'agent-skills',
        lead: 'Claude Code와 Codex에서 쓰는 SKILL.md 형식 에이전트 스킬 모음입니다. 에이전트와 일한 결과를 대화가 아니라 문서로 남깁니다.',
        html: `
<h2 id="flow">세 갈래 흐름</h2>
${flow}
<ul class="points">
  <li>읽기만 하면 <a href="#/htmlfy">htmlfy</a>, 결정이 필요하면 <a href="#/dcfy">dcfy</a>, 시안이 필요하면 <a href="#/lookfy">lookfy</a>.</li>
  <li>결과는 저장소 <code>docs/</code> 아래 HTML 파일로 저장하고 커밋합니다.</li>
  <li>dcfy·lookfy는 고른 답을 프롬프트로 복사해 대화에 붙여 넣는 데서 끝납니다.</li>
</ul>

<h2 id="skills">스킬 목록</h2>
<ul class="skill-list">
  <li><a href="#/htmlfy"><b>htmlfy</b><span>조사·스펙·전후 비교·보고서를 단독 실행 HTML 문서로</span></a></li>
  <li><a href="#/dcfy"><b>dcfy</b><span>미결 결정을 모아 고르고 프롬프트로 복사</span></a></li>
  <li><a href="#/lookfy"><b>lookfy</b><span>요청한 개수 그대로(기본 30개) 서로 다른 시안</span></a></li>
  <li><a href="#/brief"><b>brief</b><span>최근 하루 작업·다음 행동·결정 브리핑</span></a></li>
  <li><a href="#/task-token-report"><b>task-token-report</b><span>요청한 작업의 실제 토큰·경과 시간 집계</span></a></li>
</ul>

<h2 id="mobile">휴대폰에서도 깨지지 않게</h2>
<div class="figs">
  ${fig('htmlfy-mobile.webp', 640, 1400, '휴대폰 폭 390px로 연 htmlfy 예시 보고서(가상 앱)', 'htmlfy 보고서, 390px', 'phone')}
  ${fig('dcfy-mobile.webp', 640, 1400, '휴대폰 폭 390px로 연 dcfy 예시 결정 문서(가상 앱)', 'dcfy 결정 문서, 390px', 'phone')}
</div>
<ul class="points">
  <li>1280px·390px 두 폭에서 가로 넘침, 콘솔 오류, 외부 요청, 깨진 이미지가 모두 0이어야 끝납니다.</li>
  <li>다크 모드를 지원합니다.</li>
</ul>

<h2 id="notes">먼저 알아 둘 것</h2>
<ul class="points">
  <li>MIT 라이선스. 검사용 playwright-core와 브라우저는 따로 설치합니다.</li>
  <li>설정 없이 설치만 해도 동작합니다.</li>
  <li>문서와 주석은 한국어입니다(brief만 영어).</li>
</ul>`,
      },

      install: {
        path: 'install',
        nav: '설치',
        title: '설치',
        lead: '저장소를 받아 install.sh를 한 번 실행하면 스킬 폴더에 링크가 걸리고 점검(doctor)까지 끝납니다.',
        html: `
<h2 id="quick">빠른 시작</h2>
${fig('install-steps.svg', 640, 482, '설치 4단계: git clone, install.sh, playwright-core 설치(선택), doctor 점검')}
<pre><code>git clone https://github.com/yeonpm/agent-skills.git ~/agent-skills
~/agent-skills/install.sh                      # 미리 보기: --dry-run

# 검증용 playwright-core (1회, 네트워크 필요)
mkdir -p ~/.cache/agent-skills &amp;&amp; (cd ~/.cache/agent-skills &amp;&amp; npm i playwright-core)

node ~/.claude/skills/htmlfy/scripts/doctor.cjs    # 의존·설정 점검</code></pre>

<h2 id="preview">설치 미리 보기</h2>
${pic('install-term-m.webp', 716, 1062, 'install-term.webp', 1408, 685, 'install.sh --dry-run 실행 결과: 다섯 스킬을 ~/.claude/skills에 링크하는 미리 보기', '<code>--dry-run</code> 실행 결과. 경로는 ~로 줄여 표시')}
<ul class="points">
  <li>이미 이 저장소를 가리키는 링크는 그대로 둡니다. 여러 번 실행해도 같은 결과입니다.</li>
  <li>링크가 아닌 실제 폴더는 <code>&lt;대상&gt;-install-backup/&lt;시각&gt;/</code>으로 옮긴 뒤 링크합니다.</li>
  <li>dcfy·lookfy는 htmlfy의 공용 스크립트를 씁니다. 기본 설치는 전부 설치합니다.</li>
</ul>

<h2 id="requirements">요구 사항</h2>
<ul class="req">
  <li><b>Node.js 18 이상</b><span>htmlfy·dcfy·lookfy 빌드·검증</span></li>
  <li><b>playwright-core + Chromium 계열 브라우저</b><span>검증에만 필요. 없으면 검증만 멈춥니다</span></li>
  <li><b>Python 3.8 이상</b><span>task-token-report에만 필요</span></li>
</ul>

<h2 id="options">install.sh 옵션</h2>
<dl class="opts">
  <dt><code>--target DIR</code></dt><dd>다른 폴더에 설치(여러 번 가능)</dd>
  <dt><code>--codex</code></dt><dd><code>~/.codex/skills</code>에도 설치</dd>
  <dt><code>--only a,b</code></dt><dd>일부 스킬만 설치</dd>
  <dt><code>--copy</code></dt><dd>링크 대신 복사 설치</dd>
  <dt><code>--dry-run</code></dt><dd>바뀔 내용만 보기</dd>
</dl>`,
      },

      config: {
        path: 'config',
        nav: '설정',
        title: '설정',
        lead: '설정은 없어도 됩니다. 필요할 때만 설정 파일이나 환경 변수로 연동을 켭니다.',
        html: `
<h2 id="priority">우선순위</h2>
${fig('config-priority.svg', 640, 352, '설정 우선순위: 환경 변수, 설정 파일, 기본값 순서로 먼저 쓰인다')}
<ul class="points">
  <li>설정 파일 위치: <code>$AGENT_SKILLS_CONFIG</code> 또는 <code>~/.config/agent-skills/config.json</code>.</li>
  <li>환경 변수를 빈 문자열로 주면 그 값을 끕니다(예: <code>AGENT_SKILLS_HUB_URL=</code>).</li>
  <li>깨진 설정·모르는 키는 경고만 내고 기본값으로 계속합니다.</li>
</ul>

<h2 id="show">해석 결과 보기</h2>
${pic('config-term-m.webp', 716, 982, 'config-term.webp', 1408, 810, '설정 파일 없이 config.cjs를 실행한 결과: 대부분 기본값이고 결정 문서 위치만 현재 저장소에서 계산된다', '설정 없이 실행한 결과. 오른쪽 주석이 값의 출처')}
<pre><code>node ~/.claude/skills/htmlfy/scripts/config.cjs              # 전체
node ~/.claude/skills/htmlfy/scripts/config.cjs --get hubUrl # 값 하나</code></pre>

<h2 id="keys">자주 쓰는 키</h2>
<dl class="opts">
  <dt><code>projectsJson</code></dt><dd>프로젝트 등록부. 없으면 현재 git 저장소 하나</dd>
  <dt><code>hubUrl</code></dt><dd>로컬 문서 허브 주소. 없으면 file:// 또는 임시 로컬 서버</dd>
  <dt><code>openCommand</code></dt><dd>문서를 띄우는 명령(기본 OS별 open·xdg-open·start)</dd>
  <dt><code>excludePaths</code></dt><dd>수집·참조에서 뺄 경로</dd>
</dl>
<pre><code>{
  "hubUrl": "http://127.0.0.1:8080",
  "openCommand": "open -a \\"Google Chrome\\"",
  "excludePaths": ["~/archive"]
}</code></pre>`,
      },

      htmlfy: {
        path: 'htmlfy',
        nav: 'htmlfy',
        title: 'htmlfy',
        lead: '조사 정리, 스펙, 전후 비교, 보고서를 파일 하나로 열리는 HTML 문서로 만들어 저장·검증하고 띄웁니다.',
        html: `
<h2 id="result">만들어지는 문서</h2>
${pic('htmlfy-mobile.webp', 640, 1400, 'htmlfy-report.webp', 1408, 2200, 'htmlfy 예시 보고서: 핵심 요약 아래 메모 검색 개선 전후 화면이 있다(가상 앱)', '예시 보고서 위쪽. 핵심 요약 → 전후 화면(가상 앱)')}
<ul class="points">
  <li>맨 위 핵심 요약, 아래 상세 내용. 핵심 요약만 읽어도 결론을 압니다.</li>
  <li>근거에는 파일 경로·URL·조사일을 적고, 확인 못 한 것은 '미확인'으로 표시합니다.</li>
  <li>CSS·JS를 문서 안에 넣어 외부 요청 없이 열립니다.</li>
  <li>저장소 <code>docs/research·product·reports</code>에 <code>YYYY-MM-DD-&lt;slug&gt;.html</code>로 저장하고 커밋합니다.</li>
</ul>

<h2 id="call">이렇게 부릅니다</h2>
<pre><code>LiveKit 정리해서 html로 보여줘 /htmlfy</code></pre>
<p>시안 여러 개는 <a href="#/lookfy">lookfy</a>, 결정 모음은 <a href="#/dcfy">dcfy</a>가 맡습니다.</p>

<h2 id="verify">검증</h2>
<pre><code>node ~/.claude/skills/htmlfy/scripts/verify.cjs &lt;문서.html&gt;</code></pre>
<p>1280px·390px에서 콘솔 오류·외부 요청·가로 넘침·깨진 이미지가 0이어야 통과입니다. 문서에 넣을 예시 이미지는 <code>shot.cjs</code>가 글자 넘침을 검사한 뒤 저장합니다.</p>`,
      },

      dcfy: {
        path: 'dcfy',
        nav: 'dcfy',
        title: 'dcfy',
        lead: '에이전트가 물어 온 결정을 문서 한 장에 모읍니다. 고른 답은 프롬프트로 정리되고, 복사해 대화에 붙여 넣으면 한 번에 전달됩니다.',
        html: `
<h2 id="pick">고르기</h2>
${pic('dcfy-mobile.webp', 640, 1400, 'dcfy-select.webp', 1280, 2220, 'dcfy 결정 카드: 배경·막는 것, 적용 순서 표와 흐름 그림, 추천 표시가 붙은 선택지, 직접 입력·보류·메모 칸(가상 앱)', '결정 카드 하나. 추천안을 고른 상태(가상 앱)')}
<ul class="points">
  <li>항목마다 배경, 막고 있는 작업, 선택지(장점·단점·고려할 점)와 추천안이 있습니다.</li>
  <li>'직접 입력'·'보류'·메모 칸이 자동으로 붙습니다.</li>
</ul>

<h2 id="copy">복사해서 붙여 넣기</h2>
${pic('dcfy-copy-m.webp', 716, 542, 'dcfy-copy.webp', 1408, 379, 'dcfy 하단 프롬프트 패널: 응답 1건과 미결 3건이 정리된 프롬프트, 복사 버튼, 복사 완료 알림', "고를 때마다 하단 프롬프트가 다시 쓰이고, '복사'로 가져갑니다")}
<ul class="points">
  <li>고르기만 해서는 클립보드가 바뀌지 않습니다. '복사' 버튼을 눌러야 복사됩니다.</li>
  <li>고르지 않은 항목은 '미결'로 한 줄에 모입니다.</li>
  <li>답한 항목은 같은 문서에 읽기 전용 '확정' 기록으로 남고, 조치와 결과가 이어서 기록됩니다.</li>
</ul>

<h2 id="call">이렇게 부릅니다</h2>
<pre><code>내가 결정할 거 정리해줘 /dcfy</code></pre>
<p>HTML은 손으로 짜지 않고 decisions.json에서 <code>build.cjs</code>로 만듭니다.</p>`,
      },

      lookfy: {
        path: 'lookfy',
        nav: 'lookfy',
        title: 'lookfy',
        lead: '요청한 개수 그대로(기본 30개) 서로 다른 방향의 시안을 만들어 나란히 놓고 고르게 합니다.',
        html: `
<h2 id="pick">비교해 고르기</h2>
${pic('lookfy-card.webp', 716, 2232, 'lookfy-select.webp', 1256, 2194, 'lookfy 시안 카드 01과 03: 메모 앱 새 메모 버튼의 두 방향. 두 카드가 함께 선택되고 각각 의견이 적힌 상태(가상 앱)', "기본은 여러 시안을 함께 고르는 다중선택(가상 앱)")}
<ul class="points">
  <li>여러 시안을 함께 고를 수 있습니다(기본 다중선택). 하나만 고르게 하려면 <code>multi: false</code>.</li>
  <li>이름·방향·콘셉트가 겹치면 빌드가 실패합니다. 색만 바꾼 변형으로 개수를 채우지 않습니다.</li>
  <li>카드마다 장점·고려할 점과 '봐야 할 포인트'가 있습니다.</li>
  <li>목업 안 글자가 넘치거나 말줄임으로 숨으면 검사에서 실패합니다.</li>
</ul>

<h2 id="copy">복사해서 붙여 넣기</h2>
${pic('lookfy-copy-m.webp', 716, 665, 'lookfy-copy.webp', 1408, 458, 'lookfy 하단 프롬프트 패널: 선택 01·03과 두 의견이 줄마다 정리된 프롬프트와 복사 버튼', '고른 시안마다 선택 줄이 하나씩 생깁니다')}
<ul class="points">
  <li>붙여 넣으면 다음 라운드나 구현으로 이어집니다.</li>
  <li>번호는 한번 정하면 바꾸지 않습니다. 2차는 이어 번호(31~)를 씁니다.</li>
</ul>

<h2 id="call">이렇게 부릅니다</h2>
<pre><code>/lookfy 10 설정 화면</code></pre>
<p>개수가 없으면 30개입니다.</p>`,
      },

      brief: {
        path: 'brief',
        nav: 'brief',
        title: 'brief',
        lead: '등록 프로젝트(없으면 현재 저장소)의 최근 하루 작업, 다음 행동, 결정할 것을 근거와 함께 브리핑합니다.',
        html: `
<h2 id="window">범위</h2>
${fig('brief-window.svg', 640, 212, 'brief 조회 범위: 어제 00:00 KST부터 지금까지')}
<ul class="points">
  <li>사용자가 정한 기간·시간대·프로젝트가 우선합니다.</li>
  <li>등록부가 있으면 등록 프로젝트를, 없으면 현재 git 저장소만 봅니다.</li>
</ul>

<h2 id="output">결과</h2>
${pic('brief-dashboard-m.webp', 716, 1437, 'brief-dashboard.webp', 1408, 1023, 'brief 결과 예시: 핵심 요약 네 줄과 프로젝트·작업·상태·근거·담당·다음 행동 표(가상 데이터)', '결과 형식 예시(가상 데이터)')}
<ul class="points">
  <li>'핵심 요약'과 '상세 내용' 두 섹션. 사용자 결정과 추천 우선순위가 맨 위에 옵니다.</li>
  <li>프로젝트마다 확인 시각과 범위를 적고, 추정·오래됨·조회 불가를 구분합니다.</li>
  <li>읽고 요약하는 데서 끝납니다. 코드 변경·커밋·배포는 하지 않습니다.</li>
</ul>

<h2 id="call">이렇게 부릅니다</h2>
<pre><code>/brief</code></pre>`,
      },

      'task-token-report': {
        path: 'task-token-report',
        nav: 'task-token-report',
        title: 'task-token-report',
        lead: '사용자가 측정을 요청한 작업에 한해, 로컬 실행 로그에서 실제 토큰과 경과 시간을 집계합니다.',
        html: `
<h2 id="result">결과</h2>
${fig('token-breakdown.svg', 640, 302, '토큰 구성 예시: 총 100,280 중 캐시 읽기 83,300, 캐시 쓰기 7,300, 캐시 미사용 3,400, 출력 6,280')}
${pic('token-term-m.webp', 716, 942, 'token-term.webp', 1408, 810, 'report.py 실행 결과: 작업 ID, 경과 720초, 토큰 항목별 합계, 본 세션과 서브에이전트 합계, 중복 1건 제외', '가상 세션 로그로 실제 실행한 결과(일부)')}
<ul class="points">
  <li>입력·캐시 읽기·캐시 쓰기·출력·추론 출력·총 토큰과 경과 시간을 냅니다.</li>
  <li>본 세션과 서브에이전트를 나눠 셉니다.</li>
  <li>한 응답이 여러 줄로 기록돼도 응답 id로 한 번만 셉니다.</li>
</ul>

<h2 id="when">언제 쓰나</h2>
<ul class="points">
  <li>사용자가 작업별 측정을 요청한 경우에만 씁니다. 청구액·사용 한도 조회가 아닙니다.</li>
  <li>Python 표준 라이브러리만 쓰고 네트워크를 쓰지 않습니다.</li>
</ul>

<h2 id="run">실행</h2>
<pre><code>python3 &lt;스킬 폴더&gt;/scripts/report.py &lt;manifest.json&gt;</code></pre>
<pre><code>{
  "task_id": "OPS-EXAMPLE-0001",
  "started_at": "2026-12-01T01:00:00Z",
  "scope_complete": true,
  "sessions": [{ "session_id": "&lt;세션ID&gt;", "include_subagents": true }]
}</code></pre>`,
      },

      examples: {
        path: 'examples',
        nav: '사용 예',
        title: '사용 예',
        lead: '대화창에 한 줄로 부탁하면 스킬이 문서를 만들고, 고른 결과는 프롬프트로 돌아옵니다.',
        html: `
<h2 id="loop">한 바퀴</h2>
${fig('use-loop.svg', 640, 336, '사용 흐름: 대화에서 부탁, 스킬이 문서 생성, 문서에서 읽고 고르기, 프롬프트 복사 후 다시 대화')}

<h2 id="report">조사 결과를 문서로 받기</h2>
<pre><code>LiveKit 정리해서 html로 보여줘 /htmlfy</code></pre>
<p><code>docs/research/</code>에 문서가 생기고 검사·커밋 뒤 브라우저로 열립니다. → <a href="#/htmlfy">htmlfy</a></p>

<h2 id="decide">쌓인 결정에 한 번에 답하기</h2>
<pre><code>내가 결정할 거 정리해줘 /dcfy</code></pre>
<p>결정 문서에서 고르고 '복사'를 눌러 붙여 넣으면, 에이전트가 처리하고 같은 문서에 확정 기록을 남깁니다. → <a href="#/dcfy">dcfy</a></p>

<h2 id="mockup">시안을 나란히 놓고 고르기</h2>
<pre><code>/lookfy 10 설정 화면</code></pre>
<p>시안 10개 중 마음에 드는 것들을 고르고 의견을 적어 붙여 넣으면 다음 라운드나 구현으로 이어집니다. → <a href="#/lookfy">lookfy</a></p>

<h2 id="daily">하루 정리와 비용 재기</h2>
<pre><code>/brief
이 작업에 토큰을 얼마나 썼는지 재 줘</code></pre>
<p>→ <a href="#/brief">brief</a> · <a href="#/task-token-report">task-token-report</a></p>`,
      },
    },
  };
})();
