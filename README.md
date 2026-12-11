# 묵계초등학교 학사일정 관리

교직원이 함께 연간 학사일정(3월~다음 해 2월)을 등록·수정·공유하는 웹 페이지입니다.
FullCalendar 기반 달력, 공휴일·대체공휴일·기념일 자동 반영, 월별 수업일수·휴업일수 자동 계산, 엑셀 내려받기를 지원합니다.

## 폴더 구성

| 경로 | 설명 |
|---|---|
| `index.html` | 화면 전체(HTML·CSS·JS 한 파일) |
| `config.js` | 저장 방식(`local`·`static`·`firebase`)과 Firebase 웹 설정 |
| `data/holidays.json` | 공휴일·기념일 데이터 — GitHub Actions 가 매주 자동 갱신 |
| `data/schedule.json` | `static` 방식에서 모두가 보는 게시용 일정 파일 |
| `firebase/firestore.open.rules` | 로그인 없는 공개 편집(연습용) 규칙 |
| `firebase/firestore.rules` | 로그인·구성원 권한(실제 운영용) 규칙 |
| `scripts/sync-holidays.mjs` | 공공데이터포털 특일정보 API → `data/holidays.json` |
| `.github/workflows/pages.yml` | GitHub Pages 배포 |
| `.github/workflows/sync-holidays.yml` | 공휴일·기념일 주간 자동 동기화 |
| `apps-script/Code.gs` | (선택) Google Apps Script + 시트 방식 백엔드 |

## 저장 방식 고르기

| 방식 | 데이터베이스 | 누가 편집 | 적합한 경우 |
|---|---|---|---|
| **firebase + `login: false`** (현재 설정) | Firebase Firestore(무료 Spark 요금제) | **로그인 없이 주소를 아는 누구나**, 실시간 | 연습·시연 |
| firebase + `login: true` | Firebase Firestore | 등록된 교직원만(Google 로그인), 실시간 | 실제 학교 운영 |
| static | 없음(GitHub 저장소 파일) | 담당자 1명이 편집 후 파일 업로드 | 담당자가 정리해 공지만 |
| local | 없음(브라우저 저장) | 이 브라우저 사용자 | 체험·개인 정리 |

## 빠른 배포 (GitHub Pages)

1. GitHub 에서 새 저장소를 만들고 이 폴더의 파일을 올립니다. **학교 내부 문서(PDF·엑셀·백업 파일)는 올리지 마세요**(`.gitignore` 로 제외됨).
2. 저장소 **Settings → Pages → Build and deployment → Source: GitHub Actions** 를 선택합니다.
3. **Actions** 탭 → `홈페이지 배포` → **Run workflow**. 1~2분 뒤 `https://<계정>.github.io/<저장소>/` 로 접속됩니다.
4. 이후에는 파일을 고쳐 커밋할 때마다 자동으로 다시 배포됩니다.

> GitHub 무료 계정은 공개 저장소에서만 Pages 를 쓸 수 있습니다. `firebase` 방식은 일정 데이터가 저장소가 아니라 Firestore 에 있고, 로그인한 등록 교직원만 읽을 수 있습니다.

## Firebase 연결 — 로그인 없는 공개 편집 (연습용, 약 10분)

GitHub 자체에는 화면에서 바로 읽고 쓸 수 있는 데이터베이스가 없습니다. 그래서 데이터는 Firebase(무료)에 저장합니다.

