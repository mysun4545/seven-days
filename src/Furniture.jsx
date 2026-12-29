// 코드로 그린 가구. 칸 하나는 가로 64, 세로 32인 마름모이고 z는 높이
export const at = (x, y, z = 0) => [(x - y) * 32, (x + y) * 16 - z]
const pts = (...list) => list.map((p) => at(...p).join(',')).join(' ')

// 상자: (x, y, z)에서 시작하는 w x d x h 크기. 색은 윗면, 왼쪽, 오른쪽
function Box({ x, y, z = 0, w, d, h, c }) {
  const X = x + w, Y = y + d, Z = z + h
  return (
    <>
      <polygon points={pts([x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z])} fill={c[1]} />
      <polygon points={pts([X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z])} fill={c[2]} />
      <polygon points={pts([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z])} fill={c[0]} />
    </>
  )
}
const WOOD = ['#d9a066', '#a86f3d', '#8c5830']
const DARK = ['#b07a48', '#80522b', '#6a4222']
const STONE = ['#c9d1da', '#929eac', '#7a8695']
const SOIL = ['#8a5f3e', '#6d482c', '#5a3a23']

const Shadow = ({ r = 24 }) => { const [cx, cy] = at(0.5, 0.5); return <ellipse cx={cx} cy={cy} rx={r} ry={r / 2} fill="#38591f" opacity=".3" stroke="none" /> }
const Star = ({ x, y, r, fill = '#ffe07a' }) => (
  <path d={`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}Z`} fill={fill} />
)
const Flower = ({ x, y, z = 6, c }) => {
  const [a, b] = at(x, y, z)
  return <><path d={`M${a} ${b}v-8`} stroke="#3f8f4e" strokeWidth="2" /><circle cx={a} cy={b - 10} r="4.5" fill={c} /><circle cx={a} cy={b - 10} r="1.7" fill="#fff3b0" /></>
}

