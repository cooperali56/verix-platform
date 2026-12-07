import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Placeholder } from './app/placeholder'

const root = document.getElementById('root')
if (!root) throw new Error('The application root is missing.')

createRoot(root).render(
  <StrictMode>
    <Placeholder />
  </StrictMode>,
)
