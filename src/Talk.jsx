import { useState } from 'react'
import Avatar from './Avatar.jsx'
import Hearts from './Hearts.jsx'
import Modal from './Modal.jsx'
import MatIcon from './MatIcon.jsx'

export default function Talk({ resident, catalog, busy, onTalk, onQuest, onClose }) {
  const { quest, charId } = resident
  const [text, setText] = useState('')
  const [line, setLine] = useState(quest.active ? quest.text : resident.greeting)
  const [face, setFace] = useState('happy')

  const send = async (e) => {
    e.preventDefault()
    const reply = await onTalk(charId, text)
    if (reply) { setLine(reply); setText(''); setFace('happy') }
  }
  const ask = async () => {
    const d = await onQuest('askQuest', charId)
    if (d) { setLine(d.state.residents.find((r) => r.charId === charId).quest.text); setFace('basic') }
  }
  const done = async () => {
    const d = await onQuest('doneQuest', charId)
    if (d) { setLine('정말 해줬구나! 고마워!'); setFace('surprised') }
  }
  const skip = async () => { if (await onQuest('skipQuest', charId)) { setLine('괜찮아, 다음에 또 부탁할게.'); setFace('tired') } }

  const thing = quest.active && (quest.kind === 'mat' ? catalog.materials : catalog.furniture)[quest.key].name
  return (
    <Modal title={resident.name} onClose={onClose}>
      <Hearts bond={resident.bond} />
      <div className={`portrait ${busy ? 'thinking' : ''}`}><Avatar character={resident} face={busy ? 'focus' : face} /></div>
      <p className="speech" aria-live="polite">{busy ? '...' : line}</p>
      {quest.active ? (
        <section className="quest">
          <p><b>{quest.kind === 'mat' ? <><MatIcon id={quest.key} /> {thing} 가져다주기</> : `마을에 ${thing} 놓기`}</b><em>{Math.min(quest.have, quest.n)}/{quest.n}</em></p>
          <div className="row">
            <button className="ghost" disabled={busy} onClick={skip}>다음에</button>
            <button className="primary" disabled={busy || !quest.ready} onClick={done}>{quest.ready ? '부탁 들어주기' : quest.kind === 'mat' ? '더 모아주세요' : '아직 없어요'}</button>
          </div>
        </section>
      ) : quest.can ? <button className="ask" disabled={busy} onClick={ask}>부탁 들어보기</button>
        : <p className="sub">다음 부탁은 {quest.minutes}분쯤 뒤에 생겨요.</p>}
      <form className="chat" onSubmit={send}>
        <label htmlFor="say">할 말</label>
        <textarea id="say" rows="2" maxLength={200} value={text} placeholder="마을에 새로 놓으면 좋을 게 있을까?" onChange={(e) => setText(e.target.value)} />
        <div className="row"><button type="button" className="ghost" onClick={onClose}>다음에 봐</button><button className="primary" disabled={busy || !text.trim()}>{busy ? '듣는 중...' : '말하기'}</button></div>
      </form>
    </Modal>
  )
}
