import { useRef, useState, type FormEvent } from 'react'
import type { Run } from './App'
import { canSearch, kakaoPlaceUrl } from './kakao'
import { formatDate, mapUrl, parseShare, rankPlaces, safeUrl, visitedDates, wantCount } from './logic'
import { PlaceSearch } from './PlaceSearch'
import { CATEGORIES, type Category, type Data, type Place, type PlaceInput, type Store } from './types'
import { Field, Icon, Sheet } from './ui'

const FILTERS = { all: '전체', both: '둘 다 가고 싶은 곳', todo: '아직 안 가 본 곳' } as const
type Filter = keyof typeof FILTERS

export function wantLabel(p: Place, data: Data, me: string) {
  if (wantCount(p) >= 2) return '둘 다 가고 싶어요'
  const who = Object.keys(p.wants).find((id) => p.wants[id])
  if (!who) return ''
  return who === me ? '내가 가고 싶어요' : `${data.members.find((m) => m.id === who)?.name ?? '상대'} 님이 가고 싶어요`
}

export function Places({ data, store, run }: { data: Data; store: Store; run: Run }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<Place | 'new' | null>(null)
  const visited = visitedDates(data.plans)
  const shown = rankPlaces(data.places, visited).filter(
    (p) => filter === 'all' || (filter === 'both' ? wantCount(p) >= 2 : !visited.has(p.id)),
  )

  return (
    <section className="page">
      <div className="page-head">
        <h1>가고 싶은 곳</h1>
        <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" />장소 추가</button>
      </div>
      <div className="filters" role="group" aria-label="장소 거르기">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{FILTERS[f]}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="empty">
          {data.places.length === 0
            ? '아직 모아 둔 곳이 없어요. 지도 앱에서 본 곳을 하나 추가해 보세요.'
            : filter === 'both'
              ? '둘 다 고른 곳이 아직 없어요. 하트를 눌러 서로 가고 싶은 곳을 표시해 보세요.'
              : '모아 둔 곳을 모두 다녀왔어요.'}
        </p>
      ) : (
        <ul className="places">
          {shown.map((p) => {
            const mine = Boolean(p.wants[store.me.id])
            const date = visited.get(p.id)
            return (
              <li key={p.id} className="place">
                <button className="place-main" onClick={() => setEditing(p)} aria-label={`${p.name} 수정`}>
                  <strong>{p.name}</strong>
                  <span className="sub">{[p.category, p.area].filter(Boolean).join(', ')}</span>
                  {p.memo && <span className="memo">{p.memo}</span>}
                  <span className={wantCount(p) >= 2 ? 'want both' : 'want'}>{wantLabel(p, data, store.me.id)}</span>
                  {date && <span className="sub">{formatDate(date)}에 다녀왔어요</span>}
                </button>
                <div className="place-actions">
                  <button
                    className="icon-btn heart-btn"
                    aria-pressed={mine}
                    aria-label={`${p.name} 가고 싶어요`}
                    onClick={() => run(store.setWant(p.id, !mine))}
                  >
                    <Icon name="heart" />
                  </button>
                  <a className="icon-btn" href={mapUrl(p)} target="_blank" rel="noreferrer" aria-label={`${p.name} 지도에서 보기`}>
                    <Icon name="pin" />
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <PlaceSheet
          place={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(input) => {
            run(editing === 'new' ? store.addPlace(input) : store.updatePlace(editing.id, input))
            setEditing(null)
          }}
          onDelete={
            editing === 'new'
              ? undefined
              : () => {
                  run(store.deletePlace(editing.id))
                  setEditing(null)
                }
          }
        />
      )}
    </section>
  )
}

function PlaceSheet({ place, onClose, onSave, onDelete }: {
  place: Place | null
  onClose: () => void
  onSave: (p: PlaceInput) => void
  onDelete?: () => void
}) {
  const [v, setV] = useState<PlaceInput>({
    name: place?.name ?? '',
    area: place?.area ?? '',
    category: place?.category ?? '식당',
    url: place?.url ?? '',
    memo: place?.memo ?? '',
  })
  const [error, setError] = useState<{ name?: string; url?: string }>({})
  const [confirming, setConfirming] = useState(false)
  const [pasted, setPasted] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<PlaceInput>) => setV((o) => ({ ...o, ...patch }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = { ...v, name: v.name.trim(), area: v.area.trim(), url: v.url.trim(), memo: v.memo.trim() }
    const err = {
      ...(!next.name && { name: '장소 이름을 적어 주세요.' }),
      ...(next.url && !safeUrl(next.url) && { url: 'https://로 시작하는 주소를 넣어 주세요.' }),
    }
    setError(err)
    if (!Object.keys(err).length) onSave(next)
  }

  return (
    <Sheet title={place ? '장소 수정' : '장소 추가'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {!place && (
          <Field label="지도 앱에서 공유한 내용" hint="네이버 지도나 카카오맵에서 복사한 링크나 공유 내용을 붙여 넣어 주세요.">
            <textarea
              rows={2}
              onChange={(e) => {
                const found = parseShare(e.target.value)
                if (!found) return setPasted('')
                set(found)
                setPasted(found.name ? '이름과 링크를 채웠어요. 맞는지 확인해 주세요.' : '지도 링크를 담았어요. 이름만 적으면 저장할 수 있어요.')
                // PC에서 복사하면 링크만 온다. 이름을 바로 적을 수 있게 옮겨 준다.
                if (!found.name) nameRef.current?.focus()
              }}
            />
          </Field>
        )}
        {!place && <p className="picked" role="status">{pasted}</p>}
        {!place && canSearch && (
          <PlaceSearch onPick={(query, id) => set({ name: query.slice(0, 60), url: kakaoPlaceUrl(id) })} />
        )}
        <Field label="이름" hint={error.name ?? (canSearch ? '우리끼리 부르는 이름으로 바꿔도 돼요.' : undefined)}>
          <input ref={nameRef} value={v.name} maxLength={60} aria-invalid={Boolean(error.name)} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="지역">
          <input value={v.area} maxLength={40} placeholder="예: 서울 성동구" onChange={(e) => set({ area: e.target.value })} />
        </Field>
        <Field label="종류">
          <select value={v.category} onChange={(e) => set({ category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="지도 링크" hint={error.url ?? '비워 두면 이름으로 네이버 지도를 검색해요.'}>
          <input type="url" inputMode="url" value={v.url} maxLength={500} aria-invalid={Boolean(error.url)} onChange={(e) => set({ url: e.target.value })} />
        </Field>
        <Field label="메모">
          <textarea rows={2} maxLength={500} value={v.memo} onChange={(e) => set({ memo: e.target.value })} />
        </Field>
        <div className="sheet-actions">
          {onDelete && (confirming ? (
            <button type="button" className="btn danger" onClick={onDelete}>정말 삭제</button>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirming(true)}>삭제</button>
          ))}
          <button className="btn primary">저장</button>
        </div>
      </form>
    </Sheet>
  )
}
