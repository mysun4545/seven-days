import { useEffect, useRef, useState } from 'react'
import { call, hasServer, hasToken, ping } from './api.js'
import { ERRORS, GROUPS, SHEETS } from './apiList.js'
import './api.css'

const KIND = { read: '조회', write: '변경', ai: 'AI' }
const show = (v) => v === null || v === undefined || v === '' ? '없음' : v === true ? '예' : v === false ? '아니오' : String(v)
const isList = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))

// 받은 데이터를 표로 풀어서 보여준다
function Data({ value }) {
  if (value === null || typeof value !== 'object') return <>{show(value)}</>
  if (Array.isArray(value) && !value.length) return <i>비어 있음</i>
  if (isList(value)) {
    const cols = [...new Set(value.flatMap(Object.keys))]
    return <table className="rows"><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{value.map((row, i) => <tr key={i}>{cols.map((c) => <td key={c}>{c in row ? <Data value={row[c]} /> : ''}</td>)}</tr>)}</tbody></table>
  }
  if (Array.isArray(value)) return <>{value.map(show).join(', ')}</>
  const keys = Object.keys(value)
  if (!keys.length) return <i>비어 있음</i>
  return <table className="fields"><tbody>{keys.map((k) => <tr key={k}><th>{k}</th><td><Data value={value[k]} /></td></tr>)}</tbody></table>
}

function Field({ id, type, value, onChange, state, neighbors }) {
  const pick = (list, empty) => list?.length
    ? <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{list.map(([v, name]) => <option key={v} value={v}>{name} ({v})</option>)}</select>
    : <p className="none">{empty}</p>
  if (Array.isArray(type)) return pick(type)
  if (type === 'resident') return pick(options(type, state, neighbors), '로그인하면 우리 마을 주민 중에서 고를 수 있어요.')
  if (type === 'neighbor') return pick(options(type, state, neighbors), hasToken() ? '이웃 목록을 불러오는 중...' : '로그인하면 이웃 마을 중에서 고를 수 있어요.')
  if (type === 'craft' || type === 'mat') return pick(options(type, state, neighbors), '로그인하면 목록에서 고를 수 있어요.')
  if (type === 'layout') return <textarea id={id} rows={5} spellCheck="false" value={value} onChange={(e) => onChange(e.target.value)} />
  return <input id={id} type={type === 'number' ? 'number' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} />
}
function options(type, state, neighbors) {
  if (Array.isArray(type)) return type
  if (type === 'resident') return state?.residents.filter((r) => r.here).map((r) => [r.charId, r.name])
  if (type === 'neighbor') return neighbors?.filter((n) => !n.me).map((n) => [n.code, n.nickname])
  if (type === 'mat') return state && Object.entries(state.catalog.materials).map(([k, m]) => [k, m.name])
  if (type === 'craft') return state && Object.entries(state.catalog.furniture).filter(([, f]) => f.cost).map(([k, f]) => [k, f.name])
}

