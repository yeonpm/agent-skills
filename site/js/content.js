/*
 * agent-skills 문서 사이트 본문.
 * 근거: 저장소 README.md·install.sh·각 SKILL.md, OKKY 소개글 초안(2026-12-01).
 * 페이지를 더하거나 고칠 곳은 이 파일 한 곳이다. h2는 '이 페이지' 목차와 섹션 묶음이 된다.
 */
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
<h2 id="why">왜 문서로 남기나</h2>
<p>Claude Code나 Codex에 일을 맡기다 보면 조사 결과, 결정할 것, 화면 시안이 계속 쌓입니다. 다른 분들이 이걸 다루는 방식은 대략 이렇게 나뉩니다.</p>
<ul>
  <li>대화창 안에서 묻고 답하며 끝낸다. 작업이 바뀌면 대화를 비운다(<code>/clear</code>).</li>
  <li>Claude Artifacts나 ChatGPT Canvas처럼 채팅 서비스 안에서 결과물을 받는다.</li>
  <li>계획과 진행 상황을 저장소의 마크다운 파일에 적어 두고 다음 대화가 읽게 한다.</li>
  <li>중요한 결정은 ADR(아키텍처 결정 기록)로 저장소에 남긴다.</li>
</ul>
<p>agent-skills는 대화에서 끝내기보다 <strong>문서로 남기는 쪽</strong>을 택했습니다. 결과는 저장소 <code>docs/</code> 아래 HTML 파일로 저장하고 커밋합니다.</p>

<h2 id="flow">세 갈래 흐름</h2>
<p>중심이 되는 스킬은 htmlfy, dcfy, lookfy 세 가지입니다. 서로 거치지 않고 따로 부릅니다.</p>
<ol class="flow">
  <li><a href="#/htmlfy"><b>htmlfy</b></a><span>보고·정리 문서</span><span>읽고 확인</span></li>
  <li><a href="#/dcfy"><b>dcfy</b></a><span>결정 문서</span><span>고르기</span><span>프롬프트 복사</span><span>대화에 붙여 넣기</span></li>
  <li><a href="#/lookfy"><b>lookfy</b></a><span>시안 문서</span><span>비교해 고르기</span><span>프롬프트 복사</span><span>대화에 붙여 넣기</span></li>
</ol>
<p>결과를 읽기만 하면 htmlfy, 결정만 필요하면 dcfy, 시안만 필요하면 lookfy를 바로 씁니다. dcfy와 lookfy는 문서에서 고른 답을 프롬프트로 복사해 대화에 붙여 넣는 데서 끝납니다.</p>

<h2 id="skills">스킬 목록</h2>
<ul class="skill-list">
  <li><a href="#/htmlfy"><b>htmlfy</b><span>조사·스펙·전후 비교·보고서를 단독 실행 HTML 문서로 만들어 저장·검증하고 브라우저로 띄웁니다. 공용 스크립트도 여기에 있습니다.</span></a></li>
  <li><a href="#/dcfy"><b>dcfy</b><span>여러 프로젝트의 미결 결정을 설명·선택지·추천안이 있는 결정 문서로 모으고, 고른 답을 프롬프트로 복사하게 합니다.</span></a></li>
  <li><a href="#/lookfy"><b>lookfy</b><span>디자인 시안을 요청한 개수 그대로(기본 30개) 서로 다른 방향으로 만들어 카드별로 고르고 의견을 적게 합니다.</span></a></li>
  <li><a href="#/brief"><b>brief</b><span>등록 프로젝트(없으면 현재 저장소)의 최근 하루 작업·다음 행동·결정을 브리핑합니다.</span></a></li>
  <li><a href="#/task-token-report"><b>task-token-report</b><span>요청한 경우에만 작업별 실제 토큰과 경과 시간을 로컬 실행 로그에서 집계합니다.</span></a></li>
</ul>

