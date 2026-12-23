import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { App } from './App'
import { firebaseConfig } from './firebaseConfig'
import type { Connection } from './firebase'
import { createLocalStore } from './localStore'
import type { Store } from './types'

export function Root() {
  const [demo] = useState(() => (firebaseConfig ? null : createLocalStore()))
  return demo ? <App store={demo} /> : <SignedIn />
}

function SignedIn() {
  const [conn, setConn] = useState<Connection | null>(null)
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [store, setStore] = useState<Store | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let off = () => {}
    let live = true
    import('./firebase')
      .then(({ connect }) => {
        if (!live) return
        const c = connect(firebaseConfig!)
        setConn(c)
        off = c.onUser((u) => {
          setUser(u)
          setStore(u ? c.storeFor(u) : null)
        })
      })
      .catch(() => setError('페이지를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.'))
    return () => {
      live = false
      off()
    }
  }, [])

  if (conn && user && store) {
    return <App key={user.uid} store={store} email={user.email ?? ''} onSignOut={conn.signOut} />
  }
  if (user === undefined && !error) return <main className="gate" aria-busy="true"><p>불러오는 중이에요.</p></main>

  const inKakao = /KAKAOTALK/i.test(navigator.userAgent)
  const signIn = () => {
    setError('')
    conn?.signIn().catch((e: { code?: string }) => {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return
      setError(
        e.code === 'auth/popup-blocked'
          ? '로그인 창이 차단됐어요. 이 사이트의 팝업을 허용한 뒤 다시 눌러 주세요.'
          : e.code === 'auth/unauthorized-domain'
            ? 'Firebase 콘솔의 Authentication > 설정 > 승인된 도메인에 이 주소를 추가해 주세요.'
            : `로그인하지 못했어요. 다시 시도해 주세요. (${e.code ?? '알 수 없는 오류'})`,
      )
    })
  }
  return (
    <main className="gate">
      <h1>하루 코스</h1>
      {inKakao ? (
        <>
          <p>카카오톡 안에서는 구글 로그인을 할 수 없어요. 기본 브라우저에서 열어 주세요.</p>
          <a className="btn primary" href={`kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`}>
            브라우저에서 열기
          </a>
        </>
      ) : (
        <>
          <p>가고 싶은 곳을 모으고, 하루 코스로 이어요.</p>
          <button className="btn primary" onClick={signIn} disabled={!conn}>구글 계정으로 로그인</button>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  )
}
