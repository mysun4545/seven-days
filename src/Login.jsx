import { useEffect, useRef } from 'react'
import Avatar from './Avatar.jsx'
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
      <div className="hills" />
      <h1>일곱밤</h1>
      <p className="subtitle">일곱 날의 모험가</p>
      <p>7일 동안 곁에서 돌봐주세요.<br />어떤 모험가가 될지는 당신에게 달렸어요.</p>
      <div className="login-hero"><Avatar character={{ charId: 'luna', name: '모험가' }} face="happy" /></div>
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