<h2 id="mobile">휴대폰에서도 깨지지 않게</h2>
<p>문서로 남기면 휴대폰으로 열어 보고 고를 때도 있어서, 휴대폰 폭을 통과 조건에 넣었습니다.</p>
<ul>
  <li>1280px과 390px 두 폭에서 가로 넘침, 콘솔 오류, 외부 요청, 깨진 이미지가 모두 0이어야 끝납니다.</li>
  <li>다크 모드를 지원합니다.</li>
  <li>dcfy의 하단 프롬프트 패널은 기본으로 접혀 한 줄만 보입니다. lookfy는 패널이 카드 버튼과 입력칸을 가리지 않는지 검사합니다.</li>
  <li>실제 휴대폰이 아니라 브라우저를 390px 폭으로 띄워 검사합니다.</li>
</ul>

<h2 id="notes">먼저 알아 둘 것</h2>
<ul>
  <li>MIT 라이선스입니다. 검사에 쓰는 playwright-core와 브라우저는 저장소에 들어 있지 않아 따로 설치합니다.</li>
  <li>문서와 주석은 한국어입니다(brief만 영어).</li>
  <li>설정 없이 설치만 해도 동작합니다. 프로젝트 등록부, 운영 저장소, 로컬 문서 허브 연동은 설정하면 켜지는 선택 기능입니다.</li>
  <li>Windows 열기 명령 일부는 실제 Windows에서 확인하지 못했습니다.</li>
</ul>`,
    },

    install: {
      path: 'install',
      nav: '설치',
      title: '설치',
      lead: '저장소를 받아 install.sh를 한 번 실행하면 스킬 폴더에 링크가 걸리고 점검(doctor)까지 끝납니다.',
      html: `
<h2 id="quick">빠른 시작</h2>
<pre><code>git clone https://github.com/yeonpm/agent-skills.git ~/agent-skills
~/agent-skills/install.sh                      # ~/.claude/skills/&lt;이름&gt; 링크 + doctor 실행 (미리 보기: --dry-run)

# 검증 스크립트용 playwright-core (1회, 네트워크 필요)
mkdir -p ~/.cache/agent-skills &amp;&amp; (cd ~/.cache/agent-skills &amp;&amp; npm i playwright-core)

node ~/.claude/skills/htmlfy/scripts/doctor.cjs    # 의존·설정 점검</code></pre>
<p>여기까지면 모든 스킬이 기본값으로 동작합니다. 문서는 현재 git 저장소의 <code>docs/</code> 아래에 만들고 OS 기본 브라우저로 엽니다. 브라우저는 설치된 Chrome·Chromium·Edge를 자동으로 씁니다.</p>

<h2 id="requirements">요구 사항</h2>
<ul class="req">
  <li><b>Node.js 18 이상</b><span>htmlfy·dcfy·lookfy 스크립트(빌드·검증)에 필수입니다. nvm 같은 버전 관리자는 필요 없습니다.</span></li>
  <li><b>playwright-core + Chromium 계열 브라우저</b><span>검증에만 필요합니다. 없으면 검증 명령만 설치 안내를 내고 멈추고, 빌드는 그대로 됩니다.</span></li>
  <li><b>Python 3.8 이상</b><span>task-token-report에만 필요합니다(표준 라이브러리만 씀).</span></li>
  <li><b>git</b><span>저장 위치 판단과 커밋에 권장합니다.</span></li>
</ul>
<p>dcfy와 lookfy는 htmlfy의 공용 스크립트와 favicon·verify를 씁니다. htmlfy를 같은 스킬 폴더에 함께 설치하세요. install.sh는 기본으로 전부 설치합니다.</p>

<h2 id="options">install.sh 옵션</h2>
<pre><code>./install.sh [--target DIR]... [--codex] [--only a,b] [--copy] [--dry-run] [--no-doctor]</code></pre>
<dl class="opts">
  <dt><code>--target DIR</code></dt><dd>기본 대상(<code>~/.claude/skills</code> 또는 <code>$CLAUDE_SKILLS_DIR</code>) 대신 다른 폴더에 설치합니다. 여러 번 줄 수 있습니다.</dd>
  <dt><code>--codex</code></dt><dd><code>~/.codex/skills</code>(또는 <code>$CODEX_SKILLS_DIR</code>)에도 항상 설치합니다. 없으면 이미 같은 이름이 있을 때만 다시 연결합니다.</dd>
  <dt><code>--only a,b</code></dt><dd>일부 스킬만 설치합니다. dcfy·lookfy에는 htmlfy가 함께 있어야 합니다.</dd>
  <dt><code>--copy</code></dt><dd>심볼릭 링크를 따라가지 않는 도구용 복사 설치입니다. 다시 실행하면 갱신됩니다.</dd>
  <dt><code>--dry-run</code></dt><dd>바뀔 내용만 보여 줍니다.</dd>
  <dt><code>--no-doctor</code></dt><dd>끝에 실행하는 <code>doctor --no-launch</code>를 건너뜁니다.</dd>
