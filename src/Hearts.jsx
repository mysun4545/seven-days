export default function Hearts({ bond }) {
  return <p className="hearts"><span aria-hidden="true">{'♥'.repeat(bond.level + 1)}<i>{'♥'.repeat(3 - bond.level)}</i></span> {bond.name}{bond.next && <small> {bond.points}/{bond.next}</small>}</p>
}
