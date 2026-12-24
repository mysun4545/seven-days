import { useState } from 'react'
import Avatar from './Avatar.jsx'
import Modal from './Modal.jsx'
import { ACTIONS, josa, STATS, TIMES, TIME_NAME } from './gameText.js'

export default function Play({ run, character, line, busy, onAct, onEndDay, onChoose, onAbandon }) {
  const [chatting, setChatting] = useState(false)
  const [text, setText] = useState('')
  const [leaving, setLeaving] = useState(false)
  const time = TIMES[Math.min(3, run.actionsLeft)]
  const canAct = run.phase === 'action'

  const send = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    if (await onAct('chat', text)) { setText(''); setChatting(false) }
  }

  return (
    <main className="play">
      <section className={`stage sky ${time}`}>
        <div className="orb" /><div className="hills" />
        <header>
          <ol className="days" aria-label={`${run.totalDays}일 중 ${run.day}일째`}>
            {Array.from({ length: run.totalDays }, (_, i) => (
              <li key={i} className={i + 1 < run.day ? 'past' : i + 1 === run.day ? 'today' : ''}>{i + 1}</li>
            ))}
          </ol>
          <button className="leave" onClick={() => setLeaving(true)}>그만두기</button>
        </header>
        <p className="time">{run.day}일째 {TIME_NAME[time]}</p>
        <p className="bubble" aria-live="polite">{busy ? '...' : line}</p>
        <div className={`actor ${busy ? 'thinking' : ''}`} key={busy ? 'busy' : line}><Avatar character={character} face={run.face} /></div>
        <p className="nameplate">{character.name}</p>
      </section>

      <section className="panel">
        <dl className="stats">
          {Object.entries(STATS).map(([key, label]) => (
            <div key={key} className={key}>
              <dt>{label}</dt>
              <dd><i style={{ width: `${Math.min(100, key === 'mood' ? run.stats.mood : run.stats[key] / 0.8)}%` }} /></dd>
              <b>{run.stats[key]}</b>
            </div>
          ))}
        </dl>

        {canAct && !chatting && (
          <>
            <p className="sub">오늘 할 수 있는 일 <b>{run.actionsLeft}번</b> 남음</p>
            <div className="actions">
              {ACTIONS.map((a) => (
                <button key={a.type} disabled={busy} onClick={() => (a.type === 'chat' ? setChatting(true) : onAct(a.type))}>
                  <span aria-hidden="true">{a.icon}</span><b>{a.name}</b><small>{a.effect}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {canAct && chatting && (
          <form className="chat" onSubmit={send}>
            <label htmlFor="say">{character.name}에게 할 말</label>
            <textarea id="say" rows="3" maxLength={200} autoFocus value={text} placeholder="오늘 기분은 어때?" onChange={(e) => setText(e.target.value)} />
            <div className="row">
              <button type="button" className="ghost" disabled={busy} onClick={() => setChatting(false)}>돌아가기</button>
              <button className="primary" disabled={busy || !text.trim()}>{busy ? '듣는 중...' : '말하기'}</button>
            </div>
          </form>
        )}
        {run.phase === 'dayEnd' && (
          <div className="night-box">
            <p>{run.day === run.totalDays ? '마지막 밤이 찾아왔어요.' : '하루가 저물었어요.'}</p>
            <button className="primary" disabled={busy} onClick={onEndDay}>
              {busy ? (run.day === run.totalDays ? '이야기를 엮는 중...' : '일기를 쓰는 중...') : run.day === run.totalDays ? '여정의 끝을 보기' : '잠자리에 들기'}
            </button>
          </div>
        )}
        {run.phase === 'event' && run.event && (
          <div className="event">
            <h2>{run.event.title}</h2>
            <p>{run.event.situation}</p>
            {run.event.choices.map((c, i) => (
              <button key={i} disabled={busy} onClick={() => onChoose(i)}><small>{['체력', '지능', '감성'][i]}</small>{c}</button>
            ))}
          </div>
        )}
      </section>

      {leaving && (
        <Modal title="여정을 그만둘까요?" onClose={() => setLeaving(false)}>
          <p>{josa(character.name, '과', '와')} 보낸 {run.day}일은 되돌릴 수 없어요. 모은 도감은 그대로 남아요.</p>
          <div className="row">
            <button className="ghost" onClick={() => setLeaving(false)}>계속하기</button>
            <button className="danger" disabled={busy} onClick={onAbandon}>그만두기</button>
          </div>
        </Modal>
      )}
    </main>
  )
}