const DRAW = {
  campfire: () => (
    <><Shadow r={25} />
      {[[-20, 0], [-14, 7], [0, 10], [14, 7], [20, 0], [-14, -7], [0, -10], [14, -7]].sort((a, b) => a[1] - b[1]).map(([a, b]) => <ellipse key={a + ',' + b} cx={a} cy={16 + b} rx="6" ry="4.5" fill={b > 0 ? '#aab4c0' : '#8996a5'} />)}
      <path d="M-13 19L12 10M13 19L-12 10" stroke="#7a4c28" strokeWidth="6" strokeLinecap="round" />
      <g className="flame"><path d="M0-24C10-10 14-4 12 6 10 16-10 16-12 6-14-4-5-8 0-24Z" fill="#f47c3c" /><path d="M1-10C7-2 8 2 7 7 5 14-6 14-7 7-8 1-2-1 1-10Z" fill="#ffd45e" /></g></>
  ),
  bench: () => (<><Shadow /><Box x={0.2} y={0.32} w={0.12} d={0.36} h={9} c={DARK} /><Box x={0.7} y={0.32} w={0.12} d={0.36} h={9} c={DARK} /><Box x={0.1} y={0.28} z={9} w={0.8} d={0.44} h={6} c={WOOD} /></>),
  table: () => (
    <><Shadow r={26} />
      {[[0.18, 0.18], [0.72, 0.18], [0.18, 0.72], [0.72, 0.72]].map(([x, y]) => <Box key={x + ',' + y} x={x} y={y} w={0.1} d={0.1} h={17} c={DARK} />)}
      <Box x={0.08} y={0.08} z={17} w={0.84} d={0.84} h={4} c={WOOD} />
      <ellipse cx="0" cy="-7" rx="9" ry="4.5" fill="#fff" /><ellipse cx="0" cy="-9" rx="6" ry="3.4" fill="#e5735c" /></>
  ),
  fence: () => (<><Box x={0.05} y={0.44} z={7} w={0.9} d={0.08} h={4} c={WOOD} /><Box x={0.05} y={0.44} z={16} w={0.9} d={0.08} h={4} c={WOOD} />{[0.05, 0.44, 0.83].map((x) => <Box key={x} x={x} y={0.42} w={0.12} d={0.12} h={25} c={['#f0c088', '#b97e49', '#9b6637']} />)}</>),
  flowerbed: () => (<><Box x={0.06} y={0.06} w={0.88} d={0.88} h={6} c={SOIL} />{[[0.25, 0.25, '#ff8fa8'], [0.7, 0.22, '#ffd45e'], [0.48, 0.5, '#fff'], [0.24, 0.74, '#b48cf2'], [0.75, 0.72, '#ff8fa8']].map(([x, y, c]) => <Flower key={x} x={x} y={y} c={c} />)}</>),
  tree: () => (<><Shadow r={27} /><path d="M-5 17L-3-14H4L6 17Q0 21-5 17Z" fill="#8c5830" /><circle cx="-13" cy="-19" r="16" fill="#3f8f5c" /><circle cx="14" cy="-17" r="16" fill="#37814f" /><circle cx="0" cy="-34" r="20" fill="#56ad6d" /><circle cx="-6" cy="-40" r="9" fill="#78c987" /></>),
  shelf: () => (
    <><Shadow /><Box x={0.12} y={0.3} w={0.76} d={0.4} h={50} c={WOOD} />
      {[7, 21, 35].map((z, row) => <g key={z}><polygon points={pts([0.18, 0.7, z], [0.82, 0.7, z], [0.82, 0.7, z + 11], [0.18, 0.7, z + 11])} fill="#5f3a1e" />
        {['#e2695f', '#6c8fe0', '#ffd45e', '#4fae86', '#b87fd1'].map((c, i) => <polygon key={c} points={pts([0.2 + i * 0.12, 0.7, z], [0.3 + i * 0.12, 0.7, z], [0.3 + i * 0.12, 0.7, z + 8 + ((i + row) % 3)], [0.2 + i * 0.12, 0.7, z + 8 + ((i + row) % 3)])} fill={c} />)}</g>)}</>
  ),
  lamp: () => (<><Shadow r={14} /><circle cx="0" cy="-36" r="30" fill="#ffe07a" className="glow" /><Box x={0.38} y={0.38} w={0.24} d={0.24} h={5} c={STONE} /><path d="M0 12V-26" stroke="#4c5b72" strokeWidth="5" strokeLinecap="round" /><Star x={0} y={-37} r={15} /></>),
  well: () => (
    <><Shadow r={30} /><path d="M-24 11v9a24 12 0 0 0 48 0v-9Z" fill="#8a96a5" /><path d="M-24 15a24 12 0 0 0 48 0M-10 21v9M8 22v9" stroke="#75818f" strokeWidth="2" fill="none" /><ellipse cx="0" cy="8" rx="24" ry="12" fill="#c9d1da" /><ellipse cx="0" cy="8" rx="17" ry="8" fill="#3d7fb5" />
      <path d="M-21 8V-30M21 8V-30" stroke="#80522b" strokeWidth="5" /><path d="M-30-26L0-52 30-26Z" fill="#d9664f" /><path d="M0-52L30-26H8Z" fill="#b94f3b" /><path d="M0-28V-10" stroke="#e8d9b5" strokeWidth="2" /><path d="M-6-10H6L4 0H-4Z" fill="#a86f3d" /></>
  ),
  tent: () => {
    const [ax, ay] = at(1, 0.15, 62), [bx, by] = at(1, 1.85, 62)
    const p = (x, y) => at(x, y).join(' ')
    return (
      <><polygon points={pts([0.05, 0.05], [1.95, 0.05], [1.95, 1.95], [0.05, 1.95])} fill="#1d3b2a" opacity=".2" />
        <path d={`M${p(0.1, 0.15)}L${ax} ${ay}L${bx} ${by}L${p(0.1, 1.85)}Z`} fill="#f7d9a0" />
        <path d={`M${p(1.9, 0.15)}L${ax} ${ay}L${bx} ${by}L${p(1.9, 1.85)}Z`} fill="#d98a4e" />
        <path d={`M${p(0.1, 1.85)}L${bx} ${by}L${p(1.9, 1.85)}Z`} fill="#f2b56b" />
        <path d={`M${p(0.65, 1.85)}L${bx} ${by + 14}L${p(1.35, 1.85)}Z`} fill="#5b3a2a" />
        <path d={`M${bx} ${by}v-14l13 5-13 5`} fill="#e2695f" stroke="#80522b" strokeWidth="2" /></>
    )
  },
}
Object.assign(DRAW, {
  telescope: () => (<><Shadow r={24} /><path d="M0-14L-17 22M0-14L17 22M0-14V26" stroke="#80522b" strokeWidth="5" strokeLinecap="round" /><path d="M-22 0L20-34" stroke="#2f4b7c" strokeWidth="17" /><path d="M12-28L24-37" stroke="#ffc94d" strokeWidth="21" /><path d="M-26 3L-18-3" stroke="#ffc94d" strokeWidth="10" /><Star x={-14} y={-36} r={7} /></>),
  windmill: () => (
    <><Shadow r={28} /><path d="M-19 14L-11-38H11L19 14Q0 25-19 14Z" fill="#f3e6cf" /><path d="M4 20L3-38H11L19 14Q13 19 4 20Z" fill="#d9c5a3" /><path d="M-15-36L0-56 15-36Q0-29-15-36Z" fill="#d9664f" /><path d="M-6 19V6a6 6 0 0 1 12 0v13Z" fill="#80522b" />
      <g transform="translate(0 -30)"><g className="spin">{[['#6c8fe0', 0], ['#ffc94d', 90], ['#e2695f', 180], ['#4fae86', 270]].map(([c, r]) => <path key={r} transform={`rotate(${r})`} d="M0 0V-27Q15-22 0 0Z" fill={c} />)}<circle r="4" fill="#fff" /></g></g></>
  ),
})
// 이미지 가구: 파일, 지도에서의 너비, 높이
const PICTURES = {
  tent: ['tent', 134, 110],
  table: ['table', 128, 79.8],
  flowerbed: ['flower_box', 62, 59.8],
  lamp: ['lantern', 60, 91.8],
}
for (const [key, [file, width, height]] of Object.entries(PICTURES)) {
  const bottom = key === 'tent' || key === 'table' ? 63 : 31
  DRAW[key] = () => <image href={`/images/${file}.png`} {...{ x: -width / 2, y: bottom - height, width, height }} />
}
// 코드로 그린 가구에도 이미지 가구처럼 갈색 외곽선을 두른다
export const Furniture = ({ id }) => DRAW[id] ? <g stroke="#5b3a22" strokeWidth="1.7" strokeLinejoin="round">{DRAW[id]()}</g> : null

// 공방과 가방에서 보여주는 작은 그림
export const Thumb = ({ id, w }) => (
  <svg viewBox={w === 2 ? '-68 -36 136 108' : '-38 -56 76 96'} className="thumb" aria-hidden="true"><Furniture id={id} /></svg>
)

// 마을에 놓인 가구. 부모가 하단 중앙을 기준으로 맞춘다
export const PlacedFurniture = ({ id }) => {
  const pic = PICTURES[id]
  if (pic) return <><img src={`/images/${pic[0]}.png`} alt="" draggable="false" style={{ width: pic[1], height: pic[2] }} />{id === 'lamp' && <i className="shine" />}</>
  return <svg viewBox="-38 -56 76 88" width="76" height="88" aria-hidden="true"><Furniture id={id} /></svg>
}
