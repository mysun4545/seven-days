import { useEffect, useRef, useState } from 'react'
import { call, hasServer, hasToken, setToken } from './api.js'
import Login from './Login.jsx'
import Select from './Select.jsx'
import Play from './Play.jsx'
import Ending from './Ending.jsx'
import Dex from './Dex.jsx'
import Ranking from './Ranking.jsx'
import Modal from './Modal.jsx'
import { ITEM_ICON, josa, STATS, TYPE_NAME } from './gameText.js'

export default function App() {
  const [state, setState] = useState(null)
  const [loading, setLoading] = useState(hasServer && hasToken())
  const [tab, setTab] = useState('play')
  const [busy, setBusy] = useState(false)
  const [line, setLine] = useState('')
  const [card, setCard] = useState(null) // 일기, 추억 창
  const [ending, setEnding] = useState(null)
  const [toast, setToast] = useState('')
  const working = useRef(false)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const onError = (e) => {
    if (e.code === 'AUTH') { setToken(null); setState(null); setEnding(null); setCard(null) }
    setToast(e.message)
  }

  // 모든 요청은 여기를 거친다: 두 번 눌러도 한 번만 보내고, 어긋나면 서버 상태로 다시 맞춘다
  const request = async (action, params, done) => {
    if (working.current) return false
    working.current = true
    setBusy(true)
    try {
      await done(await call(action, params))
      return true
    } catch (e) {
      onError(e)
      if (['NETWORK', 'WRONG_PHASE', 'CONFLICT', 'NO_RUN', 'ALREADY_PLAYING'].includes(e.code) && hasToken()) {
        try { setState(await call('state')) } catch { /* 다음 요청 때 다시 시도 */ }
      }
      return false
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  useEffect(() => {
    if (loading) request('state', {}, setState).finally(() => setLoading(false))
  }, [])

  const setRun = (run) => setState((s) => ({ ...s, run }))
  const showRewards = (rewards) => {
    if (rewards?.length) setToast(rewards.map((r) => `${TYPE_NAME[r.type]} 획득: ${r.name}`).join('\n'))
  }

  const login = (action, params) => request(action, params, (d) => {
    setToken(d.token); setState(d); setTab('play'); showRewards(d.rewards)
  })
  const start = (charId) => request('start', { charId }, (d) => { setRun(d.run); setLine(d.line) })
  const act = (type, message) => request('act', { type, message }, (d) => {
    setRun(d.run); setLine(d.line)
    if (d.item) setToast(`${ITEM_ICON[d.item.key]} ${d.item.isNew ? `${josa(d.item.name, '을', '를')} 처음 발견했어요!` : `${d.item.name} (이미 가진 아이템)`}`)
  })
  const endDay = () => request('endDay', {}, async (d) => {
    if (d.ending) {
      setEnding({ ...d, character: state.characters.find((c) => c.charId === d.run.charId) })
      setLine('')
      setState(await call('state'))
    } else {
      setCard({ title: `${d.run.day - 1}일째 일기`, text: d.diary })
      setRun(d.run)
      setLine(d.run.phase === 'event' ? '어? 저기 무슨 일이지?' : '좋은 아침! 오늘은 뭘 할까?')
    }
  })
  const choose = (choice) => request('choose', { choice }, (d) => {
    setRun(d.run); setLine('오래 기억에 남을 것 같아.')
    setCard({ title: d.memory.title, text: d.memory.text, note: `${STATS[d.gained.stat]} +${d.gained.amount} · 추억 도감에 담았어요` })
  })
  const abandon = () => request('abandon', {}, (d) => { setState(d); setLine('') })

  const logout = () => { setToken(null); setState(null); setLine(''); setToast('') }

  const current = state?.run && state.characters.find((c) => c.charId === state.run.charId)
  let screen
  if (loading) screen = <main className="page center"><p>모험 일지를 펼치는 중...</p></main>
  else if (!state) screen = <Login busy={busy} onLogin={login} />
  else if (ending) screen = <Ending result={ending} character={ending.character} onDone={() => setEnding(null)} />
  else if (tab === 'dex') screen = <Dex onError={onError} />
  else if (tab === 'ranking') screen = <Ranking onError={onError} />
  else if (current) screen = <Play run={state.run} character={current} line={line || '왔구나! 이어서 해볼까?'} busy={busy} onAct={act} onEndDay={endDay} onChoose={choose} onAbandon={abandon} />
  else screen = <Select state={state} busy={busy} onStart={start} onNickname={(nickname) => request('nickname', { nickname }, setState)} onLogout={logout} />

  return (
    <div className="app">
      {screen}
      {state && !ending && !loading && (
        <nav>
          {[['play', '육성'], ['dex', '도감'], ['ranking', '랭킹']].map(([key, name]) => (
            <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>{name}</button>
          ))}
        </nav>
      )}
      {card && (
        <Modal title={card.title} onClose={() => setCard(null)}>
          <p className="story">{card.text}</p>
          {card.note && <p className="sub">{card.note}</p>}
          <button className="primary" onClick={() => setCard(null)}>계속하기</button>
        </Modal>
      )}
      <div className="toast" role="status">{toast && <p>{toast}</p>}</div>
    </div>
  )
}
