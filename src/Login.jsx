import { useEffect, useRef } from 'react'
import { Furniture } from './Furniture.jsx'
import { Prop } from './World.jsx'
import { hasServer } from './api.js'

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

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
    <main className="login sky night">
      <h1>일곱밤</h1>
      <p className="subtitle">별이 뜨는 마을 이야기</p>
      <p>작은 야영지를 가꾸면<br />새 주민이 하나둘 찾아와요.</p>
      <svg className="login-hero" viewBox="-190 -190 380 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        {[[-140, -140, 9], [-88, -168, 7], [-30, -138, 11], [28, -170, 8], [80, -140, 10], [130, -166, 7], [158, -118, 9]].map(([x, y, r], i) => <path key={x} className="twinkle" style={{ animationDelay: `${i * 0.35}s` }} d={`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}Z`} fill="#ffd95e" />)}
        <path d="M-2000 60Q-900 90-190 40-90 6 10 22T190 24Q900 90 2000 50V900H-2000Z" fill="#4d7a45" stroke="#24402c" strokeWidth="4" />
        <Prop kind="pine" x={-150} y={44} size={1.15} /><Prop kind="oak" x={148} y={44} size={1.2} /><Prop kind="pine" x={104} y={30} size={0.9} /><Prop kind="bush" x={-112} y={66} />
        <g transform="translate(-34 8)"><Furniture id="tent" /></g><g transform="translate(66 56)"><Furniture id="campfire" /></g>
      </svg>
      <div className="login-box">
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
