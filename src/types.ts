export const CATEGORIES = ['식당', '카페', '전시·공연', '산책', '놀거리', '기타'] as const
export type Category = (typeof CATEGORIES)[number]

export interface PlaceInput {
  name: string
  area: string
  category: Category
  url: string
  memo: string
}
export interface Place extends PlaceInput {
  id: string
  /** 가고 싶다고 표시한 사람의 uid */
  wants: Record<string, boolean>
  createdAt: number
}

export interface Stop {
  name: string
  placeId: string | null
  /** 머무는 시간(분) */
  stay: number
  /** 앞 장소에서 오는 시간(분). null이면 아직 정하지 않음 */
  travel: number | null
  order: number
}

export interface PlanInput {
  title: string
  /** YYYY-MM-DD */
  date: string
  /** HH:MM */
  start: string
}
export interface Plan extends PlanInput {
  id: string
  /** 둘이 동시에 고쳐도 서로 덮어쓰지 않도록 배열이 아닌 id별 맵으로 둔다 */
  stops: Record<string, Stop>
  createdAt: number
}

export interface Member {
  id: string
  name: string
}

export interface Data {
  places: Place[]
  plans: Plan[]
  members: Member[]
}

export type StopPatch = Record<string, Partial<Stop> | null>

export interface Store {
  me: Member
  /** 두 사람이 함께 보는 저장소인지, 이 기기에만 남는 체험용인지 */
  shared: boolean
  subscribe(onData: (d: Data) => void, onError: (e: Error) => void): () => void
  addPlace(p: PlaceInput): Promise<void>
  updatePlace(id: string, p: PlaceInput): Promise<void>
  deletePlace(id: string): Promise<void>
  setWant(id: string, want: boolean): Promise<void>
  /** id를 바로 돌려주므로 오프라인에서도 새 코스 화면으로 넘어갈 수 있다 */
  addPlan(p: PlanInput): { id: string; done: Promise<void> }
  updatePlan(id: string, p: Partial<PlanInput>): Promise<void>
  deletePlan(id: string): Promise<void>
  patchStops(planId: string, patch: StopPatch): Promise<void>
}
