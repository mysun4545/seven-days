import { useState } from 'react'

// 화면 전체를 채우는 배경 그림. 파일이 없으면 아무것도 그리지 않아 기본 화면이 그대로 보인다
export default function SceneBg({ src, onReady }) {
  const [ready, setReady] = useState(false)
  return <img className="scene" src={src} alt="" hidden={!ready} onLoad={() => { setReady(true); onReady?.() }} onError={() => setReady(false)} />
}
