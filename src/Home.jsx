import { useState } from 'react'
import Village, { cells } from './Village.jsx'
import { Thumb } from './Furniture.jsx'
import Mats, { Cost, enough } from './Mats.jsx'
import Modal from './Modal.jsx'
import { josa } from './gameText.js'

export default function Home({ state, bubble, busy, onSave, onExpand, onResident, onNickname, onLogout, onDex, onPlace, onGather }) {
  const { village, user, furn, mats, residents } = state
  const catalog = state.catalog.furniture
  const [draft, setDraft] = useState(null) // 꾸미는 중인 배치 (저장 전)
  const [picked, setPicked] = useState(null) // 눌러서 고른 가구
  const [holding, setHolding] = useState(null) // 가방에서 꺼낸 가구
  const [tip, setTip] = useState('')
  const [menu, setMenu] = useState('')
  const [name, setName] = useState(user.nickname)

  const next = residents.find((r) => !r.here)
  const left = (key) => (furn[key] || 0) - draft.filter((it) => it.key === key).length
  const fits = (it, others) => {
    const f = catalog[it.key], used = new Set(others.flatMap((o) => cells(o, catalog)))
    return it.x + f.w <= village.size && it.y + f.d <= village.size && !cells(it, catalog).some((c) => used.has(c))
  }
  const open = () => { setDraft(village.layout); setPicked(null); setHolding(null); setTip('') }
  const close = () => { setDraft(null); setPicked(null); setHolding(null) }

  const tapTile = (x, y) => {
    const key = holding ?? draft[picked]?.key
    if (!key) return setTip('아래에서 가구를 고르거나, 놓인 가구를 눌러주세요.')
    // 큰 가구는 가장자리에서도 놓이도록 안쪽으로 당긴다
    const it = { key, x: Math.min(x, village.size - catalog[key].w), y: Math.min(y, village.size - catalog[key].d) }
    const others = holding ? draft : draft.filter((_, i) => i !== picked)
    if (!fits(it, others)) return setTip('거기는 자리가 모자라요.')
    setTip('')
    if (holding) {
      setDraft([...draft, it])
      if (left(key) <= 1) setHolding(null)
    } else setDraft(draft.map((o, i) => (i === picked ? it : o)))
  }

  const bag = Object.keys(catalog).filter((key) => furn[key])

  return (
    <main className="home">
      <header className="top">
        <div className="who"><b className="town">{user.nickname}의 마을</b><span>꾸밈 {village.comfort}점 · 기운 {state.energy.now}/{state.energy.max}</span></div>
        <div className="pills"><button className="pill" onClick={onDex}>도감</button>
        <button className="pill" onClick={() => { setName(user.nickname); setMenu('settings') }}>설정</button></div>
      </header>
      {!draft && next && <p className="goal">새 주민까지: <b>{next.hint}</b></p>}
      {draft && <p className="goal" role="status">{tip || (holding ? `${josa(catalog[holding].name, "을", "를")} 놓을 칸을 눌러주세요` : picked != null ? '옮길 칸을 누르거나 가방에 넣어주세요' : '가구를 골라 마을을 꾸며보세요')}</p>}

      <Village size={village.size} layout={draft || village.layout} catalog={catalog} residents={residents.filter((r) => r.here)} bubble={bubble}
        editing={!!draft} picked={picked} holding={holding} onTile={tapTile} onItem={(i) => { setPicked(i === picked ? null : i); setTip('') }} onResident={onResident} onPlace={onPlace} onGather={onGather} energy={state.energy} busy={busy} />

      <section className="dock">
        {!draft ? (
          <>
            <Mats mats={mats} catalog={state.catalog.materials} />
            <div className="row">
              <button className="ghost" disabled={busy || !village.expandCost} onClick={() => setMenu('land')}>{village.expandCost ? '땅 넓히기' : '땅 최대'}</button>
              <button className="primary" disabled={busy} onClick={open}>꾸미기</button>
            </div>
          </>
        ) : (
          <>
            <div className="bag" role="group" aria-label="가방">
              {bag.map((key) => (
                <button key={key} aria-pressed={holding === key} disabled={!left(key)} onClick={() => { setHolding(holding === key ? null : key); setPicked(null); setTip('') }}>
                  <Thumb id={key} w={catalog[key].w} /><small>{catalog[key].name}</small><b>{left(key)}</b>
                </button>
              ))}
            </div>
            <div className="row">
              {picked != null
                ? <button className="ghost" onClick={() => { setDraft(draft.filter((_, i) => i !== picked)); setPicked(null) }}>가방에 넣기</button>
                : <button className="ghost" disabled={busy} onClick={close}>취소</button>}
              <button className="primary" disabled={busy} onClick={async () => { if (await onSave(draft)) close() }}>{busy ? '저장하는 중...' : '다 꾸몄어요'}</button>
            </div>
          </>
        )}
      </section>

      {menu === 'land' && (
        <Modal title="땅을 넓힐까요?" onClose={() => setMenu('')}>
          <p>더 많은 가구와 주민이 들어올 수 있어요.</p>
          <Cost cost={village.expandCost} mats={mats} catalog={state.catalog.materials} />
          <div className="row">
            <button className="ghost" onClick={() => setMenu('')}>나중에</button>
            <button className="primary" disabled={busy || !enough(village.expandCost, mats)} onClick={async () => { await onExpand(); setMenu('') }}>{enough(village.expandCost, mats) ? '넓히기' : '재료 부족'}</button>
          </div>
        </Modal>
      )}
      {menu === 'settings' && (
        <Modal title="설정" onClose={() => setMenu('')}>
          <form onSubmit={async (e) => { e.preventDefault(); if (await onNickname(name)) setMenu('') }}>
            <label htmlFor="nick">닉네임</label>
            <div className="row nick"><input id="nick" value={name} minLength={2} maxLength={12} required onChange={(e) => setName(e.target.value)} /><button className="small" disabled={busy}>저장</button></div>
          </form>
          <div className="row"><button className="ghost" onClick={onLogout}>로그아웃</button><button className="primary" onClick={() => setMenu('')}>닫기</button></div>
          <a className="link" href="#api">API 문서 보기</a>
          <p className="credit">비상업적 학습용 팬 창작이며, 일부 캐릭터의 권리는 원작사에 있습니다.</p>
        </Modal>
      )}
    </main>
  )
}