function Operation({ op, state, neighbors, needNeighbors, onState }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState({})
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)
  const [json, setJson] = useState(false)
  const method = op.method || 'POST'
  const locked = !op.open && !hasToken()

  const valueOf = ([name, , type]) => typed[name] ?? (type === 'layout' ? JSON.stringify(state?.village.layout || [])
    : type === 'number' ? '1' : name === 'message' ? '안녕! 오늘 기분 어때?' : name === 'nickname' ? state?.user.nickname || '' : options(type, state, neighbors)?.[0]?.[0] ?? '')
  const params = () => Object.fromEntries(op.params.map((p) => [p[0], p[2] === 'layout' ? JSON.parse(valueOf(p)) : p[2] === 'number' ? Number(valueOf(p)) : valueOf(p)]))
  const missing = op.params.some((p) => valueOf(p) === '')

  const run = async () => {
    let body
    try { body = params() } catch { return setResult({ code: 'BAD_JSON', message: 'layout은 JSON 형식으로 적어주세요.' }) }
    setSending(true)
    const from = performance.now()
    const request = method === 'GET' ? null : { ...body, action: op.action, token: '(내 출입증, 가려짐)' }
    try {
      const data = op.action === 'ping' ? await ping() : await call(op.action, body)
      setResult({ ok: true, data, request, ms: Math.round(performance.now() - from) })
      if (op.action === 'state' || data.events) onState(data.events ? data.state : data)
    } catch (e) { setResult({ code: e.code || 'ERROR', message: e.message, request, ms: Math.round(performance.now() - from) }) }
    setSending(false)
  }
  const toggle = () => { setOpen(!open); if (!open && op.params.some((p) => p[2] === 'neighbor')) needNeighbors() }

  return (
    <article className={`op ${op.kind}`}>
      <button className="op-head" aria-expanded={open} onClick={toggle}>
        <b className="method">{method}</b><code>{op.action}</code><span>{op.name}</span><em>{KIND[op.kind]}</em>
        <svg viewBox="0 0 20 20" aria-hidden="true">{op.open ? null : <path d="M5 9h10v7H5ZM7 9V6a3 3 0 0 1 6 0v3" />}</svg>
      </button>
      {open && (
        <div className="op-body">
          <h4>보내는 값</h4>
          {op.params.length ? op.params.map(([name, about, type]) => (
            <div className="param" key={name}><label htmlFor={`${op.action}-${name}`}><code>{name}</code><small>{about}</small></label>
              {op.manual ? <p className="none">구글이 자동으로 보내줘요.</p> : <Field id={`${op.action}-${name}`} type={type} value={valueOf([name, about, type])} state={state} neighbors={neighbors} onChange={(v) => setTyped({ ...typed, [name]: v })} />}</div>
          )) : <p className="none">없어요. 바로 실행할 수 있어요.</p>}
          <h4>받는 값</h4>
          <dl>{op.out.map(([name, about]) => <div key={name}><dt><code>{name}</code></dt><dd>{about}</dd></div>)}</dl>

          {op.manual ? <p className="tip">{op.manual}</p> : (
            <>
              {op.kind !== 'read' && <p className="tip">실행하면 <b>진짜 내 마을이 바뀌어요.</b>{op.kind === 'ai' && ' 오늘 쓸 수 있는 AI 횟수도 줄어들 수 있어요.'}</p>}
              <button className="run" disabled={sending || locked || missing || !hasServer} onClick={run}>{sending ? '기다리는 중...' : locked ? '로그인하면 실행할 수 있어요' : '실행하기'}</button>
            </>
          )}
          {result && (
            <section className="result" aria-live="polite">
              <header><b className={result.ok ? 'good' : 'bad'}>{result.ok ? '성공' : `실패 ${result.code}`}</b>{result.ms !== undefined && <span>{(result.ms / 1000).toFixed(1)}초</span>}
                {result.ok && <div role="group" aria-label="보는 방법"><button aria-pressed={!json} onClick={() => setJson(false)}>표</button><button aria-pressed={json} onClick={() => setJson(true)}>JSON</button></div>}</header>
              {result.ok ? (json ? <pre>{JSON.stringify(result.data, null, 2)}</pre> : <div className="table"><Data value={result.data} /></div>) : <p>{result.message}</p>}
              {result.request && <details><summary>실제로 보낸 요청 보기</summary><pre>{JSON.stringify(result.request, null, 2)}</pre></details>}
            </section>
          )}
        </div>
      )}
    </article>
  )
}

export default function ApiDocs() {
  const [server, setServer] = useState(null)
  const [state, setState] = useState(null)
  const [neighbors, setNeighbors] = useState(null)
  const asked = useRef(false)
  useEffect(() => {
    if (!hasServer) return
    ping().then(setServer, () => setServer(false))
    if (hasToken()) call('state').then(setState, () => {})
  }, [])
  const needNeighbors = () => {
    if (asked.current || !hasToken()) return
    asked.current = true
    call('neighbors').then((d) => setNeighbors(d.list), () => { asked.current = false })
  }

  return (
    <div className="docs">
      <header className="docs-top">
        <a href="#" className="back">게임으로 돌아가기</a>
        <h1>Starnest API</h1>
        <p>스타네스트 서버가 할 수 있는 일을 한곳에 모았어요. 항목을 눌러 펼치고 <b>실행하기</b>를 누르면 진짜 데이터를 볼 수 있어요.</p>
        <ul>
          <li className={server ? 'on' : ''}>{!hasServer ? '서버 주소가 없어요' : server === null ? '서버 확인 중' : server ? `서버 켜짐, 버전 ${server.version}` : '서버에 연결하지 못했어요'}</li>
          <li className={state ? 'on' : ''}>{state ? `${state.user.nickname}님으로 로그인됨` : '로그인하지 않음'}</li>
        </ul>
      </header>
      <main>
        {GROUPS.map(([title, about, list]) => (
          <section key={title}><h2>{title}<small>{about}</small></h2>
            {list.map((op) => <Operation key={op.action} op={op} state={state} neighbors={neighbors} needNeighbors={needNeighbors} onState={setState} />)}</section>
        ))}
        <section><h2>데이터 구조<small>구글 시트 6개에 나눠 저장한다</small></h2>
          {SHEETS.map(([name, about, cols]) => (
            <details className="sheet" key={name}><summary><code>{name}</code><span>{about}</span></summary>
              <dl>{cols.map(([k, v]) => <div key={k}><dt><code>{k}</code></dt><dd>{v}</dd></div>)}</dl></details>
          ))}</section>
        <section><h2>오류 코드<small>실패하면 code와 message를 받는다</small></h2>
          <dl className="errors">{ERRORS.map(([k, v]) => <div key={k}><dt><code>{k}</code></dt><dd>{v}</dd></div>)}</dl></section>
        <p className="how">모든 요청은 Apps Script 주소 하나로 보내고, <code>action</code> 값으로 할 일을 구분해요. 다른 유저의 이메일과 유저 번호는 보내지 않아요.</p>
      </main>
    </div>
  )
}
