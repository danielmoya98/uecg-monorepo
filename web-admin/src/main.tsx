import React from 'react'
import ReactDOM from 'react-dom/client'

import { App } from './app/app'

// Jost servida desde el propio proyecto: la plataforma corre en local y puede no tener internet.
import '@fontsource-variable/jost'
import './index.css'

ReactDOM.createRoot(
  document.getElementById('root')!,
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
