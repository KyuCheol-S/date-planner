import { kakaoKey } from './kakaoConfig'

export interface Found {
  id: string
  name: string
  address: string
  kind: string
}

interface RawPlace {
  id: string
  place_name: string
  road_address_name: string
  address_name: string
  category_name: string
}
interface KakaoMaps {
  load(cb: () => void): void
  services: {
    Status: { OK: string; ZERO_RESULT: string }
    Places: new () => {
      keywordSearch(q: string, cb: (data: RawPlace[], status: string) => void, opts: { size: number }): void
    }
  }
}
declare global {
  interface Window {
    kakao?: { maps: KakaoMaps }
  }
}

export const canSearch = Boolean(kakaoKey)

let loading: Promise<KakaoMaps> | null = null
function loadMaps() {
  loading ??= new Promise<KakaoMaps>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoKey}&libraries=services&autoload=false`
    s.onload = () => {
      const maps = window.kakao?.maps
      if (maps) maps.load(() => resolve(maps))
      else reject(new Error('kakao sdk'))
    }
    s.onerror = () => reject(new Error('kakao sdk'))
    document.head.append(s)
  }).catch((e) => {
    loading = null
    throw e
  })
  return loading
}

/**
 * 카카오 정책상 검색 결과(이름, 주소, 좌표)는 화면에 보여 주기만 하고 저장하지 않는다.
 * 저장해도 되는 것은 장소 ID와 URL이다. https://devtalk.kakao.com/t/api-id/152228
 */
export async function searchPlaces(query: string): Promise<Found[]> {
  const maps = await loadMaps()
  return new Promise((resolve, reject) => {
    new maps.services.Places().keywordSearch(
      query,
      (data, status) => {
        if (status === maps.services.Status.ZERO_RESULT) return resolve([])
        if (status !== maps.services.Status.OK) return reject(new Error(status))
        resolve(
          data.map((p) => ({
            id: p.id,
            name: p.place_name,
            address: p.road_address_name || p.address_name,
            kind: p.category_name.split(' > ').at(-1) ?? '',
          })),
        )
      },
      { size: 8 },
    )
  })
}

export const kakaoPlaceUrl = (id: string) => `https://place.map.kakao.com/${encodeURIComponent(id)}`
