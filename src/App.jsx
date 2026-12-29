import { useEffect, useRef, useState } from 'react'
import { call, hasServer, hasToken, setToken } from './api.js'
import Login from './Login.jsx'
import Home from './Home.jsx'
import Forest from './Forest.jsx'
import Workshop from './Workshop.jsx'
import Neighbors from './Neighbors.jsx'
import Dex from './Dex.jsx'
import Talk from './Talk.jsx'
import Modal from './Modal.jsx'
import Avatar from './Avatar.jsx'
import { Thumb } from './Furniture.jsx'
import MatIcon from './MatIcon.jsx'

const TABS = [
  ['home', '마을', <path d="M4 12L12 4l8 8v8H4Z M10 20v-5h4v5" />],
  ['forest', '채집', <path d="M12 3c5 0 7 4 6 7 2 4-2 7-6 6-4 1-8-2-6-6-1-3 1-7 6-7Z M12 11v10" />],
  ['workshop', '공방', <path d="M5 7l5-4 7 3-3 4-3-1-7 11-3-2 7-10Z" />],
  ['neighbors', '이웃', <path d="M8 11a3 3 0 1 1 .1 0ZM16 11a3 3 0 1 1 .1 0ZM3 20c0-5 10-5 10 0ZM14 20c0-2-1-3-1-3 2-3 8-2 8 3Z" />],
]

