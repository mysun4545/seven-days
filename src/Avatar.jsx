import { useState } from 'react'

const COLORS = ['#6c8fe0', '#e2695f', '#4fae86', '#b87fd1', '#e39a3c', '#4aa7b8']
const colorOf = (id) => COLORS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length]

// 표정 그림 찾기: 시트에 적힌 파일 -> /images/이름_표정.png -> 기본 표정 순서.
// 새 캐릭터도 arcana_happy.png처럼 이름만 맞춰 /images에 넣으면 표정이 자동으로 바뀐다
const FILE = { happy: 'happy', tired: 'tired', surprised: 'surprised', focus: 'focused', walk: 'walk', walk2: 'walk2', gather: 'gather' }
const missing = new Set() // 없는 파일은 다시 찾지 않는다
const pictures = (images, face) => {
  const list = [], basic = images.basic
  const add = (file) => { if (/^https?:/.test(file)) list.push(file); else list.push(`/images/${file.replace('_basic.', '_default.')}`, `/characters/${file}`) }
  if (images[face]) add(images[face])
  if (FILE[face] && /_basic\.png$/.test(basic || '')) list.push(`/images/${basic.replace('_basic.', `_${FILE[face]}.`)}`)
  if (basic) add(basic)
  return list
}

// 동작이 바뀔 때 깜빡이지 않게 그림을 미리 받아 둔다
const loaded = new Set()
const ready = new Set()
const poseFile = (character, face) => /_basic\.png$/.test(character.images?.basic || '') ? `/images/${character.images.basic.replace('_basic.', `_${FILE[face]}.`)}` : ''
// 두 번째 걷기 그림(이름_walk2.png)처럼 있어도 되고 없어도 되는 그림이 있는지
export const hasPose = (character, face) => ready.has(poseFile(character, face))
export const preload = (character) => ['walk', 'walk2', 'gather', 'happy'].forEach((face) => {
  const src = pictures(character.images || {}, face)[0]
  if (!src || loaded.has(src)) return
  loaded.add(src)
  const img = new Image()
  img.onload = () => ready.add(src)
  img.onerror = () => missing.add(src)
  img.src = src
})

// 이미지가 있으면 이미지를, 없으면 임시 캐릭터를 보여준다
export default function Avatar({ character, face = 'basic', locked }) {
  const [, refresh] = useState(0)
  const src = pictures(character.images || {}, face).find((f) => !missing.has(f))
  if (src && !locked) {
    return <img className="avatar" src={src} alt={character.name} draggable="false" onError={() => { missing.add(src); refresh((n) => n + 1) }} />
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
          {face === 'surprised' && <path d="M47 60v7M73 60v7M58 78a3 4 0 1 0 5 0a3 4 0 1 0-5 0" />}
          {face === 'focus' && <path d="M41 57l10 4M79 57l-10 4M47 66v3M73 66v3M55 79h10" />}
          <g stroke="none" fill="#f2a08f" opacity=".7"><circle cx="38" cy="74" r="4.5" /><circle cx="82" cy="74" r="4.5" /></g>
        </g>
      )}
      <path d="M36 99q24 13 48 0l-4 11q-20 9-40 0Z" fill="#ffc94d" opacity={locked ? 0 : 1} />
    </svg>
  )
}
