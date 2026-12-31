import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

const ApiDocs = lazy(() => import('./ApiDocs.jsx'))

// 주소 끝에 #api 를 붙이면 게임 대신 API 문서를 보여준다
function Root() {
  const [docs, setDocs] = useState(location.hash === '#api')
  useEffect(() => {
    const change = () => { setDocs(location.hash === '#api'); scrollTo(0, 0) }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return docs ? <Suspense fallback={null}><ApiDocs /></Suspense> : <App />
}

createRoot(document.getElementById('root')).render(<Root />)
