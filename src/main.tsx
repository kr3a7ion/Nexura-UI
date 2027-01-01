import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/index.css'

// The signing tablet (#sign) and the practice pad (#sign-pad) open without the app, so no booking or guest loads there.
const at = window.location.hash
const page = /^#sign(\/|$)/.test(at) ? import('./app/suite/signing/TabletPage').then(m => m.TabletPage)
  : at === '#sign-pad' ? import('./app/suite/signing/TabletPage').then(m => m.PracticePad)
  : import('./app/App').then(m => m.default)

void page.then(Page => ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>,
))
