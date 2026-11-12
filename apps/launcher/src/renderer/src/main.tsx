import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { CatalogProvider } from './state/catalog'
import { InstallDialogProvider } from './state/installDialog'
import { ConfirmProvider } from './state/confirm'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <ConfirmProvider>
        <CatalogProvider>
          <InstallDialogProvider>
            <App />
          </InstallDialogProvider>
        </CatalogProvider>
      </ConfirmProvider>
    </HashRouter>
  </StrictMode>
)
