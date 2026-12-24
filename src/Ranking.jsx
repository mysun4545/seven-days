import { useEffect, useState } from 'react'
import { call } from './api.js'

export default function Ranking({ onError }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    call('ranking').then((d) => alive && setData(d)).catch((e) => { if (alive) { setFailed(true); onError(e) } })
    return () => { alive = false }
  }, [])
  const row = (r) => (
    <li key={r.rank} className={r.me ? 'me' : ''}><b>{r.rank}</b><span>{r.nickname}{r.me && ' (나)'}</span><em>{r.percent}%</em></li>
  )
  return (
    <main className="page">
      <h1>랭킹</h1>
      <p className="sub">도감을 많이 채운 순서예요. 같으면 먼저 채운 사람이 위로 가요.</p>
      {!data && <p className="sub">{failed ? '랭킹을 불러오지 못했어요. 다른 메뉴를 눌렀다가 다시 와주세요.' : '순위를 세는 중...'}</p>}
      {data && (data.top.length ? <ol className="ranking">{data.top.map(row)}{data.me && data.me.rank > 20 && row(data.me)}</ol>
        : <p className="empty">아직 아무도 없어요. 첫 번째 주인공이 되어보세요!</p>)}
    </main>
  )
}
