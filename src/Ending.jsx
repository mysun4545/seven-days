import Avatar from './Avatar.jsx'
import { ENDING_ICON, josa, TYPE_NAME } from './gameText.js'

export default function Ending({ result, character, onDone }) {
  const { ending, rewards, unlocked } = result
  return (
    <main className="ending sky night">
      <div className="hills" />
      <p className="sub">일곱 날이 지나고, {josa(character.name, '은', '는')}</p>
      <h1><span aria-hidden="true">{ENDING_ICON[ending.key]}</span> {ending.name}</h1>
      <div className="ending-hero"><Avatar character={character} face="happy" /></div>
      <p className="story">{ending.story}</p>
      {rewards.length > 0 && (
        <ul className="rewards">{rewards.map((r) => <li key={r.type + r.key}><small>{TYPE_NAME[r.type]}</small>{r.name}</li>)}</ul>
      )}
      {unlocked && (
        <div className="unlocked"><Avatar character={unlocked} /><p>새 친구 {josa(unlocked.name, '을', '를')} 만났어요!</p></div>
      )}
      <button className="primary" onClick={onDone}>새로운 여정으로</button>
    </main>
  )
}
