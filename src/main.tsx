import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import NotesWindow from './NotesWindow.tsx'

const isNotes = window.location.hash === '#/notes';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isNotes ? <NotesWindow /> : <App />}
  </StrictMode>,
)
