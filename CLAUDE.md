# 생각하는 동료들
혼자 하는 턴제 RPG 웹앱(PWA). 동료 셋이 성격·관계·기억을 보고 스스로 행동한다. 빌드 없는 순수 HTML/CSS/JS.
- 실행 주소: https://bluelevel.github.io/thinking-party/ (GitHub Pages, main 브랜치)
- 폰 세로 화면만 기준으로 만든다 (안드로이드 크롬, iOS 사파리). PC판은 2026-12-29부터 하지 않기로 했다. pc/ 폴더는 옛것으로 남아 있을 뿐이다
- 합법 행동·피해·호감도는 rules.js가 정하고, AI는 그중에서 고르고 말만 한다. AI가 없으면 ai.js의 기본 행동(fallback)으로 움직인다
- AI 연결 순서는 내장 AI(PC) → Claude(링크판) → Gemini(폰). Gemini는 Firebase 프로젝트 ai-game-studio-5d7d6(슬라임 파티와 공용)의 AI Logic, App Check(reCAPTCHA Enterprise) 필수. gemini.js의 siteKey가 비면 쓰지 않는다. 2026-12-30부터 켜져 있다. 응답은 1~8초로 들쭉날쭉하고 9초를 넘기면 저장된 행동을 쓴다. 욕설이 섞인 답은 버린다(ai.js RUDE). 비밀 키는 저장소에 넣지 않는다
- 스테이지는 rules.js의 STAGES 배열이 전부다. 추가하려면 STAGES 한 칸, scenery.js 장면(key와 같은 이름), sprites.js 그림(kind), ai.js의 FOES와 FOE_TALK 또는 GRUNT를 넣는다. 적 id는 스테이지끼리 겹치면 안 된다(저장이 적 id로 스테이지를 찾는다). 난이도는 기본 행동끼리 모의 전투로 완주 85~90%에 맞춘다
- 동료 넷은 자세와 표정이 서로 확실히 달라야 한다(카이 돌격, 리나 지팡이를 안음, 보른 도끼를 메고 허리에 손, 세라 떠 있는 책에 앉음). 표정은 sprites.js의 ex()로 norm, act, hurt, joy, down 다섯 가지를 그리고 style.css가 상황에 맞는 하나를 보여 준다
- 호감도는 천천히 오르게 한다(사용자 요청). 대신 맞아 주기 +5, 위급할 때 치료 +3, 승리 +2, 모닥불마다 최대 +4. 합동기는 어렵게 풀린다(사용자 요청): 불꽃의 검과 수호의 맹세는 대화를 많이 하면 첫 여행 막바지, 천둥 도끼는 2회차, 방패와 빛은 2~3회차가 기준이다. 적은 회차마다 강해지고(rules.js의 HARDER), 완주 비율은 1회차가 가장 높고 회차마다 떨어져야 한다(1회차 약 95%, 5회차 약 60%, 8회차 약 40%)
- 화면은 스크롤 없는 한 화면 + 아래 탭(ui.js의 tab). 그림은 이미지 파일 없이 sprites.js(캐릭터, 아이콘)와 scenery.js(배경)가 SVG로 그린다. 빛은 오른쪽 위, 외곽선은 짙은 자주색으로 통일한다. 폭 412px와 작은 아이폰 375x553에서 확인한다
- AI가 없을 때의 대사와 모닥불 답은 모두 lines.js에 있다(폰은 대부분 이것으로 논다). 최근에 한 말은 피해서 고르고, 리나가 보른과 세라를 부르는 호칭은 ai.js의 call()이 사이에 맞게 바꾼다. 배경 음악은 music.js가 장면마다 합성한다
- 고친 뒤에는 tests/ 를 돌린다: combos, memory(규칙), balance(회차별 완주 비율), save, journey, offline, skin(브라우저, playwright 필요). 줄 앞이 X면 실패다
- 캐릭터는 skin.js가 WebGL로 그린다. heroes.js(주인공)와 sprites.js(적)의 그림을 색, 높이, 금속·발광·흔들림 재료로 구운 뒤 셰이더로 조명과 효과를 입힌다. 기운 색, 등불, 고유 연출은 SPEC, 장면별 조명은 LIGHT에 있다. 화면에는 그림(SVG)이 숨은 채 남아 있고 팔 각도와 표정 class를 거기서 읽는다. WebGL을 못 쓰면 이 그림이 그대로 보인다. 사용자는 만화풍 그림이 아니라 이런 WebGL 효과 캐릭터를 원했다
- 화려한 효과는 gl.js(WebGL, 라이브러리 없음)가 그린다. 뒤 캔버스 #back은 배경 SVG를 그림으로 구워 조명·안개·일렁임을 입히고, 앞 캔버스 #front는 입자와 큰 효과(BIG의 셰이더)에 빛 번짐을 더한다. 연출 순서는 fx.js의 act()에 있고, GL.on이 거짓이면 같은 함수가 옛 SVG 효과를 쓴다(둘 다 살려 둔다). 느리면 단계(LEVELS)를 스스로 낮춘다. 주소에 ?gl=0이면 끈다. ?fast 시험은 기본으로 끄고 ?fast&gl로 켠다
- 파일을 추가하면 sw.js의 FILES에 넣고 CACHE 숫자를 올린다. 캐시와 localStorage는 bluelevel.github.io의 다른 게임과 함께 쓰므로 이름 앞에 thinking-party-, party- 를 붙인다
- 답변은 한국어로, 짧고 핵심만
