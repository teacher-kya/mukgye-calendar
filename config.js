/* 묵계초등학교 학사일정 — 배포 설정 파일
   index.html 과 같은 폴더(GitHub 저장소 맨 위)에 둡니다.
   ※ 비밀번호나 공공데이터포털 인증키를 넣는 파일이 아닙니다.
     Firebase 웹 설정값(apiKey 등)은 공개되어도 되는 식별값이며, 접근 범위는 Firebase 보안 규칙이 정합니다. */
window.MUKGYE_CONFIG = {
  /* 저장 방식
     'local'    : 이 브라우저에만 저장 (체험·개인용)
     'static'   : 저장소의 data/schedule.json 을 모두가 읽기 전용으로 봄 — DB 없이 GitHub 만으로 운영
                  (관리자는 주소 끝에 ?edit 를 붙여 편집 → 메뉴 ‘게시용 데이터 파일 저장’ → 저장소에 업로드)
     'firebase' : Firebase 에 저장해 여러 사람이 실시간으로 함께 편집 */
  storage: 'firebase',

  /* storage: 'firebase' 일 때 로그인 여부
     false : 로그인 없이 주소를 아는 누구나 등록·수정 (연습·시연용) → 규칙 파일 firebase/firestore.open.rules
     true  : 등록된 교직원만 Google 로그인 후 사용 (실제 운영용)   → 규칙 파일 firebase/firestore.rules */
  login: false,

  /* storage: 'firebase' 일 때만 사용 — Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹 앱)의 firebaseConfig 값을 붙여 넣으세요. */
  firebase: {
    apiKey: 'AIzaSyD66Y7rv33614hHCpv7Pd9moGe63DTib0Y',
    authDomain: 'mukgye-calendar.firebaseapp.com',
    projectId: 'mukgye-calendar',
    appId: '1:246771656719:web:bdf351c57d7752c50edb7a',
  },
};
