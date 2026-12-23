import { useEffect, useState } from 'react'
import { searchPlaces, type Found } from './kakao'
import { Field } from './ui'

type State = { status: 'idle' | 'loading' | 'error' } | { status: 'done'; found: Found[] }

/** 고른 장소의 정보는 화면에만 보여 주고, 저장용으로는 사용자가 적은 검색어와 장소 ID만 넘긴다. */
export function PlaceSearch({ onPick }: { onPick: (query: string, id: string) => void }) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ status: 'idle' })
  const [picked, setPicked] = useState<Found | null>(null)
  const q = query.trim()

  useEffect(() => {
    if (picked || q.length < 2) {
      setState({ status: 'idle' })
      return
    }
    let live = true
    setState({ status: 'loading' })
    const t = setTimeout(() => {
      searchPlaces(q).then(
        (found) => live && setState({ status: 'done', found }),
        () => live && setState({ status: 'error' }),
      )
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, picked])

  return (
    <div className="search">
      <Field label="장소 이름으로 찾기">
        <input
          type="search"
          value={query}
          placeholder="예: 성수 서울숲"
          autoComplete="off"
          onChange={(e) => {
            setPicked(null)
            setQuery(e.target.value)
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
      </Field>
      <div role="status">
        {picked && (
          <p className="picked">
            <strong>{picked.name}</strong>
            <span className="sub">{picked.address}</span>
          </p>
        )}
        {state.status === 'loading' && <p className="sub">찾는 중이에요.</p>}
        {state.status === 'error' && <p className="sub">검색하지 못했어요. 아래에 직접 적어 주세요.</p>}
        {state.status === 'done' && !state.found.length && (
          <p className="sub">찾은 곳이 없어요. 지역 이름을 함께 적어 보세요.</p>
        )}
      </div>
      {state.status === 'done' && state.found.length > 0 && (
        <ul className="pick">
          {state.found.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked(p)
                  onPick(q, p.id)
                }}
              >
                <strong>{p.name}</strong>
                <span className="sub">{[p.kind, p.address].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
