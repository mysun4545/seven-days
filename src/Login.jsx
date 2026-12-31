import { useEffect, useRef } from 'react'
import { Furniture } from './Furniture.jsx'
import { seeded } from './World.jsx'
import { hasServer } from './api.js'

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

// 그림이 없으면 자리만 비운다
const hide = (e) => { e.currentTarget.style.visibility = 'hidden' }
const random = seeded(7)
const STARS = Array.from({ length: 70 }, () => [random() * 100, random() * 31, 1.5 + random() * 2.5, -random() * 4])
const FLIES = Array.from({ length: 22 }, () => [random() * 100, 48 + random() * 48, -random() * 8, 5 + random() * 5])

// 로고: 별들이 하나씩 켜지며 둥지로 모여든다
const star = (x, y, r) => `M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3} ${x + r} ${y} ${x + r * 0.3} ${y + r * 0.3} ${x} ${y + r} ${x - r * 0.3} ${y + r * 0.3} ${x - r} ${y} ${x - r * 0.3} ${y - r * 0.3}Z`
const Nest = () => (
  <svg className="nest" viewBox="0 0 360 124" aria-hidden="true">
    {[[36, 66, 10], [86, 36, 12], [274, 36, 12], [324, 66, 10], [154, 72, 15], [206, 72, 15], [180, 46, 25]].map(([x, y, r], i) => <path key={i} className="star" style={{ animationDelay: `${0.25 + i * 0.22}s` }} d={star(x, y, r)} />)}
    <path d="M118 80Q180 104 242 80 240 120 180 121 120 120 118 80Z" fill="#a8703d" stroke="#43291a" strokeWidth="4" strokeLinejoin="round" />
    <path d="M128 92Q180 114 233 91M134 104Q182 118 228 102M140 86L156 114M168 92L186 119M200 93L190 118M224 87L208 114" fill="none" stroke="#dca866" strokeWidth="4" strokeLinecap="round" />
    <path d="M122 84L104 74M239 83L257 72M130 104L114 108M230 104L247 109" fill="none" stroke="#43291a" strokeWidth="4" strokeLinecap="round" />
  </svg>
)

export default function Login({ busy, onLogin }) {
  const button = useRef(null)
  const login = useRef(onLogin)
  login.current = onLogin

  useEffect(() => {
    if (!CLIENT_ID || !hasServer) return
    const draw = () => {
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (res) => login.current('login', { idToken: res.credential }),
      })
      if (button.current) window.google.accounts.id.renderButton(button.current, { size: 'large', shape: 'pill', width: 280 })
    }
    if (window.google?.accounts) return draw()
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = draw
    document.head.append(script)
  }, [])

  return (
    <main className="login">
      <div className="night" aria-hidden="true">
        <i className="moon" />
        {STARS.map(([x, y, r, d], i) => <i key={i} className="dot" style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, animationDelay: `${d}s` }} />)}
        <i className="shoot" /><i className="shoot late" />
        <div className="land"><img src="/images/village_bg_empty.png" alt="" onError={hide} /></div>
        <i className="glow" />
        {FLIES.map(([x, y, d, t], i) => <i key={i} className="fly" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s`, animationDuration: `${t}s` }} />)}
      </div>

      <header>
        <Nest />
        <h1>Starnest</h1>
        <p className="hangul">스타네스트</p>
        <p className="subtitle">별이 내려앉은 우리 마을</p>
      </header>

      <div className="cast" aria-hidden="true">
        {['arcana_default', 'rapi_happy', 'marian_default', 'scarlet_default'].map((name) => <span key={name}><img src={`/images/${name}.png`} alt="" draggable="false" onError={hide} /></span>)}
        <svg className="fire" viewBox="-40 -62 80 78"><Furniture id="campfire" /></svg>
      </div>

      <div className="login-box">
        <p>모닥불 앞에서 모두가 기다리고 있어요</p>
        {!hasServer && <p className="notice"><b>.env</b> 파일의 <b>VITE_API_URL</b>에 Apps Script 주소를 넣고 다시 실행해주세요.</p>}
        {hasServer && CLIENT_ID && <div ref={button} className="google" />}
        {hasServer && !CLIENT_ID && (
          <button className="primary" disabled={busy} onClick={() => onLogin('devLogin')}>
            {busy ? '문을 여는 중...' : '테스트 계정으로 시작'}
          </button>
        )}
      </div>
    </main>
  )
}
