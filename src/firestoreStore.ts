import {
  collection, deleteDoc, deleteField, doc, onSnapshot, setDoc, updateDoc,
  type Firestore,
} from 'firebase/firestore'
import type { Data, Member, Store } from './types'

export function createFirestoreStore(db: Firestore, me: Member): Store {
  const places = collection(db, 'places')
  const plans = collection(db, 'plans')
  const members = collection(db, 'members')

  return {
    me,
    shared: true,
    subscribe(onData, onError) {
      const got: Partial<Data> = {}
      const listen = (key: keyof Data, ref: typeof places) =>
        onSnapshot(
          ref,
          (snap) => {
            got[key] = snap.docs.map((d) => ({ ...d.data(), id: d.id })) as never
            if (got.places && got.plans && got.members) onData({ ...(got as Data) })
          },
          onError,
        )
      const stops = [listen('places', places), listen('plans', plans), listen('members', members)]
      // 이름은 상대 화면에 '누가 가고 싶어 하는지' 보여 줄 때만 쓴다.
      setDoc(doc(members, me.id), { name: me.name }).catch(onError)
      return () => stops.forEach((s) => s())
    },
    addPlace: (p) => setDoc(doc(places), { ...p, wants: { [me.id]: true }, createdAt: Date.now() }),
    updatePlace: (id, p) => updateDoc(doc(places, id), { ...p }),
    deletePlace: (id) => deleteDoc(doc(places, id)),
    setWant: (id, want) => updateDoc(doc(places, id), { [`wants.${me.id}`]: want }),
    addPlan(p) {
      const ref = doc(plans)
      return { id: ref.id, done: setDoc(ref, { ...p, stops: {}, createdAt: Date.now() }) }
    },
    updatePlan: (id, p) => updateDoc(doc(plans, id), { ...p }),
    deletePlan: (id) => deleteDoc(doc(plans, id)),
    patchStops(planId, patch) {
      const fields: Record<string, unknown> = {}
      for (const [sid, s] of Object.entries(patch)) {
        if (s === null) fields[`stops.${sid}`] = deleteField()
        else for (const [k, v] of Object.entries(s)) fields[`stops.${sid}.${k}`] = v
      }
      return Object.keys(fields).length ? updateDoc(doc(plans, planId), fields) : Promise.resolve()
    },
  }
}
