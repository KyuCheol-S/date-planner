import { Fragment, useState, type CSSProperties, type FormEvent } from 'react'
import type { Run } from './App'
import {
  DEFAULT_TRAVEL, dDay, formatClock, formatDate, formatDuration, localDate, mapUrl, moveStop, newId,
  rankPlaces, removeStop, sortedStops, splitPlans, timeline, visitedDates,
} from './logic'
import { wantLabel } from './Places'
import type { Data, Plan, PlanInput, Store } from './types'
import { Field, Icon, Sheet } from './ui'

const LINES = ['#00a05a', '#2f6fde', '#e0662b', '#9a5bc4', '#c79a00']
/** 코스마다 노선 색 하나. 추가한 순서에 따라 고정된다. */
const lineColor = (p: Plan) =>
  ({ '--line': LINES[[...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % LINES.length] }) as CSSProperties

const STAYS = [30, 45, 60, 90, 120, 150, 180, 240, 300]
const TRAVELS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120, 150, 180]
/** 목록에 없는 값이 저장돼 있어도 선택지에서 사라지지 않게 한다. */
const withValue = (list: number[], v: number) => (list.includes(v) ? list : [...list, v].sort((a, b) => a - b))

function MiniLine({ plan }: { plan: Plan }) {
  const stops = sortedStops(plan)
  if (!stops.length) return <p className="sub">아직 담은 장소가 없어요.</p>
  return (
    <ol className="mini">
      {stops.slice(0, 4).map((s) => <li key={s.id}><span>{s.name}</span></li>)}
      {stops.length > 4 && <li className="more"><span>외 {stops.length - 4}곳</span></li>}
    </ol>
  )
}

export function PlanList({ data, store, run, missing }: { data: Data; store: Store; run: Run; missing: boolean }) {
  const [creating, setCreating] = useState(false)
  const { upcoming, past } = splitPlans(data.plans)
  const [next, ...later] = upcoming

  const card = (p: Plan, lead = false) => (
    <li key={p.id} style={lineColor(p)}>
      <a className={lead ? 'plan lead' : 'plan'} href={`#plan-${p.id}`}>
        <span className="when">{formatDate(p.date)} {p.start}<b>{dDay(p.date)}</b></span>
        <strong>{p.title || '이름 없는 코스'}</strong>
        <MiniLine plan={p} />
      </a>
    </li>
  )

  return (
    <section className="page">
      {missing && <p className="notice">이 코스는 삭제됐거나 주소가 잘못됐어요.</p>}
      <div className="page-head">
        <h1>다음 데이트</h1>
        <button className="btn primary" onClick={() => setCreating(true)}><Icon name="plus" />새 코스</button>
      </div>
      {next ? (
        <ul className="plans">{card(next, true)}</ul>
      ) : (
        <p className="empty">잡힌 날짜가 없어요. 만날 날부터 정하고 코스를 채워 보세요.</p>
      )}
      {later.length > 0 && <><h2>그다음</h2><ul className="plans">{later.map((p) => card(p))}</ul></>}
      {past.length > 0 && (
        <details>
          <summary>지난 데이트 {past.length}번</summary>
          <ul className="plans">{past.map((p) => card(p))}</ul>
        </details>
      )}
      {creating && (
        <PlanSheet
          onClose={() => setCreating(false)}
          onSave={(input) => {
            const { id, done } = store.addPlan(input)
            run(done)
            location.hash = `#plan-${id}`
          }}
        />
      )}
    </section>
  )
}

function PlanSheet({ plan, onClose, onSave, onDelete }: {
  plan?: Plan
  onClose: () => void
  onSave: (p: PlanInput) => void
  onDelete?: () => void
}) {
  const [v, setV] = useState<PlanInput>({
    title: plan?.title ?? '', date: plan?.date ?? localDate(), start: plan?.start ?? '13:00',
  })
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!v.date || !v.start) return setError('날짜와 만나는 시간을 모두 골라 주세요.')
    onSave({ ...v, title: v.title.trim() })
  }
  return (
    <Sheet title={plan ? '코스 정보 수정' : '새 코스'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="pair">
          <Field label="날짜"><input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></Field>
          <Field label="만나는 시간"><input type="time" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} /></Field>
        </div>
        <Field label="코스 이름" hint="비워 두고 나중에 정해도 돼요.">
          <input value={v.title} maxLength={60} placeholder="예: 성수에서 하루" onChange={(e) => setV({ ...v, title: e.target.value })} />
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sheet-actions">
          {onDelete && (confirming ? (
            <button type="button" className="btn danger" onClick={onDelete}>정말 삭제</button>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirming(true)}>코스 삭제</button>
          ))}
          <button className="btn primary">{plan ? '저장' : '코스 만들기'}</button>
        </div>
      </form>
    </Sheet>
  )
}