1. [Firebase 콘솔](https://console.firebase.google.com) → **프로젝트 추가**(Google 애널리틱스는 꺼도 됨).
2. **Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3 (서울)` → 프로덕션 모드.
3. **Firestore → 규칙** 탭에 `firebase/firestore.open.rules` 내용을 붙여 넣고 **게시**.
4. **프로젝트 설정(톱니) → 일반 → 내 앱 → 웹 앱(</>) 추가** → `firebaseConfig` 의 `apiKey`·`authDomain`·`projectId`·`appId` 를 `config.js` 에 붙여 넣고 `storage: 'firebase'` 로 바꿔 커밋(`login: false` 는 그대로).
5. 사이트를 열면 로그인 없이 바로 등록·수정됩니다. 처음 저장할 때 이름을 한 번 묻고, 변경 이력에 남깁니다.

> 주소를 아는 누구나 고치고 지울 수 있습니다. 실제 운영으로 바꿀 때는 아래 절차대로 로그인을 켜세요.

## Firebase 연결 — Google 로그인 (실제 운영)

1. [Firebase 콘솔](https://console.firebase.google.com) → **프로젝트 추가**(Google 애널리틱스는 꺼도 됨).
2. **Authentication → 시작하기 → Sign-in method → Google** 사용 설정.
3. **Authentication → 설정 → 승인된 도메인**에 `<계정>.github.io` 추가.
4. **Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3 (서울)` → 프로덕션 모드.
5. **Firestore → 규칙** 탭에 `firebase/firestore.rules` 내용을 붙여 넣고 **게시**.
6. **Firestore → 데이터** 탭 → 컬렉션 `members` → 문서 ID = 관리자 Gmail 주소(소문자) → 필드 `role`(문자열) = `admin`, `name`(문자열) = 이름.
7. **프로젝트 설정(톱니) → 일반 → 내 앱 → 웹 앱(</>) 추가** → 표시되는 `firebaseConfig` 의 `apiKey`·`authDomain`·`projectId`·`appId` 를 `config.js` 에 붙여 넣고 `storage: 'firebase'`, `login: true` 로 바꿔 커밋.
8. 관리자로 로그인 → 메뉴 **구성원·권한 관리**에서 교직원 Gmail 을 `편집` 또는 `보기` 권한으로 추가.

`apiKey` 등 웹 설정값은 공개되어도 되는 식별값입니다. 실제 보호는 보안 규칙(5단계)이 합니다.

## DB 없이 운영 (static)

1. `config.js` 에서 `storage: 'static'` 으로 바꿔 커밋 → 모두 읽기 전용으로 봅니다.
2. 담당자는 주소 끝에 `?edit` 를 붙여 열고(예: `…/index.html?edit`) 일정을 입력합니다. 입력 내용은 담당자 브라우저에만 저장됩니다.
3. 메뉴 **게시용 데이터 파일 저장** → 받은 `schedule.json` 을 저장소 `data` 폴더에 업로드(덮어쓰기) → 커밋 → 1~2분 뒤 반영.

`data/schedule.json` 은 누구나 열람할 수 있는 공개 파일이 됩니다. 외부 공개가 곤란한 내용은 넣지 마세요.

## 공휴일·기념일 자동 동기화

1. [공공데이터포털](https://www.data.go.kr)에서 **한국천문연구원_특일 정보** 활용 신청(자동 승인) → 마이페이지에서 **일반 인증키** 확인.
2. 저장소 **Settings → Secrets and variables → Actions → New repository secret** → 이름 `DATA_GO_KR_KEY`, 값 = 인증키.
3. **Actions** 탭 → `공휴일·기념일 자동 동기화` → **Run workflow** 로 첫 실행. 이후 매주 월요일 아침 자동 실행되고, 바뀐 내용이 있으면 홈페이지가 자동으로 다시 배포됩니다.

인증키는 Secret 에만 넣고 코드·파일에 적지 마세요. 아직 발표되지 않은 해는 내장 규칙과 음력표(2036년까지)로 계산하며, 정부가 임시공휴일을 지정하면 다음 동기화 때 자동 반영됩니다.

## 사용한 오픈소스

- [FullCalendar](https://fullcalendar.io) v6 (MIT) — 월간·연간 달력
- [ExcelJS](https://github.com/exceljs/exceljs) v4 (MIT) — 엑셀 내려받기
- [Firebase JS SDK](https://firebase.google.com/docs/web/setup) v10 (Apache-2.0) — `firebase` 방식에서만 사용
