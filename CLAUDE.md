# 생각하는 동료들
혼자 하는 턴제 RPG 웹앱(PWA). 동료 셋이 성격·관계·기억을 보고 스스로 행동한다. 빌드 없는 순수 HTML/CSS/JS.
- 실행 주소: https://bluelevel.github.io/thinking-party/ (GitHub Pages, main 브랜치)
- 안드로이드 크롬, iOS 사파리, PC에서 모두 동작해야 한다. 폰과 PC(pc/build.sh로 zip)가 같은 파일을 쓴다
- 합법 행동·피해·호감도는 rules.js가 정하고, AI는 그중에서 고르고 말만 한다. AI가 없으면 ai.js의 기본 행동(fallback)으로 움직인다
- AI 연결 순서는 내장 AI(PC) → Claude(링크판) → Gemini(폰). Gemini는 Firebase 프로젝트 ai-game-studio-5d7d6(슬라임 파티와 공용)의 AI Logic, App Check(reCAPTCHA Enterprise) 필수. gemini.js의 siteKey가 비면 쓰지 않는다. 비밀 키는 저장소에 넣지 않는다
- 폰 세로 화면은 스크롤 없는 한 화면 + 아래 탭(style.css의 portrait 구역, ui.js의 tab). 폭 412px와 작은 아이폰 375x553에서 확인한다
- 파일을 추가하면 sw.js의 FILES에 넣고 CACHE 숫자를 올린다. 캐시와 localStorage는 bluelevel.github.io의 다른 게임과 함께 쓰므로 이름 앞에 thinking-party-, party- 를 붙인다
- 답변은 한국어로, 짧고 핵심만
