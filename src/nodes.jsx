// 채집물: 그림, 이름, 도구, 지도에서의 크기
const PICKAXE = <><path d="M5 27L20 11" stroke="#6b4526" strokeWidth="4.5" strokeLinecap="round" /><path d="M9 6Q22 3 27 21 20 11 8 10Z" fill="#c3ccd2" stroke="#43291a" strokeWidth="2" strokeLinejoin="round" /></>
const AXE = <><path d="M6 27L21 7" stroke="#6b4526" strokeWidth="4.5" strokeLinecap="round" /><path d="M15 6Q24-1 29 8 27 17 19 18Z" fill="#c3ccd2" stroke="#43291a" strokeWidth="2" strokeLinejoin="round" /></>
const HAND = <path d="M8 17V10a2.3 2.3 0 0 1 4.6 0V6a2.3 2.3 0 0 1 4.6 0v4a2.3 2.3 0 0 1 4.6 1v3a2.2 2.2 0 0 1 4.2 1c0 8-3 13-10 13-6 0-8-5-11-10a2.2 2.2 0 0 1 3-3Z" fill="#ffe2c2" stroke="#43291a" strokeWidth="2" strokeLinejoin="round" />

export const NODES = {
  rock: { name: '일반 광석', tool: PICKAXE, verb: '캐기', width: 118, height: 80, chips: ['#8b9298', '#c6cdd1', '#ffe27a'] },
  tree: { name: '사과나무', tool: AXE, verb: '흔들기', width: 128, height: 161, chips: ['#6da63c', '#97cf58', '#8a5a35'] },
  bush: { name: '꽃덤불', tool: HAND, verb: '따기', width: 98, height: 75, chips: ['#ff9db5', '#ffd95e', '#6da63c'] },
  log: { name: '이끼 통나무', tool: AXE, verb: '패기', width: 116, height: 73.5, chips: ['#a86f3d', '#d9a066', '#6da63c'] },
}
export const Tool = ({ id }) => <svg viewBox="0 0 32 32" aria-hidden="true">{NODES[id].tool}</svg>

// 사방으로 튀는 파편
export const Chips = ({ id }) => (
  <span className="chips" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => {
    const angle = -Math.PI * (0.08 + 0.84 * ((i * 5) % 12) / 11), far = 30 + ((i * 7) % 5) * 9
    return <i key={i} style={{ '--x': `${Math.cos(angle) * far}px`, '--y': `${Math.sin(angle) * far}px`, background: NODES[id].chips[i % 3], animationDelay: `${(i % 4) * 0.36 + 0.16}s` }} />
  })}</span>
)

// 마을 땅 바로 바깥 풀밭의 자리. 땅을 넓히면 함께 물러난다
export const nodeSpots = (size) => [
  { id: 'rock', x: size + 2, y: 1 },
  { id: 'tree', x: 1, y: size + 2 },
  { id: 'bush', x: size + 1, y: Math.round(size * 0.72) },
  { id: 'log', x: Math.round(size * 0.72), y: size + 1 },
]
