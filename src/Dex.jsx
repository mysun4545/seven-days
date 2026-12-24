import { useEffect, useState } from 'react'
import { call } from './api.js'
import Modal from './Modal.jsx'
import { ENDING_ICON, ITEM_ICON } from './gameText.js'

const TABS = [['endings', '엔딩'], ['items', '아이템'], ['achievements', '업적'], ['memories', '추억']]

export default function Dex({ onError }) {
  const [dex, setDex] = useState(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState('endings')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    let alive = true
    call('dex').then((d) => alive && setDex(d)).catch((e) => { if (alive) { setFailed(true); onError(e) } })
    return () => { alive = false }
  }, [])

  if (!dex) return <main className="page"><h1>도감</h1><p className="sub">{failed ? '도감을 불러오지 못했어요. 다른 메뉴를 눌렀다가 다시 와주세요.' : '도감을 펼치는 중...'}</p></main>
  const { got, total } = dex.progress
  const groups = Object.values(dex.endings.reduce((all, e) => {
    (all[e.charId] ||= { id: e.charId, name: e.character, list: [] }).list.push(e)
    return all
  }, {}))
  const cell = (x, icon, detail) => (
    <button key={(x.charId || '') + x.key} className={`cell ${x.got ? 'got' : ''}`} disabled={!x.got || !detail} onClick={() => setOpen(detail)}>
      <span aria-hidden="true">{icon}</span><b>{x.name}</b>{!x.got && <small>{x.hint}</small>}
    </button>
  )

  return (
    <main className="page">
      <h1>도감</h1>
      <div className="progress"><i style={{ width: `${Math.min(100, (got / total) * 100)}%` }} /></div>
      <p className="sub">{total}칸 중 <b>{got}칸</b>을 채웠어요</p>
      <div className="tabs" role="group" aria-label="도감 종류">
        {TABS.map(([key, name]) => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{name}</button>)}
      </div>
      {tab === 'endings' && groups.map((g) => (
        <section key={g.id}>
          <h2>{g.name}</h2>
          <div className="grid">{g.list.map((e) => cell(e, ENDING_ICON[e.key], { title: `${e.character} - ${e.name}`, text: e.story }))}</div>
        </section>
      ))}
      {tab === 'items' && <div className="grid">{dex.items.map((x) => cell(x, ITEM_ICON[x.key]))}</div>}
      {tab === 'achievements' && <div className="grid wide">{dex.achievements.map((x) => cell(x, '🏅'))}</div>}
      {tab === 'memories' && (dex.memories.length ? dex.memories.map((m, i) => (
        <article className="memory" key={i}><h2>{m.title}</h2><p>{m.text}</p><small>{m.createdAt.slice(0, 10)}</small></article>
      )) : <p className="empty">아직 추억이 없어요. 3일째와 5일째에 특별한 일이 생길 거예요.</p>)}
      {open && <Modal title={open.title} onClose={() => setOpen(null)}><p className="story">{open.text}</p><button className="primary" onClick={() => setOpen(null)}>닫기</button></Modal>}
    </main>
  )
}
