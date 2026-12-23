import { localDate, newId } from './logic'
import type { Data, Place, Plan, Store } from './types'

const KEY = 'date-planner-demo'
const ME = 'me'
const PARTNER = 'partner'

function sample(): Data {
  const soon = new Date()
  soon.setDate(soon.getDate() + ((6 - soon.getDay() + 7) % 7 || 7))
  const place = (id: string, name: string, area: string, category: Place['category'], who: string[], memo = '', n = 0): Place => ({
    id, name, area, category, memo, url: '', wants: Object.fromEntries(who.map((w) => [w, true])), createdAt: n,
  })
  return {
    members: [{ id: ME, name: '나' }, { id: PARTNER, name: '짝꿍' }],
    places: [
      place('a', '국립중앙박물관', '서울 용산구', '전시·공연', [ME, PARTNER], '사유의 방 먼저 보기', 6),
      place('b', '서울숲', '서울 성동구', '산책', [ME, PARTNER], '', 5),
      place('c', '망원시장', '서울 마포구', '식당', [PARTNER], '배고플 때 가기', 4),
      place('d', '이촌한강공원', '서울 용산구', '산책', [ME], '해 질 무렵', 3),
      place('e', '남산서울타워', '서울 용산구', '놀거리', [PARTNER], '', 2),
    ],
    plans: [
      {
        id: 'p1', title: '박물관 갔다가 한강', date: localDate(soon), start: '13:00', createdAt: 1,
        stops: {
          s1: { name: '국립중앙박물관', placeId: 'a', stay: 120, travel: null, order: 0 },
          s2: { name: '이촌한강공원', placeId: 'd', stay: 60, travel: 25, order: 1 },
          s3: { name: '저녁 먹기', placeId: null, stay: 90, travel: null, order: 2 },
        },
      },
    ],
  }
}

/** Firebase를 연결하기 전 체험용. 이 브라우저에만 저장된다. */
export function createLocalStore(): Store {
  let data: Data
  try {
    data = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? sample()
  } catch {
    data = sample()
  }
  const listeners = new Set<(d: Data) => void>()
  const commit = async (next: Partial<Data>) => {
    data = { ...data, ...next }
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      // 저장이 막힌 환경에서는 새로고침 전까지만 유지된다.
    }
    listeners.forEach((l) => l(data))
  }
  const place = (id: string, f: (p: Place) => Place) =>
    commit({ places: data.places.map((p) => (p.id === id ? f(p) : p)) })
  const plan = (id: string, f: (p: Plan) => Plan) =>
    commit({ plans: data.plans.map((p) => (p.id === id ? f(p) : p)) })

  return {
    me: { id: ME, name: '나' },
    shared: false,
    subscribe(cb) {
      listeners.add(cb)
      cb(data)
      return () => listeners.delete(cb)
    },
    addPlace: (p) =>
      commit({ places: [...data.places, { ...p, id: newId(), wants: { [ME]: true }, createdAt: Date.now() }] }),
    updatePlace: (id, p) => place(id, (o) => ({ ...o, ...p })),
    deletePlace: (id) => commit({ places: data.places.filter((p) => p.id !== id) }),
    setWant: (id, w) => place(id, (o) => ({ ...o, wants: { ...o.wants, [ME]: w } })),
    addPlan(p) {
      const id = newId()
      return { id, done: commit({ plans: [...data.plans, { ...p, id, stops: {}, createdAt: Date.now() }] }) }
    },
    updatePlan: (id, p) => plan(id, (o) => ({ ...o, ...p })),
    deletePlan: (id) => commit({ plans: data.plans.filter((p) => p.id !== id) }),
    patchStops: (id, patch) =>
      plan(id, (o) => {
        const stops = { ...o.stops }
        for (const [sid, s] of Object.entries(patch)) {
          if (s === null) delete stops[sid]
          else stops[sid] = { ...stops[sid], ...s }
        }
        return { ...o, stops }
      }),
  }
}