</dl>

<h2 id="idempotent">여러 번 실행해도 같은 결과</h2>
<ul>
  <li>이미 이 저장소를 가리키는 링크는 그대로 둡니다.</li>
  <li>다른 곳을 가리키는 링크는 이 저장소로 다시 겁니다.</li>
  <li>링크가 아닌 실제 폴더는 대상 옆 <code>&lt;대상&gt;-install-backup/&lt;시각&gt;/</code>으로 옮긴 뒤 링크합니다.</li>
</ul>

<h2 id="doctor">설치 확인</h2>
<pre><code>node ~/.claude/skills/htmlfy/scripts/doctor.cjs</code></pre>
<p>Node·Python 버전, 설정 파일과 해석 결과, 등록부, 허브 응답, 열기 명령, playwright와 브라우저(실제 실행), 스킬 설치 링크를 점검합니다.</p>`,
    },

    config: {
      path: 'config',
      nav: '설정',
      title: '설정',
      lead: '설정은 없어도 됩니다. 필요할 때만 설정 파일이나 환경 변수로 경로 기반 연동을 켭니다.',
      html: `
<h2 id="priority">우선순위</h2>
<p>스크립트는 공용 모듈 <code>htmlfy/scripts/lib/skills-env.cjs</code> 하나로 설정을 해석합니다. <strong>환경 변수 &gt; 설정 파일 &gt; 기본값</strong> 순서입니다.</p>
<ul>
  <li>설정 파일: <code>$AGENT_SKILLS_CONFIG</code> 또는 <code>\${XDG_CONFIG_HOME:-~/.config}/agent-skills/config.json</code>. 없어도 됩니다.</li>
  <li>값 앞의 <code>~</code>는 홈 폴더로 바뀝니다.</li>
  <li>환경 변수를 빈 문자열로 주면 그 값을 "없음"으로 덮어씁니다(예: <code>AGENT_SKILLS_HUB_URL=</code>이면 허브를 끕니다).</li>
</ul>

<h2 id="keys">주요 키</h2>
<dl class="opts">
  <dt><code>projectsJson</code></dt><dd>프로젝트 등록부. 없으면 현재 git 저장소 하나를 씁니다. 허브 URL·저장 위치·brief 범위에 쓰입니다.</dd>
  <dt><code>agencyDir</code></dt><dd>운영 저장소(AGENTS.md, 인계·보고 양식, 역할 파일, 티켓 정책). 없으면 htmlfy의 내장 양식을 씁니다.</dd>
  <dt><code>hubUrl</code></dt><dd>로컬 문서 허브 주소. 문서 URL은 <code>&lt;hubUrl&gt;/f/&lt;project-id&gt;/&lt;저장소 내 경로&gt;</code>입니다.</dd>
  <dt><code>hubStartCommand</code></dt><dd>허브가 꺼져 있을 때 안내·실행할 명령.</dd>
  <dt><code>openCommand</code></dt><dd>문서를 띄우는 명령. 기본은 macOS <code>open</code>, Linux <code>xdg-open</code>, Windows <code>cmd /c start ""</code>입니다.</dd>
  <dt><code>playwrightModule</code></dt><dd>검증용 Playwright 위치. 기본은 <code>~/.cache/agent-skills</code>부터 차례로 찾습니다.</dd>
  <dt><code>browserExecutable</code></dt><dd>검증용 브라우저 실행 파일. 기본은 Playwright 캐시, 그다음 설치된 Chrome·Chromium·Edge·Brave입니다.</dd>
  <dt><code>taskIdPattern</code></dt><dd>dcfy·lookfy 문서의 작업 ID 형식. 기본은 영문·숫자·<code>._-</code>로 된 아무 ID입니다.</dd>
  <dt><code>decisionsDir</code></dt><dd>dcfy 여러 프로젝트 결정 문서 위치.</dd>
  <dt><code>excludePaths</code></dt><dd>수집·참조에서 뺄 경로.</dd>
  <dt><code>nodeSetup</code></dt><dd>node 명령 전에 실행할 셸 준비(예: nvm).</dd>
