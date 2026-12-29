import MatIcon from './MatIcon.jsx'

export const enough = (cost, mats) => Object.entries(cost).every(([key, n]) => (mats[key] || 0) >= n)

export default function Mats({ mats, catalog }) {
  return (
    <ul className="mats" aria-label="가진 재료">
      {Object.keys(catalog).map((key) => <li key={key} title={catalog[key].name}><span aria-hidden="true"><MatIcon id={key} /></span><small>{catalog[key].name}</small><b>{mats[key] || 0}</b></li>)}
    </ul>
  )
}

export function Cost({ cost, mats, catalog }) {
  return (
    <ul className="cost">
      {Object.entries(cost).map(([key, n]) => (
        <li key={key} className={(mats[key] || 0) < n ? 'short' : ''}><span aria-hidden="true"><MatIcon id={key} /></span> {catalog[key].name} {mats[key] || 0}/{n}</li>
      ))}
    </ul>
  )
}
