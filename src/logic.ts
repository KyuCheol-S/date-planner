import type { Place, PlaceInput, Plan, Stop, StopPatch } from './types'

/** 이동 시간을 아직 정하지 않았을 때 계산에 쓰는 어림값(분) */
export const DEFAULT_TRAVEL = 20

export interface TimedStop extends Stop {
  id: string
  /** 코스 시작일 0시부터의 분 */
  arrive: number
  leave: number
  estimated: boolean
}

export const newId = () => 's' + crypto.randomUUID().replaceAll('-', '').slice(0, 12)

export function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function formatClock(min: number) {
  const day = Math.floor(min / 1440)
  const t = min % 1440
  const text = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
  return day > 0 ? `다음 날 ${text}` : text
}

export function formatDuration(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return [h && `${h}시간`, (m || !h) && `${m}분`].filter(Boolean).join(' ')
}

export function sortedStops(plan: Plan) {
  return Object.entries(plan.stops)
    // 한쪽이 지운 장소를 다른 쪽이 동시에 고치면 일부 필드만 남을 수 있어 걸러 낸다.
    .filter(([, s]) => s.name && typeof s.stay === 'number' && typeof s.order === 'number')
    .map(([id, s]) => ({ id, ...s, travel: s.travel ?? null }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function timeline(plan: Plan): TimedStop[] {
  let t = toMinutes(plan.start)
  return sortedStops(plan).map((s, i) => {
    if (i > 0) t += s.travel ?? DEFAULT_TRAVEL
    const arrive = t
    t += s.stay
    return { ...s, arrive, leave: t, estimated: i > 0 && s.travel === null }
  })
}

/** 순서를 바꾸면 앞뒤 구간의 이동 시간은 더 이상 맞지 않으므로 함께 비운다. */
export function moveStop(plan: Plan, id: string, dir: -1 | 1): StopPatch {
  const list = sortedStops(plan)
  const i = list.findIndex((s) => s.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return {}
  ;[list[i], list[j]] = [list[j], list[i]]
  const patch: StopPatch = {}
  list.forEach((s, k) => {
    if (s.order !== k) patch[s.id] = { order: k }
  })
  const first = Math.min(i, j)
  for (const s of list.slice(first, first + 3)) patch[s.id] = { ...patch[s.id], travel: null }
  return patch
}

export function removeStop(plan: Plan, id: string): StopPatch {
  const list = sortedStops(plan)
  const next = list[list.findIndex((s) => s.id === id) + 1]
  return { [id]: null, ...(next && { [next.id]: { travel: null } }) }
}

export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const parseDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(s: string) {
  const d = parseDate(s)
  const year = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}년 `
  return `${year}${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`
}

export function dDay(date: string, today = localDate()) {
  const n = Math.round((parseDate(date).getTime() - parseDate(today).getTime()) / 86400000)
  return n === 0 ? '오늘' : n > 0 ? `${n}일 뒤` : `${-n}일 전`
}

export function splitPlans(plans: Plan[], today = localDate()) {
  const key = (p: Plan) => p.date + p.start
  const sorted = [...plans].sort((a, b) => key(a).localeCompare(key(b)))
  return {
    upcoming: sorted.filter((p) => p.date >= today),
    past: sorted.filter((p) => p.date < today).reverse(),
  }
}

/** 지난 코스에 들어 있던 장소와 마지막으로 간 날짜 */
export function visitedDates(plans: Plan[], today = localDate()) {
  const out = new Map<string, string>()
  for (const p of plans) {
    if (p.date >= today) continue
    for (const s of Object.values(p.stops)) {
      if (s.placeId && (out.get(s.placeId) ?? '') < p.date) out.set(s.placeId, p.date)
    }
  }
  return out
}

export const wantCount = (p: Place) => Object.values(p.wants).filter(Boolean).length

/** 둘 다 원하는 곳을 위로, 이미 다녀온 곳은 아래로 */
export function rankPlaces(places: Place[], visited: Map<string, string>) {
  return [...places].sort(
    (a, b) =>
      Number(visited.has(a.id)) - Number(visited.has(b.id)) ||
      wantCount(b) - wantCount(a) ||
      b.createdAt - a.createdAt,
  )
}

export function safeUrl(raw: string) {
  try {
    const u = new URL(raw.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

export function mapUrl(place: { name: string; area?: string; url?: string }) {
  return (
    safeUrl(place.url ?? '') ??
    `https://map.naver.com/p/search/${encodeURIComponent([place.area, place.name].filter(Boolean).join(' '))}`
  )
}

/** 네이버 지도·카카오맵의 '공유' 텍스트에서 이름, 지역, 링크를 뽑는다. */
export function parseShare(text: string): Partial<PlaceInput> | null {
  const url = text.match(/https?:\/\/\S+/)?.[0]
  if (!url) return null
  const lines = text
    .replace(url, '')
    .replace(/\[\s*(네이버\s*지도|카카오\s*맵)\s*\]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const [name, address] = lines
  return {
    url,
    ...(name && { name: name.slice(0, 60) }),
    ...(address && { area: address.split(/\s+/).slice(0, 2).join(' ').slice(0, 40) }),
  }
}
