import { useEffect, useSyncExternalStore } from 'react'
import { AiRadar } from './AiRadar'
import { Findings } from './Findings'
import { Infrastructure } from './Infrastructure'
import { Summary } from './Summary'
import { Technical } from './Technical'
import { Tests } from './Tests'

const pages = [
  { path: 'summary', name: 'Summary', title: 'AI Radar: summary', Page: Summary },
  { path: 'findings', name: 'Findings', title: 'AI Radar: findings', Page: Findings },
  { path: 'tests', name: 'Our tests', title: 'AI Radar: our tests', Page: Tests },
  { path: '', name: 'Proposal', title: 'AI Radar', Page: AiRadar },
  { path: 'technical', name: 'Technical', title: 'AI Radar: how we build it', Page: Technical },
  { path: 'infrastructure', name: 'Infrastructure', title: 'AI Radar: infrastructure', Page: Infrastructure },
]

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function App() {
  const path = useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#\/?/, ''))
  const current = pages.find((page) => page.path === path) ?? pages.find((page) => page.path === '')!

  useEffect(() => {
    document.title = current.title
    window.scrollTo(0, 0)
  }, [current])

  return (
    <>
      <nav aria-label="Pages">
        {pages.map((page) => (
          <a key={page.path} href={`#/${page.path}`} aria-current={page === current ? 'page' : undefined}>{page.name}</a>
        ))}
      </nav>
      <current.Page />
    </>
  )
}
