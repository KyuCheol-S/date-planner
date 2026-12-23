import type { FirebaseOptions } from 'firebase/app'

/**
 * Firebase 콘솔 > 프로젝트 설정 > 내 앱 > SDK 설정 및 구성의 firebaseConfig 값을 넣는다.
 * 이 값은 브라우저에 공개되는 식별자이며 비밀번호가 아니다. 데이터 보호는 firestore.rules가 맡는다.
 * null이면 이 기기에만 저장되는 체험 모드로 열린다.
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyCmOtqbwIdNfeNNJEdI78EoArRCuV_0PUA',
  authDomain: 'date-planner-e3f73.firebaseapp.com',
  projectId: 'date-planner-e3f73',
  storageBucket: 'date-planner-e3f73.firebasestorage.app',
  messagingSenderId: '341827774947',
  appId: '1:341827774947:web:780a6d6a50a37f5a6a18d6',
}
