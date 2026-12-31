import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Avatar, { hasPose, preload } from './Avatar.jsx'
import { PlacedFurniture, at } from './Furniture.jsx'
import { Clouds, Light, MAX_LAND, Prop, WORLD, onMap, seeded } from './World.jsx'
import MatIcon from './MatIcon.jsx'
import { Chips, NODES, Tool, nodeSpots } from './nodes.jsx'
import { josa, skyNow } from './gameText.js'

const tile = (x, y, w = 1, d = 1) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map((p) => at(...p).join(',')).join(' ')
const checker = (n) => { let d = ''; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) if ((x + y) % 2) d += `M${tile(x, y).replaceAll(' ', 'L')}Z`; return d }
const ZOOMS = [0.45, 0.6, 0.8, 1, 1.3]

export const cells = (it, catalog) => {
  const f = catalog[it.key], list = []
  for (let x = it.x; x < it.x + f.w; x++) for (let y = it.y; y < it.y + f.d; y++) list.push(`${x},${y}`)
  return list
}

// 아직 넓히지 않은 땅의 풀숲. 땅을 넓히면 그만큼 사라진다
const WILD = (() => {
  const rand = seeded(21), list = []
  for (let x = 0; x < MAX_LAND; x++) for (let y = 0; y < MAX_LAND; y++) {
    const r = rand(), size = 1 + rand() * 0.3
    if (r > 0.34) continue
    const [sx, sy] = at(x + 0.5, y + 0.5)
    list.push({ tx: x, ty: y, x: sx, y: sy, size, kind: r < 0.07 ? 'oak' : r < 0.1 ? 'pine' : r < 0.19 ? 'bush' : r < 0.25 ? 'rock' : 'tuft' })
  }
  return list
})()

const tall = (p) => p.kind === 'oak' || p.kind === 'pine' // 땅 바로 앞의 큰 나무는 마을을 가리므로 뺀다

// 걷는 속도(1초에 가는 거리)와 화면에서의 거리. 위아래는 눕혀 보이는 만큼 두 배로 센다
const PACE = 44
const far = (dx, dy) => Math.hypot(dx, dy * 2)

const PINS = [
  { tab: 'workshop', name: '공방', ...onMap(440, 112) },
  { tab: 'forest', name: '별숲', ...onMap(190, 300) },
  { tab: 'neighbors', name: '이웃 마을', ...onMap(470, 560) },
]

// 상태에 맞는 표정: 부탁이 준비되면 기쁨, 늦은 밤에는 피곤, 친구가 되면 기쁨. 새 가구를 보고 말할 때는 놀람
const faceOf = (r, sky) => (r.quest?.ready ? 'happy' : sky === 'night' ? 'tired' : r.bond?.level > 0 ? 'happy' : 'basic')

// 지도 위의 물건. (x, y)는 하단 중앙이 닿는 땅이고, 아래쪽에 있을수록 앞에 보인다
const Thing = ({ x, y, z = y, className = '', children, ...rest }) => (
  <div className={`thing ${className}`} style={{ transform: `translate(${x - WORLD.x}px, ${y - WORLD.y}px)`, zIndex: Math.round(z - WORLD.y) }} {...rest}>
    <div className="stand">{children}</div>
  </div>
)

