// Firestore 에뮬레이터에서 실행한다: npm run test:rules
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createFirestoreStore } from '../src/firestoreStore'
import type { Data, PlaceInput } from '../src/types'

let env: RulesTestEnvironment
const as = (uid: string, email: string, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore() as unknown as Firestore
const a = () => as('a', 'a@example.com')
const b = () => as('b', 'b@example.com')
const input: PlaceInput = { name: '서울숲', area: '서울 성동구', category: '산책', url: '', memo: '' }

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-date', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled((c) =>
    setDoc(doc(c.firestore() as unknown as Firestore, 'private/access'), { emails: ['a@example.com', 'b@example.com'] }),
  )
})
afterAll(() => env.cleanup())

it('허용된 두 사람만 읽고 쓴다', async () => {
  const outsiders = [
    env.unauthenticatedContext().firestore() as unknown as Firestore,
    as('x', 'x@example.com'),
    as('y', 'a@example.com', false),
  ]
  for (const db of outsiders) {
    for (const c of ['places', 'plans', 'members']) await assertFails(getDocs(collection(db, c)))
    await assertFails(setDoc(doc(db, 'places/1'), { ...input, wants: {}, createdAt: 1 }))
    await assertFails(setDoc(doc(db, 'members/x'), { name: 'x' }))
  }
  await assertSucceeds(getDocs(collection(a(), 'plans')))
})

it('허용 목록은 앱에서 읽거나 바꿀 수 없다', async () => {
  await assertFails(getDoc(doc(a(), 'private/access')))
  await assertFails(updateDoc(doc(a(), 'private/access'), { emails: ['x@example.com'] }))
})

it('허용 목록이 없으면 모두 막는다', async () => {
  await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore() as unknown as Firestore, 'private/access')))
  await assertFails(getDocs(collection(a(), 'places')))
})

it('형식이 다른 문서와 남의 이름은 막는다', async () => {
  await assertFails(setDoc(doc(a(), 'places/1'), { ...input, name: '', wants: {}, createdAt: 1 }))
  await assertFails(setDoc(doc(a(), 'places/1'), { ...input, wants: {}, createdAt: 1, extra: 1 }))
  await assertFails(setDoc(doc(a(), 'plans/1'), { title: '', date: '내일', start: '13:00', stops: {}, createdAt: 1 }))
  await assertFails(setDoc(doc(a(), 'members/b'), { name: 'a' }))
})

it('둘이 같은 코스를 실시간으로 함께 고친다', async () => {
  const sa = createFirestoreStore(a(), { id: 'a', name: '가' })
  const sb = createFirestoreStore(b(), { id: 'b', name: '나' })
  let seen: Data | undefined
  const errors: Error[] = []
  const off = sb.subscribe((d) => (seen = d), (e) => errors.push(e))
  const offA = sa.subscribe(() => {}, (e) => errors.push(e))

  await sa.addPlace(input)
  await expect.poll(() => seen?.places.length).toBe(1)
  await sb.setWant(seen!.places[0].id, true)
  await expect.poll(() => seen?.places[0].wants).toEqual({ a: true, b: true })

  const { id, done } = sa.addPlan({ title: '하루', date: '2026-12-26', start: '13:00' })
  await done
  const stop = { name: 'x', placeId: null, stay: 60, travel: null, order: 0 }
  await sa.patchStops(id, { s1: stop, s2: { ...stop, order: 1 } })
  await Promise.all([sa.patchStops(id, { s1: { stay: 90 } }), sb.patchStops(id, { s2: { travel: 15 } })])
  await expect.poll(() => [seen?.plans[0].stops.s1.stay, seen?.plans[0].stops.s2.travel]).toEqual([90, 15])
  await sb.patchStops(id, { s1: null })
  await expect.poll(() => Object.keys(seen!.plans[0].stops)).toEqual(['s2'])
  await sa.deletePlan(id)
  await expect.poll(() => seen?.plans.length).toBe(0)
  await expect.poll(() => seen?.members.length).toBe(2)
  expect(errors).toEqual([])
  off()
  offA()
})
