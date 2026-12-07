import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './design-system/styles/tokens.css'
import './design-system/styles/base.css'
import './modules/auth/configure'

import { App } from './app/app'

const root = document.getElementById('root')
if (!root) throw new Error('The application root is missing.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