export default function App() {
  const [state, setState] = useState(null)
  const [loading, setLoading] = useState(hasServer && hasToken())
  const [tab, setTab] = useState('home')
  const [busy, setBusy] = useState(false)
  const [bubble, setBubble] = useState(null)
  const [talking, setTalking] = useState(null)
  const [news, setNews] = useState([]) // 차례로 보여줄 소식: 추억, 업적, 새 주민
  const [toast, setToast] = useState('')
  const working = useRef(false)

  const collectNews = (d) => {
    const list = []
    if (d.memory) list.push({ kind: 'story', ...d.memory, reward: d.reward })
    if (d.secret) list.push({ kind: 'story', ...d.secret })
    d.events?.badges.forEach((b) => list.push({ kind: 'badge', ...b }))
    d.events?.arrived.forEach((charId) => list.push({ kind: 'guest', charId }))
    if (list.length) setNews((old) => [...old, ...list])
  }

  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t) } }, [toast])
  useEffect(() => { if (bubble) { const t = setTimeout(() => setBubble(null), 9000); return () => clearTimeout(t) } }, [bubble])

  const logout = () => { setToken(null); setState(null); setTalking(null); setNews([]); setBubble(null); setTab('home') }

  // 모든 요청은 여기를 거친다: 두 번 눌러도 한 번만 보내고, 연결이 끊겼으면 서버 상태로 다시 맞춘다
  const request = async (action, params, done, message) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      const d = await call(action, params)
      if (d.events) setState(d.state)
      collectNews(d)
      done(d)
      if (message) setToast(message)
      return true
    } catch (e) {
      if (e.code === 'AUTH') logout()
      setToast(e.message)
      if (['NETWORK', 'NO_ENERGY', 'NOT_ENOUGH'].includes(e.code) && hasToken()) {
        try { setState(await call('state')) } catch { /* 다음 요청 때 다시 시도 */ }
      }
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  useEffect(() => { if (loading) request('state', {}, setState).finally(() => setLoading(false)) }, [])

  // 기운이 차는 시간마다 화면도 새로 맞춘다
  const minutes = state?.energy.minutes
  useEffect(() => {
    if (!minutes) return
    const t = setInterval(() => {
      if (!working.current) setState((s) => s && ({ ...s, energy: { ...s.energy, now: Math.min(s.energy.max, s.energy.now + 1) } }))
    }, minutes * 60000)
    return () => clearInterval(t)
  }, [minutes])

  const login = (action, params) => request(action, params, (d) => { setToken(d.token); setState(d) })
  const save = (layout) => request('saveLayout', { layout }, (d) => {
    setBubble(d.comment)
  })
  const gather = async (quality, node) => {
    let found = null
    await request('gather', { quality, node }, (d) => { found = d.found })
    return found
  }
  const craft = (key) => request('craft', { key }, (d) => { setToast(`${d.state.catalog.furniture[key].name} 완성! 마을에서 놓아보세요.`) })
  const talk = async (charId, message) => {
    let line = ''
    await request('talk', { charId, message }, (d) => { line = d.line })
    return line
  }

  const quest = async (action, charId) => {
    let result = null
    await request(action, { charId }, (d) => { result = d })
    return result
  }

  let screen
  if (loading) screen = <main className="page center"><p>마을에 불을 켜는 중...</p></main>
  else if (!state) screen = <Login busy={busy} onLogin={login} />
  else if (tab === 'forest') screen = <Forest state={state} busy={busy} onGather={gather} />
  else if (tab === 'workshop') screen = <Workshop state={state} busy={busy} onCraft={craft} />
  else if (tab === 'neighbors') screen = <Neighbors state={state} busy={busy} request={request} onRead={() => setState((s) => ({ ...s, user: { ...s.user, unread: 0 } }))} />
  else if (tab === 'dex') screen = <Dex catalog={state.catalog} onBack={() => setTab('home')} onError={(e) => { if (e.code === 'AUTH') logout(); setToast(e.message) }} />
  else screen = <Home state={state} bubble={bubble} busy={busy} onSave={save} onDex={() => setTab('dex')} onPlace={setTab} onGather={gather} onResident={(r) => setTalking(r.charId)} onLogout={logout}
    onExpand={() => request('expand', {}, () => { setToast('마을이 넓어졌어요!') })} onNickname={(nickname) => request('nickname', { nickname }, setState)} />

  const now = news[0]
  const who = (id) => state?.residents.find((r) => r.charId === id)
  const friend = talking && who(talking)
  const next = () => setNews((list) => list.slice(1))
  return (
    <div className="app">
      {screen}
      {state && !loading && (
        <nav>{TABS.map(([key, name, icon]) => <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}><svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>{name}{key === 'neighbors' && state.user.unread > 0 && <em className="count" aria-label={`새 소식 ${state.user.unread}개`}>{state.user.unread}</em>}</button>)}</nav>
      )}
      {friend?.here && <Talk key={talking} resident={friend} catalog={state.catalog} busy={busy} onTalk={talk} onQuest={quest} onClose={() => setTalking(null)} />}
      {now && state && (
        <Modal key={`${now.kind}${now.key || now.title || now.charId}`} title={now.kind === 'badge' ? '업적 달성!' : now.kind === 'guest' ? '새 주민이 이사 왔어요!' : now.title} onClose={next}>
          {now.kind === 'badge' ? (
            <div className="news"><p className="medal" aria-hidden="true">🏅</p><h3>{now.name}</h3>
              {now.gift && <><Thumb id={now.gift} w={1} /><p>특별 가구 <b>{state.catalog.furniture[now.gift].name}</b> 획득! 꾸미기에서 놓아보세요.</p></>}</div>
          ) : (
            <>
              <div className="pair"><div className="portrait"><Avatar character={who(now.charId)} face="happy" /></div>{now.friend && <div className="portrait"><Avatar character={now.friend} face="happy" /></div>}</div>
              {now.kind === 'guest' ? <p className="speech"><b>{who(now.charId).name}</b><br />{who(now.charId).greeting}</p> : <p className="speech story">{now.text}</p>}
              {now.reward && <p className="reward">선물 {Object.entries(now.reward).map(([key, n]) => <span key={key}><MatIcon id={key} /> +{n}</span>)}</p>}
            </>
          )}
          <button className="primary" onClick={next}>{now.kind === 'guest' ? '반가워!' : now.kind === 'badge' ? '좋아!' : '도감에 담기'}</button>
        </Modal>
      )}
      <div className="toast" role="status">{toast && <p>{toast}</p>}</div>
    </div>
  )
}