export default function Village({ size, layout, catalog, residents, bubble, editing, picked, holding, onTile, onItem, onResident, onPlace, onGather, energy, busy }) {
  const taken = useMemo(() => new Set(layout.flatMap((it) => cells(it, catalog))), [layout, catalog])
  const [spots, setSpots] = useState({})
  const [zoom, setZoom] = useState(() => (window.innerWidth < 600 ? 2 : 3))
  const map = useRef(null)
  const focus = useRef(null) // 확대해도 유지할 가운데 지점
  const drag = useRef(null)
  const [fit, setFit] = useState(0) // 큰 화면에서 지도 바깥이 보이지 않게 하는 최소 크기
  const scale = Math.max(ZOOMS[zoom], fit)
  const sky = skyNow()

  const look = (x, y) => {
    const el = map.current
    el.scrollLeft = (x - WORLD.x) * scale - el.clientWidth / 2
    el.scrollTop = (y - WORLD.y) * scale - el.clientHeight / 2
  }
  useLayoutEffect(() => { look(...(focus.current || [0, size * 16 + 24])) }, [scale])
  useEffect(() => {
    const el = map.current, watch = new ResizeObserver(() => {
      setFit(Math.max(el.clientWidth / WORLD.w, el.clientHeight / WORLD.h))
      if (focus.current) look(...focus.current)
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [scale])
  const remember = () => {
    const el = map.current
    focus.current = [(el.scrollLeft + el.clientWidth / 2) / scale + WORLD.x, (el.scrollTop + el.clientHeight / 2) / scale + WORLD.y]
  }

  // 터치는 브라우저 스크롤을 그대로 쓰고, 마우스는 끌어서 움직인다
  const down = (e) => { if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, left: map.current.scrollLeft, top: map.current.scrollTop, moved: false } }
  const move = (e) => {
    const d = drag.current
    if (!d || !e.buttons) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.hypot(dx, dy) > 5) d.moved = true
    if (d.moved) { map.current.scrollLeft = d.left - dx; map.current.scrollTop = d.top - dy }
  }
  const click = (e) => { if (drag.current?.moved) e.stopPropagation(); drag.current = null }

  // 걸을 수 있는 칸: 마을 땅의 빈칸 + 채집물 둘레의 풀밭
  const nodes = useMemo(() => nodeSpots(size), [size])
  const key = (p) => `${p.x},${p.y}`
  const gap = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
  const inside = (p) => {
    if (p.x < 0 || p.y < 0 || taken.has(key(p)) || nodes.some((n) => n.x === p.x && n.y === p.y)) return false
    return (p.x < size && p.y < size) || nodes.some((n) => Math.max(Math.abs(n.x - p.x), Math.abs(n.y - p.y)) <= 2)
  }
  // from에서 시작해 조건에 맞는 칸까지의 길 (없으면 null)
  const route = (from, pick, limit = 40) => {
    const back = new Map([[key(from), null]]), found = []
    for (let line = [from], n = 0; n < limit && line.length; n++) {
      const next = []
      for (const p of line) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = { x: p.x + a, y: p.y + b }
        if (inside(q) && !back.has(key(q))) { back.set(key(q), p); next.push(q); found.push(q) }
      }
      line = next
    }
    let p = pick(found)
    if (!p) return null
    const path = []
    for (; p && back.get(key(p)); p = back.get(key(p))) path.unshift(p)
    // 꺾이는 곳은 옆이 비어 있으면 대각선으로 질러간다
    const all = [from, ...path]
    for (let i = 0; i + 2 < all.length; i++) {
      const a = all[i], b = all[i + 2]
      if (Math.abs(a.x - b.x) === 1 && Math.abs(a.y - b.y) === 1 && inside({ x: a.x, y: b.y }) && inside({ x: b.x, y: a.y })) all.splice(i + 1, 1)
    }
    return all.slice(1)
  }

  // 채집: work = 지금 채집 중인 주민과 채집물, going = 불러서 걸어가는 중
  const [work, setWork] = useState(null)
  const [going, setGoing] = useState(null)
  const working = useRef(null)
  const alive = useRef(true)
  useEffect(() => residents.forEach(preload), [residents])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const gather = async (charId, node) => {
    if (working.current || !onGather) return
    const me = now.current[charId]
    working.current = charId
    setGoing(null)
    const turned = { ...me, left: node.x - node.y < me.x - me.y }
    now.current = { ...now.current, [charId]: turned }
    setSpots(now.current)
    setWork({ charId, id: node.id, found: null })
    const [found] = await Promise.all([onGather('good', node.id), new Promise((ok) => setTimeout(ok, 1500))])
    if (!alive.current) return
    setWork(found ? { charId, id: node.id, found } : null)
    setTimeout(() => { working.current = null; if (alive.current) setWork(null) }, found ? 1300 : 0)
  }
  // 채집물을 누르면 옆에 있는 주민이 바로 채집하고, 없으면 가장 가까운 주민이 걸어온다
  const use = (node) => {
    if (working.current || busy || energy?.now < 1) return
    const all = residents.filter((p) => now.current[p.charId]).sort((a, b) => gap(now.current[a.charId], node) - gap(now.current[b.charId], node))
    if (!all.length) return
    // 채집물에 가려지지 않게 바로 옆자리(없으면 앞자리)에 선다
    const beside = (p) => p.x + p.y === node.x + node.y && gap(p, node) === 2
    const front = (p) => p.x + p.y === node.x + node.y + 1 && gap(p, node) === 1
    const ready = all.find((p) => beside(now.current[p.charId]) || front(now.current[p.charId]))
    if (ready && arrived(ready.charId)) return gather(ready.charId, node)
    if (ready) return call(ready.charId, [], node)
    for (const p of all) {
      const path = route(now.current[p.charId], (found) => found.find(beside) || found.find(front))
      if (path && matchMedia('(prefers-reduced-motion: reduce)').matches) { // 움직임 줄이기: 걷지 않고 바로 옆으로
        now.current = { ...now.current, [p.charId]: { ...path.at(-1), left: false } }
        return gather(p.charId, node)
      }
      if (path) return call(p.charId, path, node)
    }
  }
  const call = (charId, path, job) => {
    for (const other of Object.values(plans.current)) other.job = null
    plans.current[charId] = { path, job, until: 0, tries: 0 }
    setGoing({ charId, id: job.id })
  }
  const latest = useRef({})
  latest.current = { route, inside, gather, talker: bubble?.charId }

  // 주민 산책: 잠깐 쉬다가 빈칸이나 채집물 옆을 골라 걸어간다. 가구와 다른 주민은 비켜 간다
  const plans = useRef({}) // charId -> { path, until: 이때까지 쉬기, job, tries }
  const now = useRef({}) // 차지한 칸. 화면(spots)과 항상 같다
  const moves = useRef({}) // charId -> 화면에서의 진짜 위치와 속도. 매 순간 계산한다
  const els = useRef({})
  const reacting = useRef('')
  const spotOf = (p) => { const [x, y] = at(p.x + 0.5, p.y + 0.5); return [x - WORLD.x, y + 3 - WORLD.y] }
  const arrived = (charId) => { const m = moves.current[charId], [x, y] = spotOf(now.current[charId]); return !m || far(x - m.x, y - m.y) < 4 }

  // 땅이나 가구가 바뀌면 설 수 없게 된 주민을 빈칸으로 옮긴다 (그리기 전에 끝낸다)
  useLayoutEffect(() => {
    const { inside } = latest.current, next = {}, used = new Set()
    for (const { charId } of residents) {
      let me = now.current[charId]
      if (!me || !inside(me)) {
        const open = [], others = new Set([...used, ...Object.values(now.current).map(key)])
        for (let x = 0; x < size; x++) for (let y = 0; y < size; y++) if (inside({ x, y }) && !others.has(`${x},${y}`)) open.push({ x, y })
        const spot = open[Math.floor(Math.random() * open.length)]
        if (!spot) continue
        me = { ...spot, left: Math.random() < 0.5 }
        delete moves.current[charId]
      }
      plans.current[charId] = { path: [], until: performance.now() + 500 + Math.random() * 3000, tries: 0 }
      next[charId] = { ...me, walking: false }
      used.add(key(me))
    }
    now.current = next
    setSpots(next)
    setGoing(null)
  }, [taken, size, editing, residents.length, !!onGather])

  useEffect(() => {
    if (editing) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches // 움직임 줄이기: 걷지 않는다
    const stroll = (from) => {
      const goal = onGather && Math.random() < 0.4 ? nodes[Math.floor(Math.random() * nodes.length)] : null
      return latest.current.route(from, (list) => {
        const by = goal ? list.filter((p) => gap(p, goal) === 1) : list.filter((p) => gap(p, from) > 1)
        return by[Math.floor(Math.random() * by.length)]
      }, goal ? 24 : 7) || []
    }
    // 한 칸에 도착할 때마다 다음 칸을 정한다. 갈 곳이 없으면 null
    const nextTile = (charId, time) => {
      const plan = plans.current[charId], me = now.current[charId]
      if (still || !plan || time < plan.until || reacting.current === charId || working.current === charId || latest.current.talker === charId) return null
      if (!plan.path.length) {
        if (plan.job) { const { job } = plan; plan.job = null; plan.until = time + 3000; latest.current.gather(charId, job); return null }
        plan.path = stroll(me)
        if (!plan.path.length) { plan.until = time + 2000; return null }
      }
      const to = plan.path[0]
      if (Object.entries(now.current).some(([id, p]) => id !== charId && key(p) === key(to))) {
        plan.until = time + 300
        if (!plan.job) plan.path = []
        else if (++plan.tries > 12) { plan.path = []; plan.job = null; plan.tries = 0; setGoing(null) } // 부른 주민은 길이 비기를 기다린다
        return null
      }
      plan.path.shift()
      plan.tries = 0
      if (!plan.path.length && !plan.job) plan.until = time + 1800 + Math.random() * 4000
      return to
    }

    let frame, last = performance.now()
    const run = (time) => {
      const dt = Math.min((time - last) / 1000, 0.05)
      last = time
      let changed = null
      const set = (charId, value) => { changed = { ...(changed || now.current), [charId]: { ...now.current[charId], ...value } }; now.current = changed }
      for (const charId of Object.keys(now.current)) {
        const el = els.current[charId]
        if (!el) continue
        let [tx, ty] = spotOf(now.current[charId])
        // (gx, gy)는 길을 따라 일정하게 가는 점, (x, y)는 그 점을 부드럽게 뒤따르는 주민
        const m = (moves.current[charId] ||= { gx: tx, gy: ty, x: tx, y: ty, vx: 0, speed: 0, phase: 0 })
        const fast = !!plans.current[charId]?.job
        if (still) Object.assign(m, { gx: tx, gy: ty, x: tx, y: ty })
        else if (reacting.current !== charId) {
          let left = PACE * (fast ? 2.1 : 1) * dt
          for (let n = 0; n < 4 && left > 0; n++) {
            const d = far(tx - m.gx, ty - m.gy)
            if (d > left) { m.gx += (tx - m.gx) * left / d; m.gy += (ty - m.gy) * left / d; break }
            m.gx = tx; m.gy = ty; left -= d
            const to = nextTile(charId, time)
            if (!to) break
            set(charId, to);
            [tx, ty] = spotOf(to)
          }
        }
        const follow = 1 - Math.exp(-dt / (fast ? 0.11 : 0.17)), dx = (m.gx - m.x) * follow, dy = (m.gy - m.y) * follow
        m.x += dx; m.y += dy
        const ease = 1 - Math.exp(-dt / 0.09)
        if (dt > 0) { m.vx += (dx / dt - m.vx) * ease; m.speed += (far(dx, dy) / dt - m.speed) * ease }

        // 걸음: 빠를수록 크게, 멈출 때는 서서히 잦아든다
        const power = Math.min(1, m.speed / PACE)
        m.phase += m.speed * dt / (17 + m.speed * 0.17)
        const swing = Math.sin(m.phase * Math.PI * 2), lift = (1 - Math.cos(m.phase * Math.PI * 4)) / 2 * power
        el.style.transform = `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`
        el.style.zIndex = Math.round(m.y)
        el.style.setProperty('--lift', lift.toFixed(3))
        el.style.setProperty('--tilt', `${(swing * 2.6 * power + Math.max(-1, Math.min(1, m.vx / 60)) * 2.4).toFixed(2)}deg`)
        el.dataset.step = m.phase % 1 < 0.5 ? 0 : 1

        const me = now.current[charId], walking = m.speed > (me.walking ? 5 : 10)
        if (walking !== !!me.walking) set(charId, { walking })
        if (Math.abs(m.vx) > 7 && m.vx < 0 !== me.left && working.current !== charId) set(charId, { left: m.vx < 0 })
      }
      if (changed) setSpots(changed)
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [taken, size, editing, residents.length, !!onGather])

  // 누르면 통통 튀며 기뻐하고, 잠시 뒤 대화창이 열린다
  const [joy, setJoy] = useState(null)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const poke = (r) => {
    if (joy || working.current === r.charId) return
    reacting.current = r.charId
    setJoy({ charId: r.charId, note: Math.random() < 0.5 ? '♥' : '♪' })
    timers.current = [
      setTimeout(() => onResident?.(r), 750),
      setTimeout(() => { setJoy(null); reacting.current = '' }, 1500),
    ]
  }

  const people = editing ? [] : residents.filter((r) => spots[r.charId])
  const talker = bubble && people.find((r) => r.charId === bubble.charId)
  const press = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }

  return (
    <div className="village">
      <div className="map" ref={map} onScroll={remember} onPointerDown={down} onPointerMove={move} onClickCapture={click}>
        <div className="world" style={{ width: WORLD.w * scale, height: WORLD.h * scale }}>
          <img className="layer" src="/images/village_bg_empty.png" alt="" draggable="false" />
          <svg viewBox={`${WORLD.x} ${WORLD.y} ${WORLD.w} ${WORLD.h}`} className="layer" role="group" aria-label="마을 땅">
            <path d={checker(size)} fill="#fff7c2" opacity=".13" />
            <polygon points={tile(0, 0, size, size)} fill="#eaff9c" fillOpacity=".12" stroke="#5c4a1e" strokeOpacity=".5" strokeWidth="7" strokeLinejoin="round" />
            <polygon points={tile(0, 0, size, size)} fill="none" stroke="#fff3c4" strokeWidth="4" strokeDasharray="14 9" strokeLinejoin="round" />
            {editing && Array.from({ length: size * size }, (_, i) => {
              const x = i % size, y = Math.floor(i / size)
              return <polygon key={i} points={tile(x, y)} fill="#f4ffb8" fillOpacity={(x + y) % 2 ? 0.28 : 0.12} data-tile={`${x},${y}`} className="tile" onClick={() => onTile(x, y)} />
            })}
            {editing && picked != null && <polygon points={tile(layout[picked].x, layout[picked].y, catalog[layout[picked].key].w, catalog[layout[picked].key].d)} className="picked" />}
          </svg>
          <div className="things" style={{ width: WORLD.w, height: WORLD.h, transform: `scale(${scale})` }}>
            {WILD.filter((p) => (p.tx >= size || p.ty >= size) && !(tall(p) && p.tx < size + 3 && p.ty < size + 3) && !nodes.some((n) => Math.abs(n.x - p.tx) <= (tall(p) ? 4 : 2) && Math.abs(n.y - p.ty) <= (tall(p) ? 4 : 2))).map((p) => (
              <Thing key={`w${p.tx},${p.ty}`} x={p.x} y={p.y} className={editing ? 'wild faded' : 'wild'}><svg className="prop" width="1" height="1" aria-hidden="true"><Prop kind={p.kind} x={0} y={0} size={p.size} /></svg></Thing>
            ))}
            {layout.map((it, i) => {
              const { w, d } = catalog[it.key], [, y] = at(it.x + w, it.y + d), [cx, cy] = at(it.x + w / 2, it.y + d / 2)
              return (
                <Thing key={`f${i}`} x={cx} y={y - 1} z={cy} data-item={it.key} className={editing ? (holding ? 'ghosted' : 'item') : ''} onClick={editing && !holding ? () => onItem(i) : undefined}>
                  <PlacedFurniture id={it.key} />
                </Thing>
              )
            })}
            {nodes.map((n) => {
              const node = NODES[n.id], [x, y] = at(n.x + 0.5, n.y + 0.5), hit = work?.id === n.id && !work.found
              const close = onGather && !editing && people.some((p) => gap(spots[p.charId], n) <= 2)
              const called = going?.id === n.id, tired = energy?.now < 1
              return [
                <Thing key={n.id} x={x} y={y + 12} z={y} className={`node ${hit ? 'hit' : ''} ${editing ? 'faded' : ''}`} onClick={onGather && !editing ? () => use(n) : undefined}>
                  <img src={`/images/node_${n.id}.png`} alt="" draggable="false" style={{ width: node.width, height: node.height }} />
                  {hit && <Chips id={n.id} />}
                </Thing>,
                (close || called || work?.id === n.id) && onGather && !editing && (
                  <Thing key={`${n.id}-tag`} x={x} y={y + 16 - node.height} z={WORLD.y + 9000} className="popup">
                    {work?.id === n.id ? (work.found
                      ? <p className="gain" role="status">{Object.entries(work.found).map(([k, c]) => <span key={k}><MatIcon id={k} />+{c}</span>)}</p>
                      : <p className="tag">채집 중<i className="bar" /></p>)
                      : <>
                        <p className="tag">{called ? '가는 중...' : tired ? '기운이 없어요' : node.name}</p>
                        <button className="tool" disabled={busy || tired || called || !!work} aria-label={`${node.name} ${node.verb}`} onClick={() => use(n)}><Tool id={n.id} /></button>
                      </>}
                  </Thing>
                ),
              ]
            })}
            {people.map((r) => {
              const spot = spots[r.charId], happy = joy?.charId === r.charId || (work?.charId === r.charId && !!work.found)
              const digging = work?.charId === r.charId && !work.found
              const mood = happy ? 'happy' : r.charId === bubble?.charId ? 'surprised' : faceOf(r, sky)
              const pose = digging ? 'gather' : happy || !spot.walking ? 'stand' : 'walk'
              return (
                <div key={r.charId} ref={(el) => { els.current[r.charId] = el }} className={`thing resident ${digging ? 'digging' : joy?.charId === r.charId ? 'joy' : spot.walking ? 'walking' : 'idle'}`} role="button" tabIndex={0}
                  aria-label={onResident ? `${josa(r.name, '과', '와')} 대화하기${r.quest?.ready ? ' (부탁 준비 완료)' : ''}` : `${r.name}에게 인사하기`} onClick={() => poke(r)} onKeyDown={press(() => poke(r))}><div className="stand">
                  <i className="foot" />
                  <div className="body" style={{ animationDelay: happy || digging ? '0s' : `${-([...r.charId].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 20) / 10}s` }}>
                    <div className="gait"><div className={`turn ${spot.left ? 'left' : ''}`}>
                      {/* 자세 그림을 겹쳐 두고 부드럽게 바꾼다 */}
                      <div className={`pose ${pose === 'stand' ? 'on' : ''}`}><Avatar character={r} face={mood} /></div>
                      <div className={`pose walk1 ${pose === 'walk' ? 'on' : ''}`} aria-hidden="true"><Avatar character={r} face="walk" /></div>
                      {hasPose(r, 'walk2') && <div className={`pose walk2 ${pose === 'walk' ? 'on' : ''}`} aria-hidden="true"><Avatar character={r} face="walk2" /></div>}
                      {digging && <div className="pose on" aria-hidden="true"><Avatar character={r} face="gather" /></div>}
                    </div></div>
                  </div>
                  {joy?.charId === r.charId ? <b className={`love ${joy.note === '♪' ? 'music' : ''}`} aria-hidden="true">{joy.note}</b>
                    : r.quest && (r.quest.ready || r.quest.can) && <b className={`mark ${r.quest.ready ? 'ready' : ''}`}>{r.quest.ready ? '!' : '…'}</b>}
                </div></div>
              )
            })}
          </div>
          <Light sky={sky} />
          <Clouds />
          {onPlace && !editing && (
            <svg viewBox={`${WORLD.x} ${WORLD.y} ${WORLD.w} ${WORLD.h}`} className="layer pins">
              {PINS.map((p) => (
                <g key={p.tab} transform={`translate(${p.x} ${p.y}) scale(${Math.max(1, 0.85 / scale)})`} role="button" tabIndex={0} aria-label={`${p.name} 가기`} onClick={() => onPlace(p.tab)} onKeyDown={press(() => onPlace(p.tab))}>
                  <rect x={-p.name.length * 9 - 18} y="-22" width={p.name.length * 18 + 36} height="44" rx="16" /><path d="M-8 21L0 31 8 21Z" /><text y="7" textAnchor="middle">{p.name}</text>
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>
      <div className="tools" role="group" aria-label="지도 조작">
        <button aria-label="크게 보기" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(Math.max(zoom + 1, ZOOMS.findIndex((z) => z > scale)))}>+</button>
        <button aria-label="작게 보기" disabled={zoom === 0 || scale > ZOOMS[zoom]} onClick={() => setZoom(zoom - 1)}>−</button>
        <button aria-label="내 마을로 돌아가기" onClick={() => look(0, size * 16 + 24)}>⌂</button>
      </div>
      {talker && <p className="bubble" role="status"><b>{talker.name}</b> {bubble.text}</p>}
    </div>
  )
}
