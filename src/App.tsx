import { useEffect, useState } from 'react'
import { PlanDetail, PlanList } from './Plans'
import { Places } from './Places'
import type { Data, Store } from './types'

export type Run = (p: Promise<void>) => void

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const f = () => {
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return hash
}

export function App({ store, email, onSignOut }: { store: Store; email?: string; onSignOut?: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const hash = useHash()

  useEffect(
    () => store.subscribe(setData, (e) => setProblem((e as { code?: string }).code ?? e.message)),
    [store],
  )
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(t)
  }, [toast])

  // 오프라인이면 저장 약속이 연결될 때까지 끝나지 않으므로 기다리지 않고 실패만 알린다.
  const run: Run = (p) => {
    p.catch(() => setToast('저장하지 못했어요. 다시 시도해 주세요.'))
  }

  if (problem) {
    return (
      <main className="gate">
        <h1>{problem === 'permission-denied' ? '아직 허용되지 않은 계정이에요' : '데이터를 불러오지 못했어요'}</h1>
        <p>
          {problem === 'permission-denied'
            ? `${email} 계정을 허용 목록에 추가하거나 다른 계정으로 로그인해 주세요.`
            : `잠시 뒤 새로고침해 주세요. (${problem})`}
        </p>
        {onSignOut && <button className="btn" onClick={onSignOut}>다른 계정으로 로그인</button>}
      </main>
    )
  }
  if (!data) return <main className="gate" aria-busy="true"><p>불러오는 중이에요.</p></main>

  const planId = hash.match(/^#plan-(.+)$/)?.[1]
  const plan = planId && data.plans.find((p) => p.id === planId)
  const onPlaces = hash === '#places'

  return (
    <>
      <header className="top">
        <a className="brand" href="#courses">하루 코스</a>
        <nav aria-label="주 메뉴">
          <a href="#courses" aria-current={onPlaces ? undefined : 'page'}>코스</a>
          <a href="#places" aria-current={onPlaces ? 'page' : undefined}>장소</a>
        </nav>
        {onSignOut ? (
          <button className="text-btn account" onClick={onSignOut}>로그아웃</button>
        ) : (
          <span className="account demo">체험 모드</span>
        )}
      </header>
      <main>
        {onPlaces ? (
          <Places data={data} store={store} run={run} />
        ) : plan ? (
          <PlanDetail key={plan.id} plan={plan} data={data} store={store} run={run} />
        ) : (
          <PlanList data={data} store={store} run={run} missing={Boolean(planId)} />
        )}
      </main>
      <div className="toast" role="status">{toast && <p>{toast}</p>}</div>
    </>
  )
}
