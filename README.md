# 생각하는 동료들

동료 셋이 성격, 관계, 기억에 따라 스스로 행동하는 턴제 RPG. 명령을 거부하기도 하고, 겪은 일을 오래 기억한다.

- 플레이(폰, PC): `https://bluelevel.github.io/thinking-party/`
- 폰에 설치: 갤럭시는 크롬 메뉴 → 홈 화면에 추가, 아이폰은 사파리 공유 → 홈 화면에 추가
- 주소로 여는 버전에는 아직 AI가 연결되어 있지 않아 동료가 저장된 기본 행동으로 움직인다

## 구조
빌드 없는 HTML/CSS/JS. 저장소 최상위가 그대로 게임이다.

- `rules.js` 규칙, `ai.js` 성격과 AI 연결, `ui.js` 화면, `fx.js` 동작과 효과음, `sprites.js` 그림, `save.js` 저장
- `sw.js`, `manifest.webmanifest`, `icons/` 설치와 오프라인
- `pc/` 내장 AI(llama.cpp + Qwen3 4B)로 하는 Windows용 실행 파일. `pc/build.sh`가 게임과 묶어 zip을 만든다

글꼴: Black Han Sans (SIL OFL 1.1), 한글 2350자로 줄여서 사용
