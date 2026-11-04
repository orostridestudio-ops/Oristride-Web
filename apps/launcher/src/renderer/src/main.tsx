import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './state/auth'
import { CatalogProvider } from './state/catalog'
import { InstallDialogProvider } from './state/installDialog'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <CatalogProvider>
          <InstallDialogProvider>
            <App />
          </InstallDialogProvider>
        </CatalogProvider>
      </AuthProvider>
    </HashRouter>
  </StrictMode>
)