</dl>

<h2 id="show">해석 결과 보기</h2>
<pre><code>node ~/.claude/skills/htmlfy/scripts/config.cjs            # 전체
node ~/.claude/skills/htmlfy/scripts/config.cjs --get hubUrl   # 값 하나
node ~/.claude/skills/htmlfy/scripts/config.cjs --keys         # 키 목록</code></pre>

<h2 id="example">예시: 허브와 크롬 쓰기</h2>
<pre><code>{
  "hubUrl": "http://127.0.0.1:8080",
  "openCommand": "open -a \\"Google Chrome\\"",
  "excludePaths": ["~/archive"]
}</code></pre>
<p>허브는 <code>GET /f/&lt;project-id&gt;/&lt;경로&gt;</code>로 등록 프로젝트의 파일을 서빙하는 아무 로컬 서버면 됩니다. 없으면 file:// 또는 임시 로컬 서버(<code>open.cjs --serve</code>)로 엽니다.</p>
<p>설정 파일이 깨졌거나 모르는 키가 있으면 스크립트가 <code>[agent-skills 설정 경고]</code>를 내고 기본값으로 계속합니다.</p>`,
    },

    htmlfy: {
      path: 'htmlfy',
      nav: 'htmlfy',
      title: 'htmlfy',
      lead: '조사 정리, 스펙, 전후 비교, 보고서를 파일 하나로 열리는 HTML 문서로 만들어 저장·검증하고 띄웁니다.',
      html: `
<h2 id="what">하는 일</h2>
<ul>
  <li>맨 위에 핵심 요약, 아래에 상세 내용을 둡니다.</li>
  <li>근거에는 파일 경로·URL·조사일을 적고, 확인하지 못한 것은 '미확인'으로 표시합니다.</li>
  <li>CSS와 JS를 문서 안에 넣어 외부 요청 없이 열립니다.</li>
  <li>저장소 <code>docs/</code> 아래에 날짜가 붙은 파일로 저장하고 커밋합니다.</li>
</ul>
<figure class="shot"><img src="img/htmlfy-report.png" width="390" height="844" alt="htmlfy 예시 보고서를 휴대폰 폭으로 연 화면(가상 앱)" loading="lazy"><figcaption>예시 보고서를 390px 폭으로 연 화면(가상 앱)</figcaption></figure>

<h2 id="call">이렇게 부릅니다</h2>
<ul>
  <li>"htmlfy", "html로 정리해줘", "html로 띄워줘", "문서로 보기 좋게 만들어줘", "전후 비교 페이지"</li>
  <li>디자인 시안 여러 개는 <a href="#/lookfy">lookfy</a>, 결정 모음은 <a href="#/dcfy">dcfy</a>가 맡습니다.</li>
</ul>

<h2 id="where">저장 위치</h2>
<dl class="opts">
  <dt><code>docs/research</code></dt><dd>조사·기술 정리</dd>
  <dt><code>docs/product</code></dt><dd>기획·스펙·정책</dd>
  <dt><code>docs/design</code></dt><dd>디자인 시안(lookfy)</dd>
  <dt><code>docs/reports</code></dt><dd>보고·전후 비교</dd>
</dl>
<p>파일 이름은 <code>YYYY-MM-DD-&lt;slug&gt;.html</code>이고 날짜는 KST 기준입니다.</p>

