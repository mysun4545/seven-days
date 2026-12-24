import { useState } from 'react'

const COLORS = ['#6c8fe0', '#e2695f', '#4fae86', '#b87fd1', '#e39a3c', '#4aa7b8']
const colorOf = (id) => COLORS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length]

// 이미지가 있으면 이미지를, 없으면 임시 캐릭터를 보여준다
export default function Avatar({ character, face = 'basic', locked }) {
  const images = character.images || {}
  const file = images[face] || images.basic
  const src = file ? (/^https?:/.test(file) ? file : `/characters/${file}`) : ''
  const [broken, setBroken] = useState('')
  if (src && broken !== src && !locked) {
    return <img className="avatar" src={src} alt={character.name} onError={() => setBroken(src)} />
  }
  const color = locked ? '#8d9bb0' : colorOf(character.charId)
  return (
    <svg className="avatar" viewBox="0 0 120 140" role="img" aria-label={locked ? '잠긴 캐릭터' : character.name}>
      <path d="M60 8C88 8 104 34 104 72c0 34-10 60-44 60S16 106 16 72C16 34 32 8 60 8Z" fill={color} />
      <path d="M60 8c-6-6-2-9 6-7-4 2-3 5-6 7Z" fill={color} />
      <ellipse cx="60" cy="66" rx="32" ry="29" fill={locked ? '#a5b1c3' : '#fff3e2'} />
      {locked ? <text x="60" y="78" textAnchor="middle" fontSize="34" fontWeight="700" fill="#5e6c82">?</text> : (
        <g stroke="#33291f" strokeWidth="3.5" strokeLinecap="round" fill="none">
          {face === 'happy' && <path d="M42 65q5-7 10 0M68 65q5-7 10 0M52 76q8 9 16 0" />}
          {face === 'tired' && <path d="M42 64h10M68 64h10M54 80q6-5 12 0" />}
          {face === 'basic' && <path d="M47 62v5M73 62v5M54 77q6 4 12 0" />}
          <g stroke="none" fill="#f2a08f" opacity=".7"><circle cx="38" cy="74" r="4.5" /><circle cx="82" cy="74" r="4.5" /></g>
        </g>
      )}
      <path d="M36 99q24 13 48 0l-4 11q-20 9-40 0Z" fill="#ffc94d" opacity={locked ? 0 : 1} />
    </svg>
  )
}
