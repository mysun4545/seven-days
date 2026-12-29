import { useEffect, useRef, useState } from 'react'
import Mats from './Mats.jsx'
import SceneBg from './SceneBg.jsx'
import Avatar from './Avatar.jsx'
import { Chips, NODES, Tool } from './nodes.jsx'
import MatIcon from './MatIcon.jsx'
import { Prop } from './World.jsx'

const RESULT = { great: '대성공!', good: '좋아요!', miss: '아쉬워요' }

// 움직이는 표시를 가운데에 맞춰 멈추는 채집 게임
export default function Forest({ state, busy, onGather }) {
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [node, setNode] = useState('tree')
  const [digging, setDigging] = useState(false)
  const helper = state.residents.find((r) => r.here)
  const [painted, setPainted] = useState(false)
  const marker = useRef(null)
  const pos = useRef(0)
  const { now, max, minutes } = state.energy

  useEffect(() => {
    if (!running) return
    const start = performance.now()
    let frame
    const move = (t) => {
      const p = (((t - start) / 850) % 2 + 2) % 2
      pos.current = p < 1 ? p : 2 - p
      if (marker.current) marker.current.style.left = `${pos.current * 100}%`
      frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
    return () => cancelAnimationFrame(frame)
  }, [running])

  const press = async () => {
    if (!running) { setResult(null); setRunning(true); return }
    setRunning(false)
    const off = Math.abs(pos.current - 0.5)
    const quality = off < 0.06 ? 'great' : off < 0.2 ? 'good' : 'miss'
    setDigging(true)
    const [found] = await Promise.all([onGather(quality, node), new Promise((ok) => setTimeout(ok, 1500))])
    setDigging(false)
    if (found) setResult({ quality, found })
  }

  return (
    <main className={`forest ${painted ? 'painted' : ''}`}>
      <SceneBg src="/images/star_forest_bg.png" onReady={() => setPainted(true)} />
      <div className="woods" aria-hidden="true">
        {!painted && <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
          <rect width="400" height="200" fill="#cdeec0" />
          <path d="M0 96Q60 70 120 90T250 84 400 92V200H0Z" fill="#a5d67e" />
          {[[20, 118, 1.1], [78, 108, 0.95], [140, 112, 1], [205, 106, 0.9], [262, 112, 1.05], [322, 108, 0.95], [385, 116, 1.1]].map(([x, y, s], i) => <Prop key={x} kind={i % 2 ? 'oak' : 'pine'} x={x} y={y} size={s} />)}
          <path d="M0 134Q100 112 200 128T400 124V200H0Z" fill="#8cc255" stroke="#5e8a35" strokeWidth="3" />
          {[[-4, 170, 1.7, 'pine'], [58, 158, 1.3, 'oak'], [348, 158, 1.35, 'oak'], [404, 172, 1.7, 'pine'], [100, 178, 0.9, 'bush'], [300, 182, 0.9, 'rock'], [140, 160, 0.8, 'daisy'], [268, 164, 0.8, 'daisy'], [200, 186, 0.9, 'tuft']].map(([x, y, s, k]) => <Prop key={x} kind={k} x={x} y={y} size={s} />)}
        </svg>}
        <div className="scene-row">
          {helper && <div className={`worker ${digging ? 'digging' : 'idle'}`}><i className="foot" /><div className="body"><Avatar character={helper} face={digging ? 'gather' : result ? 'happy' : running ? 'focus' : 'basic'} /></div></div>}
          <div className={`target ${digging ? 'hit' : ''}`}><img src={`/images/node_${node}.png`} alt="" style={{ width: NODES[node].width * 1.25 }} />{digging && <Chips id={node} />}</div>
          {result && <p className="gain">{Object.entries(result.found).map(([key, n]) => <span key={key}><MatIcon id={key} />+{n}</span>)}</p>}
        </div>
      </div>
      <section className="panel">
        <h1>별숲</h1>
        <div className="node-pick" role="group" aria-label="무엇을 채집할까요?">
          {Object.entries(NODES).map(([id, n]) => <button key={id} aria-pressed={node === id} disabled={running || busy || digging} onClick={() => { setNode(id); setResult(null) }}><img src={`/images/node_${id}.png`} alt="" /><small>{n.name}</small></button>)}
        </div>
        <p className="say" role="status">{result ? `${RESULT[result.quality]} ${Object.entries(result.found).map(([k, n]) => `${state.catalog.materials[k].name} ${n}개`).join(', ')}` : running ? '가운데에 왔을 때 눌러요!' : '가운데에 딱 맞추면 재료가 더 많이 나와요.'}</p>
        <div className="gauge"><i className="good" /><i className="great" /><em ref={marker} hidden={!running && !busy} /></div>
        <button className="primary big" disabled={busy || digging || (!running && now < 1)} onClick={press}>{busy || digging ? '채집하는 중...' : running ? '지금!' : now < 1 ? '기운이 없어요' : result ? '한 번 더' : <><Tool id={node} /> {NODES[node].verb}</>}</button>
        <div className="energy"><div className="progress"><i style={{ width: `${(now / max) * 100}%` }} /></div><p className="sub">기운 <b>{now}</b>/{max} · {minutes}분마다 1씩 차요</p></div>
        <Mats mats={state.mats} catalog={state.catalog.materials} />
      </section>
    </main>
  )
}