export function PlanDetail({ plan, data, store, run }: { plan: Plan; data: Data; store: Store; run: Run }) {
  const [sheet, setSheet] = useState<'info' | 'add' | null>(null)
  const stops = timeline(plan)
  const last = stops.at(-1)
  const area = (placeId: string | null) => data.places.find((p) => p.id === placeId)

  const add = (name: string, placeId: string | null) => {
    run(store.patchStops(plan.id, {
      [newId()]: { name, placeId, stay: 60, travel: null, order: (last?.order ?? -1) + 1 },
    }))
    setSheet(null)
  }

  return (
    <section className="page detail" style={lineColor(plan)}>
      <a className="back" href="#courses"><Icon name="back" />코스 목록</a>
      <div className="page-head">
        <div>
          <h1>{plan.title || '이름 없는 코스'}</h1>
          <p className="when">{formatDate(plan.date)}<b>{dDay(plan.date)}</b></p>
        </div>
        <button className="btn" onClick={() => setSheet('info')}>수정</button>
      </div>
      {last ? (
        <p className="summary">
          {formatClock(stops[0].arrive)}에 만나 {formatClock(last.leave)}쯤 끝나요.
          {stops.some((s) => s.estimated) && ` 정하지 않은 이동 시간은 ${DEFAULT_TRAVEL}분으로 어림했어요.`}
        </p>
      ) : (
        <p className="empty">{plan.start}에 만나요. 첫 장소를 담으면 도착 시간을 계산해 드려요.</p>
      )}
      <ol className="line">
        {stops.map((s, i) => (
          <Fragment key={s.id}>
            {i > 0 && (
              <li className="leg">
                <label>
                  <span className="sr">{stops[i - 1].name}에서 {s.name}까지 이동 시간</span>
                  <select
                    className={s.estimated ? 'unset' : undefined}
                    value={s.travel ?? ''}
                    onChange={(e) =>
                      run(store.patchStops(plan.id, { [s.id]: { travel: e.target.value === '' ? null : Number(e.target.value) } }))
                    }
                  >
                    <option value="">이동 시간 정하기</option>
                    {withValue(TRAVELS, s.travel ?? 0).map((m) => <option key={m} value={m}>이동 {formatDuration(m)}</option>)}
                  </select>
                </label>
              </li>
            )}
            <li className="stop">
              <time>{formatClock(s.arrive)}</time>
              <div className="stop-body">
                <strong>{s.name}</strong>
                <div className="stop-tools">
                  <label>
                    <span className="sr">{s.name}에 머무는 시간</span>
                    <select value={s.stay} onChange={(e) => run(store.patchStops(plan.id, { [s.id]: { stay: Number(e.target.value) } }))}>
                      {withValue(STAYS, s.stay).map((m) => <option key={m} value={m}>{formatDuration(m)} 머물기</option>)}
                    </select>
                  </label>
                  <span className="buttons">
                    <a className="icon-btn" href={mapUrl(area(s.placeId) ?? s)} target="_blank" rel="noreferrer" aria-label={`${s.name} 지도에서 보기`}><Icon name="pin" /></a>
                    <button className="icon-btn" disabled={i === 0} aria-label={`${s.name} 앞으로 옮기기`} onClick={() => run(store.patchStops(plan.id, moveStop(plan, s.id, -1)))}><Icon name="up" /></button>
                    <button className="icon-btn" disabled={i === stops.length - 1} aria-label={`${s.name} 뒤로 옮기기`} onClick={() => run(store.patchStops(plan.id, moveStop(plan, s.id, 1)))}><Icon name="down" /></button>
                    <button className="icon-btn" aria-label={`${s.name} 코스에서 빼기`} onClick={() => run(store.patchStops(plan.id, removeStop(plan, s.id)))}><Icon name="close" /></button>
                  </span>
                </div>
              </div>
            </li>
          </Fragment>
        ))}
        <li className="stop add">
          <button className="btn" onClick={() => setSheet('add')}><Icon name="plus" />{stops.length ? '다음 장소 담기' : '첫 장소 담기'}</button>
        </li>
      </ol>
      {sheet === 'add' && <AddStop plan={plan} data={data} me={store.me.id} onAdd={add} onClose={() => setSheet(null)} />}
      {sheet === 'info' && (
        <PlanSheet
          plan={plan}
          onClose={() => setSheet(null)}
          onSave={(p) => {
            run(store.updatePlan(plan.id, p))
            setSheet(null)
          }}
          onDelete={() => {
            location.hash = '#courses'
            run(store.deletePlan(plan.id))
          }}
        />
      )}
    </section>
  )
}

function AddStop({ plan, data, me, onAdd, onClose }: {
  plan: Plan
  data: Data
  me: string
  onAdd: (name: string, placeId: string | null) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const used = new Set(Object.values(plan.stops).map((s) => s.placeId))
  const places = rankPlaces(data.places, visitedDates(data.plans)).filter((p) => !used.has(p.id))
  return (
    <Sheet title="장소 담기" onClose={onClose}>
      <form
        className="quick"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) onAdd(name.trim(), null)
        }}
      >
        <Field label="직접 적기">
          <input value={name} maxLength={60} placeholder="예: 저녁 먹기" onChange={(e) => setName(e.target.value)} />
        </Field>
        <button className="btn primary" disabled={!name.trim()}>담기</button>
      </form>
      <h3>모아 둔 곳에서 고르기</h3>
      {places.length === 0 && <p className="sub">더 담을 곳이 없어요. 장소 탭에서 가고 싶은 곳을 추가해 보세요.</p>}
      <ul className="pick">
        {places.map((p) => (
          <li key={p.id}>
            <button onClick={() => onAdd(p.name, p.id)}>
              <strong>{p.name}</strong>
              <span className="sub">{[p.category, p.area, wantLabel(p, data, me)].filter(Boolean).join(', ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
