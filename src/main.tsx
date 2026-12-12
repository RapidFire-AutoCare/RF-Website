import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/bootProgress'
import './styles/tokens.css'
import './styles/app.css'
import './styles/site.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
