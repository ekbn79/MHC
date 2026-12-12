import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import TenantApp from './pages/TenantApp'

// VITE_TARGET=android builds the tenant app on its own (no back office), for the Android APK.
const androidApp = import.meta.env.VITE_TARGET === 'android'
createRoot(document.getElementById('root')!).render(androidApp ? <TenantApp standalone /> : <App />)
