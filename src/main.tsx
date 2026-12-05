import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import 'glisse/styles.css'
import App from './App'
import { applyTheme, getThemeMode } from './lib/theme'
import './styles/global.css'
import './styles/ui.css'
import './styles/code.css'
import './components/appshell.css'

applyTheme(getThemeMode(), false)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