<h2 id="rules">문서 규칙</h2>
<ul>
  <li>한국어. 핵심 요약 → 상세 내용 순서.</li>
  <li>CSS·JS 인라인, 외부 폰트·CDN·이미지 요청 없음.</li>
  <li>다크 모드 대응, 390px에서 가로 스크롤 없음.</li>
  <li>스펙·결정 문서는 <code>[사용자 확인]</code>·<code>[제안]</code> 배지로 구분합니다.</li>
  <li>비밀값·토큰·개인정보를 넣지 않습니다. 하단에 작성일·작업 ID·원본 경로를 적습니다.</li>
</ul>

<h2 id="verify">검증</h2>
<pre><code>node ~/.claude/skills/htmlfy/scripts/verify.cjs &lt;문서.html&gt; [&lt;같은폴더&gt;/&lt;slug&gt;.png]</code></pre>
<p>1280px·390px 폭에서 콘솔 오류 0, 외부 요청 0, 가로 넘침 0, 깨진 이미지 0이어야 통과입니다. 휴대폰 폭 스크린샷 한 장이 같은 폴더에 생깁니다.</p>

<h2 id="commands">공용 명령</h2>
<dl class="opts">
  <dt><code>doctor.cjs</code></dt><dd>의존·설정·허브·브라우저·설치 링크 점검</dd>
  <dt><code>config.cjs</code></dt><dd>설정 해석 결과 출력</dd>
  <dt><code>open.cjs</code></dt><dd>허브가 응답하면 허브 URL, 아니면 file://로 엽니다. <code>--serve</code>는 임시 로컬 서버</dd>
  <dt><code>verify.cjs</code></dt><dd>두 폭 검사와 휴대폰 스크린샷</dd>
  <dt><code>shot.cjs</code></dt><dd>문서에 넣을 예시 이미지를 png로 저장. 저장 전에 이미지 안 글자 넘침과 외부 요청을 검사합니다</dd>
  <dt><code>add-title-copy.cjs</code></dt><dd>제목 옆 복사 아이콘 버튼을 넣습니다</dd>
  <dt><code>add-gif-progress.cjs</code></dt><dd>문서 안 GIF 아래에 재생 위치 진행 바를 넣습니다</dd>
</dl>`,
    },

    dcfy: {
      path: 'dcfy',
      nav: 'dcfy',
      title: 'dcfy',
      lead: '에이전트가 물어 온 결정을 문서 한 장에 모읍니다. 고른 답은 프롬프트로 정리되고, 복사해 대화에 붙여 넣으면 한 번에 전달됩니다.',
      html: `
<h2 id="flow">흐름</h2>
<ol>
  <li>항목마다 배경, 막고 있는 작업, 선택지가 있습니다. 선택지에는 장점·단점·고려할 점이, 추천안에는 이유 한 줄이 붙습니다.</li>
  <li>고르거나 메모를 적으면 화면 아래 프롬프트가 바로 다시 쓰입니다. 고르지 않은 항목은 '미결'로 한 줄에 모입니다.</li>
  <li>'복사' 버튼을 눌러 대화창에 붙여 넣으면 답이 한 번에 전달됩니다. 고르기만 해서는 클립보드가 바뀌지 않습니다.</li>
  <li>답한 항목은 같은 문서에 읽기 전용 '확정' 기록으로 남고, 이후 조치와 결과가 이어서 기록됩니다.</li>
</ol>
<figure class="shot"><img src="img/dcfy-decisions.png" width="390" height="844" alt="dcfy 예시 결정 문서를 휴대폰 폭으로 연 화면(가상 앱)" loading="lazy"><figcaption>예시 결정 문서를 390px 폭으로 연 화면(가상 앱)</figcaption></figure>

<h2 id="call">이렇게 부릅니다</h2>
<ul>
  <li>"결정 문서", "결정사안 정리", "내가 결정할 거 정리해줘", "dcfy", "/dcfy"</li>
  <li>문서에서 복사해 붙여 넣은 "결정 문서 &lt;날짜&gt; 응답" 프롬프트를 처리할 때도 씁니다.</li>
</ul>

