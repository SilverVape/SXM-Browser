import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/geist-sans'
import '@fontsource/geist-mono'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './index.css'
import App from './App.tsx'
import NotesWindow from './NotesWindow.tsx'

const isNotes = window.location.hash === '#/notes';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isNotes ? <NotesWindow /> : <App />}
  </StrictMode>,
)
