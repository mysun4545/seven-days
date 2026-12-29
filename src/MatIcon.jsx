const PICTURES = { wood: '/images/branch.png', stone: '/images/pebble.png' }
const DRAWN = {
  leaf: <><path d="M12 54C8 26 26 8 56 8 58 38 40 58 12 54Z" fill="#8ccb55" stroke="#4b7d34" strokeWidth="4" strokeLinejoin="round" /><path d="M14 52Q30 32 46 19M27 38l-2-12M35 30l12 1" stroke="#4b7d34" strokeWidth="3" fill="none" strokeLinecap="round" /></>,
  flower: <><g fill="#fff6e4" stroke="#8a6a3a" strokeWidth="3.5">{[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cx="32" cy="16" rx="9" ry="12" transform={`rotate(${r} 32 32)`} />)}</g><circle cx="32" cy="32" r="9" fill="#ffc94d" stroke="#8a6a3a" strokeWidth="3.5" /></>,
  star: <><path d="M32 6L40 24 59 26 45 39 49 58 32 48 15 58 19 39 5 26 24 24Z" fill="#ffd95e" stroke="#a8761c" strokeWidth="4" strokeLinejoin="round" /><path d="M22 29l6-1 3-7" stroke="#fff6cf" strokeWidth="4" fill="none" strokeLinecap="round" /></>,
}
// 재료 아이콘: 나뭇가지와 조약돌은 이미지, 나머지는 그림
export default function MatIcon({ id }) {
  return !PICTURES[id] ? <svg className="mat" viewBox="0 0 64 64" aria-hidden="true">{DRAWN[id]}</svg> : <img className="mat" src={PICTURES[id]} alt="" />
}
