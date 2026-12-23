import { describe, expect, it } from 'vitest'
import * as L from '../src/logic'
import type { Plan, StopPatch } from '../src/types'

const stop = (name: string, order: number, stay = 60, travel: number | null = 10) => ({ name, placeId: name, stay, travel, order })
const plan = (over: Partial<Plan> = {}): Plan => ({
  id: 'p', title: '', date: '2026-12-26', start: '13:00', createdAt: 0,
  stops: { a: stop('A', 0, 60, null), b: stop('B', 1), c: stop('C', 2, 30, null) }, ...over,
})
const apply = (p: Plan, patch: StopPatch): Plan => {
  const stops = { ...p.stops }
  for (const [id, s] of Object.entries(patch)) s === null ? delete stops[id] : (stops[id] = { ...stops[id], ...s })
  return { ...p, stops }
}
const names = (p: Plan) => L.sortedStops(p).map((s) => s.name).join('')

describe('코스 시간 계산', () => {
  it('이동과 체류 시간을 더하고 미정인 이동은 어림한다', () => {
    const t = L.timeline(plan())
    expect(t.map((s) => L.formatClock(s.arrive))).toEqual(['13:00', '14:10', '15:30'])
    expect(t.map((s) => s.estimated)).toEqual([false, false, true])
  })
  it('자정을 넘기면 다음 날로 적는다', () => {
    expect(L.formatClock(1440 + 30)).toBe('다음 날 00:30')
  })
  it('일부 필드만 남은 장소는 건너뛴다', () => {
    const p = plan()
    p.stops.x = { stay: 30 } as never
    expect(names(p)).toBe('ABC')
  })
})

describe('순서 바꾸기', () => {
  it('바뀐 구간의 이동 시간을 비운다', () => {
    const p = apply(plan(), L.moveStop(plan(), 'a', 1))
    expect(names(p)).toBe('BAC')
    expect(L.sortedStops(p).every((s) => s.travel === null)).toBe(true)
  })
  it('끝에서는 움직이지 않는다', () => expect(L.moveStop(plan(), 'c', 1)).toEqual({}))
  it('빼면 다음 구간의 이동 시간을 비운다', () => {
    const p = apply(plan(), L.removeStop(plan(), 'a'))
    expect(names(p)).toBe('BC')
    expect(p.stops.b.travel).toBeNull()
  })
})

describe('날짜와 장소', () => {
  it('오늘 코스는 다가오는 쪽에 둔다', () => {
    const r = L.splitPlans([plan({ date: '2026-12-22' }), plan({ date: '2026-12-23' })], '2026-12-23')
    expect([r.upcoming.length, r.past.length]).toEqual([1, 1])
    expect(L.dDay('2027-01-01', '2026-12-30')).toBe('2일 뒤')
  })
  it('지난 코스의 장소만 다녀온 곳이다', () => {
    expect(L.visitedDates([plan()], '2026-12-26').size).toBe(0)
    expect(L.visitedDates([plan()], '2026-12-27').get('A')).toBe('2026-12-26')
  })
  it('http가 아닌 링크는 쓰지 않는다', () => {
    expect(L.safeUrl('javascript:alert(1)')).toBeNull()
    expect(L.mapUrl({ name: '서울숲', url: 'javascript:alert(1)' })).toContain('map.naver.com')
  })
  it('지도 앱 공유 문구를 읽는다', () => {
    expect(L.parseShare('[네이버 지도]\n서울숲\n서울 성동구 뚝섬로 273\nhttps://naver.me/abc')).toEqual({
      url: 'https://naver.me/abc', name: '서울숲', area: '서울 성동구',
    })
    expect(L.parseShare('[카카오맵] 서울숲\n서울 성동구 뚝섬로 273\nhttps://kko.to/abc')?.name).toBe('서울숲')
    // PC 네이버 지도에서 복사하면 링크만 온다.
    expect(L.parseShare('https://naver.me/5AbCdEfG')).toEqual({ url: 'https://naver.me/5AbCdEfG' })
    expect(L.parseShare('서울숲')).toBeNull()
  })
})
