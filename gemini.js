// 폰 버전의 AI: Firebase AI Logic을 거쳐 Gemini를 쓴다. PC판(내장 AI)과 Claude 링크판에서는 쓰지 않는다.
// 아래 값은 모두 공개값이라 저장소에 있어도 된다. 남용은 App Check가 막는다 (우리 주소에서 온 요청만 통과).
window.GEMINI = {
  host: 'bluelevel.github.io',
  model: 'gemini-3.5-flash-lite',
  siteKey: '6LeDbVQuAAAAAH4_yJS41InPQIpSwFcuXymJ1lOt', // reCAPTCHA Enterprise 사이트 키. 비어 있으면 Gemini를 쓰지 않는다
  config: {
    apiKey: 'AIzaSyBHHDZS6syd1KQkp6KvXol58fwqh2S1Pmc',
    authDomain: 'ai-game-studio-5d7d6.firebaseapp.com',
    projectId: 'ai-game-studio-5d7d6',
    messagingSenderId: '576132326345',
    appId: '1:576132326345:web:7784b03cac007fd61bbe18',
  },
};
