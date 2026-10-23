import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { AppProviders } from './state'

ReactDOM.createRoot(document.getElementById('root')).render(
    <AppProviders>
      <App />
    </AppProviders>
)