<h2 id="prompt">하단 프롬프트 형식</h2>
<pre><code>결정 문서 &lt;날짜&gt; 응답
&lt;문서 경로&gt; · &lt;작업 ID&gt;
[ID] 프로젝트·제목 → 선택: … / 메모: …
미결 n건: [ID], …</code></pre>
<ul>
  <li>추천안을 고르면 선택 뒤에 "(추천안)"이 붙습니다.</li>
  <li>패널은 기본으로 접혀 있고, 접혀 있어도 프롬프트 갱신과 '복사' 버튼은 동작합니다.</li>
  <li>'추천안 일괄 선택', '초기화' 버튼이 있고, 선택은 브라우저에 저장됩니다.</li>
</ul>

<h2 id="build">만들기와 검증</h2>
<pre><code>node ~/.claude/skills/dcfy/scripts/build.cjs &lt;…-decisions.json&gt;          # 같은 이름 .html 생성
node ~/.claude/skills/htmlfy/scripts/verify.cjs &lt;문서.html&gt; &lt;같은이름&gt;.png
node ~/.claude/skills/dcfy/scripts/test-clipboard.cjs "&lt;허브 URL 또는 문서.html&gt;"</code></pre>
<p>HTML은 손으로 짜지 않고 decisions.json에서 빌드합니다. 클립보드 테스트는 선택·입력만으로 클립보드가 바뀌지 않는지, '복사' 버튼을 누르면 프롬프트가 그대로 복사되는지 확인합니다.</p>

<h2 id="resolve">응답 처리와 확정 기록</h2>
<ul>
  <li>붙여 넣은 응답 원문을 <code>&lt;문서 이름&gt;-response.md</code>에 저장합니다.</li>
  <li>답한 항목마다 원문 그대로의 답과 요약을 확정 기록으로 남기고 다시 빌드합니다.</li>
  <li>조치가 끝날 때마다 날짜·담당·증거(커밋·경로·URL)와 결과를 같은 문서에 갱신합니다.</li>
  <li>확정한 항목은 다음 결정 문서에 다시 올리지 않습니다. 보류는 최신 상태를 확인해 다시 올립니다.</li>
</ul>`,
    },

    lookfy: {
      path: 'lookfy',
      nav: 'lookfy',
      title: 'lookfy',
      lead: '디자인 판단이 필요하면 요청한 개수 그대로(기본 30개) 서로 다른 방향의 시안을 만들어 나란히 놓고 고르게 합니다.',
      html: `
<h2 id="what">하는 일</h2>
<ul>
  <li>이름·방향·콘셉트가 겹치면 빌드가 실패합니다. 색·문구만 바꾼 변형으로 개수를 채우지 않습니다.</li>
  <li>모든 시안을 같은 기준의 비교표에 올립니다.</li>
  <li>카드마다 '이 시안 선택' 버튼과 의견 칸이 있고, 고르고 적은 내용은 프롬프트로 정리돼 복사 버튼으로 가져갑니다.</li>
  <li>목업 안 글자가 넘치거나 말줄임으로 숨으면 검사에서 실패합니다.</li>
</ul>
<figure class="shot"><img src="img/lookfy-picker.png" width="390" height="844" alt="lookfy 예시 시안 문서를 휴대폰 폭으로 연 화면(가상 앱)" loading="lazy"><figcaption>예시 시안 문서를 390px 폭으로 연 화면(가상 앱)</figcaption></figure>

<h2 id="call">이렇게 부릅니다</h2>
<ul>
  <li>"/lookfy 10 설정 화면"처럼 개수와 대상을 줍니다. 개수가 없으면 30개입니다.</li>
  <li>"시안 N개", "시안 뽑아줘", "디자인 시안", "2차 시안"</li>
</ul>

<h2 id="card">시안 카드</h2>
<ul>
  <li>번호·이름, 한 줄 콘셉트, 방향, 특징, 장점과 고려할 점, 봐야 할 포인트 2~4개.</li>
  <li>번호는 한번 정하면 바꾸지 않습니다. 2차 라운드는 이어 번호(31~) 또는 라운드 접두(R2-01~)를 씁니다.</li>
  <li>포인트 버튼은 차이가 작아 말로 찾기 어려울 때만 둡니다. 누르면 해당 영역이 강조됩니다.</li>
  <li>2차 라운드에는 사용자 피드백 반영표와 조합 분석이 들어갑니다.</li>
