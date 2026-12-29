import { useEffect, useState } from 'react'
import { call } from './api.js'
import Avatar from './Avatar.jsx'
import { Thumb } from './Furniture.jsx'
import Modal from './Modal.jsx'
import Hearts from './Hearts.jsx'
import MatIcon from './MatIcon.jsx'

const TABS = [['residents', '주민'], ['memories', '추억'], ['badges', '업적'], ['furniture', '가구'], ['materials', '재료']]

export default function Dex({ catalog, onBack, onError }) {
  const [dex, setDex] = useState(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState('residents')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    let alive = true
    call('dex').then((d) => alive && setDex(d)).catch((e) => { if (alive) { setFailed(true); onError(e) } })
    return () => { alive = false }
  }, [])

  const head = <header className="dex-head"><h1>마을 도감</h1><button className="pill" onClick={onBack}>마을로</button></header>
  if (!dex) return <main className="page">{head}<p className="empty">{failed ? '도감을 불러오지 못했어요. 마을에 갔다가 다시 와주세요.' : '도감을 펼치는 중...'}</p></main>
  const { got, total } = dex.progress
  const nameOf = (id) => dex.residents.find((r) => r.charId === id)

  return (
    <main className="page">
      {head}
      <div className="progress"><i style={{ width: `${(got / total) * 100}%` }} /></div>
      <p className="sub">{total}칸 중 <b>{got}칸</b>을 채웠어요</p>
      <div className="tabs" role="group" aria-label="도감 종류">
        {TABS.map(([key, name]) => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{name}</button>)}
      </div>

      {tab === 'residents' && <div className="grid two">{dex.residents.map((r) => (
        <article key={r.charId} className={`cell ${r.here ? 'got' : ''}`}>
          <Avatar character={r} face="happy" locked={!r.here} />
          <b>{r.name}</b>
          {r.here ? <><Hearts bond={r.bond} /><small>{r.personality}</small><small>좋아하는 가구: {r.favorite || '친구가 되면 알 수 있어요'}</small></> : <small>{r.hint}</small>}
        </article>
      ))}</div>}
      {tab === 'memories' && (dex.memories.length ? dex.memories.map((m, i) => (
        <button className="memory" key={i} onClick={() => setOpen(m)}>
          <span className="mini"><Avatar character={nameOf(m.charId) || { charId: m.charId, name: '' }} face="happy" /></span>
          <span><b>{m.title}</b><small>{m.date}</small></span>
        </button>
      )) : <p className="empty">아직 추억이 없어요. 주민의 부탁을 들어주면 이야기가 하나씩 쌓여요.</p>)}
      {tab === 'badges' && dex.badges.map((b) => (
        <article key={b.key} className={`badge ${b.got ? 'got' : ''}`}>
          <span aria-hidden="true">{b.got ? '🏅' : '🔒'}</span>
          <div><b>{b.name}</b><small>{b.hint}</small>{b.reward && <small className="gift">보상: {b.reward}</small>}
            {!b.got && <div className="progress"><i style={{ width: `${(b.now / b.goal) * 100}%` }} /></div>}</div>
          <em>{b.got ? '달성' : `${b.now}/${b.goal}`}</em>
        </article>
      ))}
      {tab === 'furniture' && <div className="grid">{dex.furniture.map((f) => (
        <article key={f.key} className={`cell ${f.got ? 'got' : ''}`}><Thumb id={f.key} w={catalog.furniture[f.key].w} /><b>{f.got ? catalog.furniture[f.key].name : '???'}</b><small>{f.got ? `꾸밈 +${catalog.furniture[f.key].point}` : catalog.furniture[f.key].cost ? '공방에서 만들기' : '업적 보상'}</small></article>
      ))}</div>}
      {tab === 'materials' && <div className="grid">{dex.materials.map((m) => (
        <article key={m.key} className={`cell ${m.got ? 'got' : ''}`}><span className="emoji" aria-hidden="true"><MatIcon id={m.key} /></span><b>{m.got ? catalog.materials[m.key].name : '???'}</b><small>{m.got ? '별숲에서 발견' : '채집 대성공을 노려봐요'}</small></article>
      ))}</div>}
      {open && <Modal title={open.title} onClose={() => setOpen(null)}><p className="story">{open.text}</p><button className="primary" onClick={() => setOpen(null)}>닫기</button></Modal>}
    </main>
  )
}
