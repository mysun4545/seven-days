// Apps Script 서버와 통신하는 곳
const URL = (import.meta.env.VITE_API_URL || '').trim()
export const hasServer = URL !== ''

const KEY = 'seven-days-token'
let token = null
try { token = localStorage.getItem(KEY) } catch { /* 저장소를 못 쓰면 이번 접속 동안만 유지 */ }

export const hasToken = () => !!token
export function setToken(value) {
  token = value
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch { /* 무시 */ }
}

export async function call(action, params = {}) {
  let body
  try {
    // 헤더를 따로 넣지 않는 것이 중요! Content-Type을 json으로 바꾸면 Apps Script에서 CORS 오류가 난다
    const res = await fetch(URL, {
      method: 'POST',
      body: JSON.stringify({ ...params, action, token }),
      signal: AbortSignal.timeout(60000),
    })
    body = await res.json()
  } catch {
    throw Object.assign(new Error('서버에 연결하지 못했어요. 인터넷과 서버 주소를 확인해주세요.'), { code: 'NETWORK' })
  }
  if (!body.ok) throw Object.assign(new Error(body.message), { code: body.code })
  return body.data
}

// 서버가 켜져 있는지 확인 (로그인 필요 없음)
export async function ping() {
  try { return (await (await fetch(`${URL}?ping=1`, { signal: AbortSignal.timeout(30000) })).json()).data } catch {
    throw Object.assign(new Error('서버에 연결하지 못했어요. 인터넷과 서버 주소를 확인해주세요.'), { code: 'NETWORK' })
  }
}
