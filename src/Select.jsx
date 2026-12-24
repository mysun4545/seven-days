import { useState } from 'react'
import Avatar from './Avatar.jsx'
import { josa } from './gameText.js'

export default function Select({ state, busy, onStart, onNickname, onLogout }) {
  const [picked, setPicked] = useState(state.characters.find((c) => !c.locked)?.charId)
  const [name, setName] = useState(null)
  const chosen = state.characters.find((c) => c.charId === picked)
  const { nickname, streak, clears } = state.user

  const save = async (e) => {
    e.preventDefault()
    if (await onNickname(name)) setName(null)
  }

  return (
    <main className="page">
      <header className="hello">
        {name === null ? (
          <p><b>{nickname}</b>님, 어서 오세요 <button className="link" onClick={() => setName(nickname)}>닉네임 바꾸기</button></p>
        ) : (
          <form className="row" onSubmit={save}>
            <input aria-label="닉네임" value={name} minLength={2} maxLength={12} required autoFocus onChange={(e) => setName(e.target.value)} />
            <button className="small" disabled={busy}>저장</button>
            <button type="button" className="link" onClick={() => setName(null)}>취소</button>
          </form>
        )}
        <p className="sub">{streak}일 연속 접속 · 엔딩 {clears}번 <button className="link" disabled={busy} onClick={onLogout}>로그아웃</button></p>
      </header>
      <h2>누구와 떠날까요?</h2>
      <div className="cast">
        {state.characters.map((c) => (
          <button key={c.charId} className="cast-card" disabled={c.locked} aria-pressed={c.charId === picked} onClick={() => setPicked(c.charId)}>
            <Avatar character={c} locked={c.locked} />
            <span>{c.name}</span>
          </button>
        ))}
      </div>
      {state.characters.some((c) => c.locked) && <p className="sub">엔딩을 볼 때마다 새 친구가 한 명씩 찾아와요.</p>}
      {chosen && (
        <section className="intro">
          <p>{chosen.personality}</p>
          <blockquote>“{chosen.greeting}”</blockquote>
          <button className="primary" disabled={busy} onClick={() => onStart(chosen.charId)}>
            {busy ? '짐을 싸는 중...' : `${josa(chosen.name, '과', '와')} 떠나기`}
          </button>
        </section>
      )}
    </main>
  )
}
