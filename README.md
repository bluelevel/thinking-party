# 생각하는 동료들

동료 셋이 성격, 관계, 기억에 따라 스스로 행동하는 턴제 RPG. 명령을 거부하기도 하고, 겪은 일을 오래 기억한다.

- 플레이(폰 세로 화면): `https://bluelevel.github.io/thinking-party/`
- 폰에 설치: 갤럭시는 크롬 메뉴 → 홈 화면에 추가, 아이폰은 사파리 공유 → 홈 화면에 추가
- 주소로 여는 버전은 Firebase AI Logic으로 Gemini를 쓴다. 연결이 안 되거나 무료 사용량을 넘기면 저장된 기본 행동으로 움직인다

## 여행길
어스름 숲길 → 반딧불 늪(독) → 무너진 다리 → 수정 동굴(단단한 골렘) → 재의 봉우리(용). 전투 사이마다 모닥불에서 쉬고 대화한다.

## 합동기
짝의 호감도가 기준을 넘으면 풀린다. 규칙은 rules.js의 SKILLS에서 `with`가 있는 기술이다.
- 불꽃의 검 (카이+세라): 적 하나에게 아주 큰 피해
- 수호의 맹세 (카이+리나): 모두 회복하고 이번 라운드 받는 피해 감소
- 방패와 빛 (보른+리나): 준 피해에 비례해 아군 모두에게 보호막
- 천둥 도끼 (세라+보른): 적 모두에게 피해를 주고 이번 라운드 공격을 약하게 함

## 구조
빌드 없는 HTML/CSS/JS. 저장소 최상위가 그대로 게임이다.

- `rules.js` 규칙, `ai.js` 성격과 AI 연결, `lines.js` 저장된 대사, `ui.js` 화면, `fx.js` 동작과 효과음, `gl.js` WebGL 효과, `sprites.js` 캐릭터를 놓는 자리와 아이콘, `skin.js` WebGL 캐릭터, `music.js` 배경 음악, `save.js` 저장, `tests/` 시험
- `gemini.js` 폰 버전 AI 설정 (모두 공개값), `vendor/firebase/` Firebase JS SDK 13.5.1 (Apache-2.0)
- `art/` 캐릭터 그림 (Stable Diffusion XL 1.0으로 그려 손질함), `scenery.js` 배경 일곱 장면 (코드로 그린 SVG)
- `sw.js`, `manifest.webmanifest`, `icons/` 설치와 오프라인
- `pc/` (더 이상 만들지 않음) 내장 AI(llama.cpp + Qwen3 4B)로 하는 Windows용 실행 파일. `pc/build.sh`가 게임과 묶어 zip을 만든다

글꼴: Black Han Sans (SIL OFL 1.1), 한글 2350자로 줄여서 사용
