import { memo } from 'react'

// 배경 그림(village_bg_empty.png)과 마을 칸을 맞추는 값. 배경을 다른 그림으로 바꾸면 여기만 고치면 된다
const BG = { width: 1427, height: 704, plotX: 800, plotY: 262, scale: 2.084 } // plot = 마을 땅의 맨 위 꼭짓점이 놓일 배경 속 위치(px)
export const WORLD = { x: -BG.plotX * BG.scale, y: -BG.plotY * BG.scale, w: BG.width * BG.scale, h: BG.height * BG.scale }
export const onMap = (px, py) => ({ x: (px - BG.plotX) * BG.scale, y: (py - BG.plotY) * BG.scale }) // 배경 속 위치 -> 지도 좌표
export const MAX_LAND = 14
const FULL = { x: WORLD.x, y: WORLD.y, width: WORLD.w, height: WORLD.h }
const viewBox = `${WORLD.x} ${WORLD.y} ${WORLD.w} ${WORLD.h}`

// 누를 때마다 바뀌지 않도록 항상 같은 순서로 나오는 난수
export const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const Prop = ({ kind, x, y, size = 1 }) => <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`}>{PROPS[kind]}</g>

// 구름처럼 올록볼록한 나뭇잎 덩어리
const puff = (cx, cy, rx, ry, n, turn = 0) => {
  const p = Array.from({ length: n }, (_, k) => { const a = turn + (k / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] })
  const r = (Math.PI * (rx + ry)) / n / 1.7
  return `M${p[0].map((v) => v.toFixed(1))}` + p.map((_, k) => `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p[(k + 1) % n].map((v) => v.toFixed(1))}`).join('') + 'Z'
}
const Shade = ({ rx, ry = rx * 0.36, y = 4 }) => <ellipse cy={y} rx={rx} ry={ry} fill="#38591f" opacity=".32" />
const LEAF = { stroke: '#2f5226', strokeWidth: 3.2, strokeLinejoin: 'round' }
const BARK = { stroke: '#4a2c17', strokeWidth: 3, strokeLinejoin: 'round' }

const PROPS = {
  oak: <><Shade rx={31} /><path d="M-7 5C-5-6-5-16-7-26H8C6-16 7-6 10 5Q1 10-7 5Z" fill="#96633a" {...BARK} /><path d="M-1-20V-3" stroke="#6f4526" strokeWidth="2.5" strokeLinecap="round" />
    <path d={puff(0, -45, 29, 24, 9, 0.2)} fill="#5b9c3c" {...LEAF} /><path d={puff(-3, -50, 22, 17, 8)} fill="#76b84a" /><path d={puff(-7, -56, 13, 9, 6)} fill="#98d35f" />
    <path d="M10-38q5 4 10 0M-20-38q5 4 10 0M-2-32q5 4 10 0M12-54q4 3 8 0" stroke="#417a2f" strokeWidth="2.5" fill="none" strokeLinecap="round" /></>,
  pine: <><Shade rx={26} /><path d="M-5 5V-12H5V5Q0 8-5 5Z" fill="#855432" {...BARK} />
    <path d="M0-54L30-13Q25-6 19-10 14-3 7-8 0-1-7-8-14-3-19-10-25-6-30-13Z" fill="#35774a" {...LEAF} /><path d="M0-76L25-36Q20-30 15-34 8-27 0-32-8-27-15-34-20-30-25-36Z" fill="#43905a" {...LEAF} /><path d="M0-98L18-60Q13-55 9-58 4-52 0-56-4-52-9-58-13-55-18-60Z" fill="#55a968" {...LEAF} />
    <path d="M-3-86L-10-68M-5-66L-14-46M-7-42L-17-22" stroke="#8fd08c" strokeWidth="3" strokeLinecap="round" /></>,
  bush: <><Shade rx={25} /><path d={puff(0, -10, 21, 11, 8, 0.3)} fill="#5f9f3e" {...LEAF} /><path d={puff(-3, -14, 14, 6, 6)} fill="#86c454" /><g fill="#f0607c" stroke="#8c2b42" strokeWidth="1.6"><circle cx="-10" cy="-8" r="3.4" /><circle cx="4" cy="-4" r="3.4" /><circle cx="12" cy="-13" r="3.4" /></g></>,
  rock: <><Shade rx={22} /><path d="M-19 3L-16-10-4-19 11-15 19-3 17 4Q0 10-19 3Z" fill="#9aa0a3" stroke="#4d5357" strokeWidth="3" strokeLinejoin="round" /><path d="M-15-10L-4-18 10-14 2-7Z" fill="#c9ced0" /><path d="M2-7L5 5" stroke="#6f767a" strokeWidth="2.5" strokeLinecap="round" /><path d="M-17 1q5-7 10-1 5-4 8 2Q-8 7-17 1Z" fill="#7bb04b" /></>,
  daisy: <>{[[-14, 0, '#fff'], [2, 5, '#ffd95e'], [13, -4, '#fff'], [-3, -8, '#ff9db5']].map(([x, y, c]) => <g key={x}><path d={`M${x} ${y}v8m0-2l4-3`} stroke="#4c7f2e" strokeWidth="2.2" fill="none" strokeLinecap="round" /><circle cx={x} cy={y} r="4.6" fill={c} stroke="#7d5a34" strokeWidth="1.5" /><circle cx={x} cy={y} r="1.7" fill="#e8912c" /></g>)}</>,
  tuft: <path d="M-11 5Q-10-4-15-9M-7 6Q-6-8-6-13M-3 5Q0-5 5-9M8 7Q8 0 4-3M12 7Q13-3 18-6" stroke="#5f9438" strokeWidth="3" fill="none" strokeLinecap="round" />,
}

// 시간대별 빛과 밤의 반딧불
export const Light = memo(({ sky }) => (
  <svg viewBox={viewBox} className="layer light" aria-hidden="true">
    {sky !== 'noon' && <rect {...FULL} fill={{ morning: '#fff0d0', evening: '#ffc09a', night: '#8f9fe0' }[sky]} style={{ mixBlendMode: 'multiply' }} />}
    {sky === 'night' && <g className="fireflies" fill="#fff6a8">{Array.from({ length: 60 }, (_, i) => { const r = seeded(i + 90); return <circle key={i} cx={WORLD.x + r() * WORLD.w * 0.8} cy={WORLD.y + 250 + r() * (WORLD.h - 300)} r={3 + r() * 2} style={{ animationDelay: `${-r() * 4}s` }} /> })}</g>}
  </svg>
))

export const Clouds = memo(() => <div className="clouds" aria-hidden="true">{[[4, 12, 0], [38, 52, -40], [70, 22, -75]].map(([left, top, d]) => <svg key={left} viewBox="-150 -70 300 140" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${d}s` }}><path d={puff(0, 0, 118, 42, 9)} fill="#2c4a1c" /></svg>)}</div>)
