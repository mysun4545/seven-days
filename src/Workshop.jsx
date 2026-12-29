import { Thumb } from './Furniture.jsx'
import SceneBg from './SceneBg.jsx'
import Mats, { Cost, enough } from './Mats.jsx'

export default function Workshop({ state, busy, onCraft }) {
  const { furniture, materials } = state.catalog
  return (
    <main className="page workshop">
      <SceneBg src="/images/workshop_bg.png" />
      <div className="stick"><h1>공방</h1><p className="sub">재료로 가구를 만들어 마을에 놓아보세요.</p><Mats mats={state.mats} catalog={materials} /></div>
      <div className="recipes">
        {Object.entries(furniture).filter(([, f]) => f.cost).map(([key, f]) => {
          const ok = enough(f.cost, state.mats)
          return (
            <article key={key}>
              <Thumb id={key} w={f.w} />
              <div>
                <h2>{f.name}</h2>
                <p className="sub">꾸밈 +{f.point} · {f.w}x{f.d}칸 · {state.furn[key] || 0}개 있음</p>
                <Cost cost={f.cost} mats={state.mats} catalog={materials} />
              </div>
              <button className="small" aria-label={`${f.name} 만들기`} disabled={busy || !ok} onClick={() => onCraft(key)}>{ok ? '만들기' : '부족'}</button>
            </article>
          )
        })}
      </div>
    </main>
  )
}
