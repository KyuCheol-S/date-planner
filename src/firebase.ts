import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { createFirestoreStore } from './firestoreStore'

export function connect(config: FirebaseOptions) {
  const app = initializeApp(config)
  const auth = getAuth(app)
  // 지하철처럼 연결이 끊긴 곳에서도 마지막으로 본 코스를 열 수 있게 한다.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  return {
    onUser: (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb),
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth),
    storeFor: (u: User) =>
      createFirestoreStore(db, { id: u.uid, name: (u.displayName || '이름 없음').slice(0, 40) }),
  }
}
export type Connection = ReturnType<typeof connect>
