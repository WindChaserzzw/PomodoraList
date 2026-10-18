import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/inter-tight/index.css'
import './styles/tokens.css'
import './styles/global.css'
import { AppProviders } from './providers/AppProviders'
import { AppRouter } from './router'

const platform = navigator.userAgent.includes('Mac')
  ? 'darwin'
  : navigator.userAgent.includes('Windows')
    ? 'win32'
    : 'linux'

document.documentElement.dataset.platform = platform

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('找不到应用挂载节点')
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <AppRouter />
    </AppProviders>
  </StrictMode>,
)