</ul>

<h2 id="prompt">하단 프롬프트 형식</h2>
<pre><code>시안 선택 &lt;문서 제목&gt; &lt;날짜&gt;
문서: &lt;허브 URL&gt; (원본 &lt;경로&gt;) · 작업 &lt;ID&gt;
선택: &lt;번호&gt; &lt;이름&gt;
[&lt;번호&gt; &lt;이름&gt;] 의견: …
전체 의견: …
이 선택으로 진행해줘</code></pre>

<h2 id="build">만들기와 검증</h2>
<pre><code>node ~/.claude/skills/lookfy/scripts/build.cjs docs/design/YYYY-MM-DD-&lt;slug&gt;.json
node ~/.claude/skills/lookfy/scripts/check-count.cjs &lt;문서.html&gt; &lt;N&gt;
node ~/.claude/skills/htmlfy/scripts/verify.cjs &lt;문서.html&gt;
node ~/.claude/skills/lookfy/scripts/check-focus.cjs &lt;문서.html&gt;
node ~/.claude/skills/lookfy/scripts/test-mockup-picker.cjs &lt;허브 URL 또는 문서.html&gt;</code></pre>
<p>시안 수가 N과 같은지, 목업 안 글자 넘침·잘림·겹침이 0인지, 선택·의견이 프롬프트로 정확히 복사되는지 확인합니다.</p>`,
    },

    brief: {
      path: 'brief',
      nav: 'brief',
      title: 'brief',
      lead: '등록 프로젝트(없으면 현재 저장소)의 최근 하루 작업, 다음 행동, 결정할 것을 근거와 함께 브리핑합니다.',
      html: `
<h2 id="window">범위</h2>
<ul>
  <li>기본은 어제 00:00 KST부터 지금까지입니다. 사용자가 정한 기간·시간대·프로젝트가 우선합니다.</li>
  <li>프로젝트 등록부(<code>projectsJson</code>)가 있으면 등록된 프로젝트를, 없으면 현재 git 저장소만 봅니다.</li>
  <li>기간 안에 끝났거나 바뀐 일, 지금 진행·차단 중인 일, 다음 행동, 열린 결정을 모읍니다.</li>
</ul>

<h2 id="evidence">근거를 적게, 정확히</h2>
<ul>
  <li>각 프로젝트의 STATUS, 티켓, 결정 기록, 최근 Git·CI·배포 근거 중 필요한 것만 읽습니다.</li>
  <li>프로젝트마다 확인 시각과 범위(전체·일부·확인 안 함)를 적고, 빈 곳은 이유를 남깁니다.</li>
  <li>불확실한 내용은 추정·근거 충돌·오래됨·확인 불가로 표시합니다.</li>
  <li>문서 완성, 구현, 검증, 배포, 외부 제출을 구분합니다. 로컬 커밋은 배포가 아닙니다.</li>
</ul>

<h2 id="output">결과</h2>
<ul>
  <li>'핵심 요약'과 '상세 내용' 두 섹션입니다. 사용자 결정, 급한 차단, 추천 우선순위 3개 이하가 맨 위에 옵니다.</li>
  <li>읽고 요약하는 데서 끝납니다. 코드 변경, 커밋, 배포, 결정 확정은 하지 않습니다.</li>
  <li>이 스킬의 SKILL.md는 영어입니다.</li>
</ul>

<h2 id="call">이렇게 부릅니다</h2>
<ul>
  <li>"brief", "/brief", "업무 브리핑", "최근 하루 작업 정리"</li>
</ul>`,
    },

    'task-token-report': {
      path: 'task-token-report',
      nav: 'task-token-report',
      title: 'task-token-report',
      lead: '사용자가 측정을 요청한 작업에 한해, 로컬 실행 로그에서 실제 토큰과 경과 시간을 집계합니다.',
      html: `
<h2 id="when">언제 쓰나</h2>
<ul>
  <li>사용자가 작업별 토큰·시간 측정을 명시적으로 요청한 경우에만 씁니다. 일반 완료 보고에서는 자동으로 돌리지 않습니다.</li>
  <li>API 청구액이나 계정 사용 한도 조회에는 쓰지 않습니다.</li>
