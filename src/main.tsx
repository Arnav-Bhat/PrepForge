import { createRoot } from 'react-dom/client'
import './style.css'
import './layout.css'
import App from './App'
import { BrowserRouter, HashRouter } from 'react-router-dom'
const native = location.hostname === 'tauri.localhost' || location.protocol === 'tauri:'
const Router = native ? HashRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(
  <Router>
    <App />
  </Router>,
)
if (!native && import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js')
