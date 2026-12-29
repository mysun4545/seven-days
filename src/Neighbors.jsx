import { useEffect, useState } from 'react'
import { call } from './api.js'
import Avatar from './Avatar.jsx'
import MatIcon from './MatIcon.jsx'
import Modal from './Modal.jsx'
import Village from './Village.jsx'
import { josa } from './gameText.js'

const NEWS = {
  cheer: () => '마을을 응원했어요!',
  gift: (d, mats) => <>{mats[d.key]?.name} <MatIcon id={d.key} /> {d.n}개를 선물했어요!</>,
  trip: (d) => `${josa(d.name, '이', '가')} 놀러 와서 ${josa(d.host, '과', '와')} 추억을 만들었어요!`,
}

export default function Neighbors({ state, busy, request, onRead }) {
  const { catalog, mats, user } = state
  const [tab, setTab] = useState(user.unread ? 'news' : 'towns')
  const [list, setList] = useState(null)
  const [news, setNews] = useState(null)
  const [town, setTown] = useState(null)
  const [failed, setFailed] = useState('')
  const [menu, setMenu] = useState('')
  const [gift, setGift] = useState({ key: 'wood', n: 1 })

  useEffect(() => {
    let alive = true
    call('neighbors').then((d) => alive && setList(d.list)).catch((e) => alive && setFailed(e.message))
    return () => { alive = false }
  }, [])
  useEffect(() => {
    if (tab !== 'news' || town) return
    let alive = true
    call('news').then((d) => { if (alive) { setNews(d); onRead() } }).catch((e) => alive && setFailed(e.message))
    return () => { alive = false }
  }, [tab, town])

  const visit = (code) => request('visit', { code }, setTown)
  const cheer = () => request('cheer', { code: town.code }, (d) => {
    setTown({ ...town, cheers: d.cheers })
    setList((l) => l?.map((n) => (n.code === town.code ? { ...n, cheers: d.cheers, cheered: true } : n)))
  })
  const sendGift = async () => {
    if (await request('gift', { code: town.code, ...gift }, (d) => setTown({ ...town, left: d.left }), `${town.nickname}님에게 선물을 보냈어요!`)) setMenu('')
  }
  const sendTrip = async (charId) => {
    if (await request('trip', { code: town.code, charId }, (d) => setTown({ ...town, left: d.left }))) setMenu('')
  }

  if (town) {
    const cheered = list?.find((n) => n.code === town.code)?.cheered
    const most = Math.min(town.left.giftMax, mats[gift.key] || 0)
    return (
      <main className="home">
        <header className="top"><div className="who"><b className="town">{town.nickname}의 마을</b><span>꾸밈 {town.village.comfort}점 · 응원 {town.cheers}</span></div><button className="pill" onClick={() => setTown(null)}>돌아가기</button></header>
        <Village size={town.village.size} layout={town.village.layout} catalog={catalog.furniture} residents={town.residents} />
        <section className="dock social">
          <button className="act" disabled={busy || cheered} onClick={cheer}><span aria-hidden="true">💛</span>{cheered ? '응원 완료' : '응원'}</button>
          <button className="act" disabled={busy || !town.left.gifts} onClick={() => { setGift({ key: 'wood', n: 1 }); setMenu('gift') }}><span aria-hidden="true">🎁</span>선물 {town.left.gifts}번</button>
          <button className="act main" disabled={busy || !town.left.trips} onClick={() => setMenu('trip')}><span aria-hidden="true">🎒</span>{town.left.trips ? '나들이 보내기' : '나들이 완료'}</button>
        </section>
        {menu === 'gift' && (
          <Modal title="무엇을 선물할까요?" onClose={() => setMenu('')}>
            <div className="picks">
              {Object.keys(catalog.materials).map((key) => (
                <button key={key} aria-pressed={gift.key === key} disabled={!mats[key]} onClick={() => setGift({ key, n: 1 })}><MatIcon id={key} /><small>{catalog.materials[key].name}</small><b>{mats[key] || 0}</b></button>
              ))}
            </div>
            <div className="stepper"><button aria-label="줄이기" disabled={gift.n <= 1} onClick={() => setGift({ ...gift, n: gift.n - 1 })}>−</button><b>{gift.n}개</b><button aria-label="늘리기" disabled={gift.n >= most} onClick={() => setGift({ ...gift, n: gift.n + 1 })}>+</button></div>
            <div className="row"><button className="ghost" onClick={() => setMenu('')}>취소</button><button className="primary" disabled={busy || !most} onClick={sendGift}>{busy ? '포장하는 중...' : '선물하기'}</button></div>
          </Modal>
        )}
        {menu === 'trip' && (
          <Modal title="누구를 보낼까요?" onClose={() => setMenu('')}>
            <p className="sub">이 마을 주민과 만나 생긴 이야기가 두 마을의 도감에 모두 남아요.</p>
            {busy ? <p className="empty">두 주민이 만나고 있어요...</p> : (
              <div className="picks who-goes">{state.residents.filter((r) => r.here).map((r) => <button key={r.charId} onClick={() => sendTrip(r.charId)}><Avatar character={r} face="happy" /><small>{r.name}</small></button>)}</div>
            )}
            <button className="ghost" disabled={busy} onClick={() => setMenu('')}>다음에</button>
          </Modal>
        )}
      </main>
    )
  }

  return (
    <main className="page">
      <h1>이웃</h1>
      <div className="tabs" role="group" aria-label="이웃 메뉴">
        <button aria-pressed={tab === 'towns'} onClick={() => setTab('towns')}>마을 구경</button>
        <button aria-pressed={tab === 'news'} onClick={() => setTab('news')}>소식함{user.unread > 0 && <em className="count">{user.unread}</em>}</button>
      </div>
      {tab === 'towns' && (list ? (
        <ol className="neighbors">
          {list.map((n, i) => (
            <li key={n.code} className={n.me ? 'me' : ''}>
              <b>{i + 1}</b><div><strong>{n.nickname}{n.me && ' (나)'}</strong><small>꾸밈 {n.comfort}점 · 응원 {n.cheers}</small></div>
              {!n.me && <button className="small" aria-label={`${n.nickname}의 마을 구경`} disabled={busy} onClick={() => visit(n.code)}>놀러 가기</button>}
            </li>
          ))}
        </ol>
      ) : <p className="empty">{failed || '이웃을 찾는 중...'}</p>)}
      {tab === 'news' && (news ? (news.list.length ? (
        <ol className="neighbors">
          {news.list.map((n, i) => (
            <li key={i} className={i < news.fresh ? 'me' : ''}>
              <span className="face" aria-hidden="true">{{ cheer: '💛', gift: '🎁', trip: '🎒' }[n.type]}</span>
              <div><span><strong>{n.nickname}</strong>님이 {NEWS[n.type](n.data, catalog.materials)}</span><small>{n.at}</small></div>
              <button className="small" aria-label={`${n.nickname}의 마을로 답방`} disabled={busy} onClick={() => visit(n.code)}>답방</button>
            </li>
          ))}
        </ol>
      ) : <p className="empty">아직 소식이 없어요. 먼저 이웃에게 선물을 보내보세요!</p>) : <p className="empty">{failed || '소식을 가져오는 중...'}</p>)}
    </main>
  )
}