</ul>

<h2 id="source">읽는 로그</h2>
<ul>
  <li>Claude Code 세션 jsonl(<code>~/.claude/projects/&lt;인코딩된 작업 경로&gt;/&lt;세션ID&gt;.jsonl</code>)과 그 세션의 서브에이전트 로그.</li>
  <li>이전 형식인 Codex rollout도 읽습니다.</li>
  <li>Python 표준 라이브러리만 쓰고 네트워크를 쓰지 않습니다. 로그 원문은 보고서에 옮기지 않습니다.</li>
</ul>

<h2 id="run">실행</h2>
<pre><code>python3 &lt;스킬 폴더&gt;/scripts/report.py &lt;manifest.json&gt;</code></pre>
<pre><code>{
  "task_id": "OPS-EXAMPLE-0001",
  "started_at": "2026-11-27T01:00:00Z",
  "ended_at": null,
  "scope_complete": true,
  "sessions": [
    { "session_id": "&lt;세션ID&gt;", "include_subagents": true }
  ]
}</code></pre>

<h2 id="fields">보고 항목</h2>
<ul>
  <li>입력, 캐시 읽기, 캐시 쓰기, 출력, 추론 출력, 총 토큰</li>
  <li>경과 시간, 포함 범위(본 세션·서브에이전트), 집계 시점</li>
  <li>누락(<code>issues</code>)과 참고(<code>notes</code>)</li>
</ul>
<p>한 응답이 여러 줄로 기록돼도 응답 id로 한 번만 셉니다. 로컬 오류 메시지 줄은 빼고 셉니다.</p>`,
    },

    examples: {
      path: 'examples',
      nav: '사용 예',
      title: '사용 예',
      lead: '대화창에 이렇게 말하면 스킬이 문서를 만들고, 고른 결과는 프롬프트로 돌아옵니다.',
      html: `
<h2 id="report">조사 결과를 문서로 받기</h2>
<pre><code>LiveKit 정리해서 html로 보여줘 /htmlfy</code></pre>
<ol>
  <li>에이전트가 조사해 <code>docs/research/YYYY-MM-DD-livekit.html</code>을 만듭니다.</li>
  <li><code>verify.cjs</code>로 1280·390 폭을 검사하고 커밋합니다.</li>
  <li>문서를 브라우저로 띄웁니다. 맨 위 핵심 요약만 읽어도 결론을 알 수 있습니다.</li>
</ol>

<h2 id="decide">쌓인 결정에 한 번에 답하기</h2>
<pre><code>내가 결정할 거 정리해줘 /dcfy</code></pre>
<ol>
  <li>여러 프로젝트의 승인 대기·정책 문항을 결정 문서 한 장으로 모읍니다.</li>
  <li>문서에서 고르고 메모를 적은 뒤 '복사'를 누릅니다.</li>
  <li>대화창에 붙여 넣으면 에이전트가 답을 작업으로 처리하고, 같은 문서에 확정 기록을 남깁니다.</li>
</ol>

<h2 id="mockup">시안을 나란히 놓고 고르기</h2>
<pre><code>/lookfy 10 설정 화면</code></pre>
<ol>
  <li>서로 다른 방향의 시안 10개가 비교표와 카드로 나옵니다.</li>
  <li>마음에 드는 카드에서 '이 시안 선택'을 누르고, 카드마다 의견을 적습니다.</li>
  <li>하단 프롬프트를 복사해 붙여 넣으면 다음 라운드나 구현으로 이어집니다.</li>
</ol>

<h2 id="daily">하루를 정리하기</h2>
<pre><code>/brief</code></pre>
<p>어제 00:00 KST부터 지금까지 바뀐 일, 진행 중인 일, 다음 행동, 내가 결정할 것을 근거와 함께 받습니다.</p>

<h2 id="tokens">작업 비용 재기</h2>
<pre><code>이 작업에 토큰을 얼마나 썼는지 재 줘</code></pre>
<p>요청한 작업 범위의 세션 로그만 골라 task-token-report로 집계합니다.</p>`,
    },
  },
};
