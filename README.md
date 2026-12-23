# 하루 코스

가고 싶은 곳을 함께 모으고, 날짜별 하루 코스로 잇는 웹입니다. React + Vite로 만들었고 GitHub Pages에 배포하며, 데이터는 Firebase(Firestore)에 저장합니다.

`src/firebaseConfig.ts`가 `null`이면 예시 데이터가 든 **체험 모드**로 열리고, 내용은 그 브라우저에만 저장됩니다.

## Firebase 연결

[Firebase 콘솔](https://console.firebase.google.com/)에서 진행합니다. 메뉴 이름은 콘솔 개편에 따라 조금 다를 수 있습니다.

1. 프로젝트를 만듭니다. Google 애널리틱스는 꺼도 됩니다.
2. **Authentication**에서 로그인 방법으로 **Google**을 켭니다.
3. **Authentication > 설정 > 승인된 도메인**에 배포 주소의 도메인(`<GitHub 아이디>.github.io`)을 추가합니다.
4. **Firestore Database**를 프로덕션 모드로 만듭니다. 위치는 나중에 바꿀 수 없으니 서울(`asia-northeast3`)을 고릅니다.
5. Firestore의 **규칙** 탭에 [`firestore.rules`](firestore.rules) 내용을 붙여 넣고 게시합니다.
6. Firestore의 **데이터** 탭에서 컬렉션 `private`, 문서 ID `access`, 필드 `emails`(array)를 만들고 허용할 구글 계정 이메일을 string으로 넣습니다. **이메일은 이 저장소에 적지 않습니다.**
7. **프로젝트 설정 > 내 앱**에서 웹 앱을 등록하고, 나온 `firebaseConfig` 값을 `src/firebaseConfig.ts`에 넣습니다.

`firebaseConfig`는 브라우저에 공개되는 식별자이며 비밀번호가 아닙니다. 데이터는 5번 규칙과 6번 허용 목록이 지킵니다. 서비스 계정 키(JSON)는 필요하지 않으니 저장소에 올리지 마세요.

## 카카오맵 장소 검색

1. [카카오 개발자 사이트](https://developers.kakao.com/console/app)에서 앱을 만들고 **카카오맵 > 사용 설정**을 ON으로 바꿉니다. 무료 쿼터는 계정에서 처음 활성화한 앱에만 주어집니다.
2. **플랫폼 키 > JavaScript 키** 설정의 **JavaScript SDK 도메인**에 배포 주소(`https://<GitHub 아이디>.github.io`)를 등록합니다.
3. JavaScript 키를 `src/kakaoConfig.ts`에 넣습니다. REST API 키와 Admin 키는 넣지 않습니다.

카카오 정책상 검색 결과의 주소와 좌표는 저장할 수 없습니다. 이 앱은 사용자가 적은 이름과 카카오맵 장소 링크만 저장합니다.

## 배포

저장소 **Settings > Pages > Source**를 **GitHub Actions**로 바꾸면 `main`에 올릴 때마다 테스트와 빌드를 거쳐 배포됩니다.

## 개발

```sh
npm install
npm run dev          # 개발 서버
npm test             # 시간 계산 등 단위 테스트
npm run test:rules   # 보안 규칙 테스트 (Java 25 이상 필요)
npm run build
```
