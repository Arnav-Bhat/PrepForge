import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
export function Lookup({ onUse }: { onUse?: () => void }) {
  const [word, set] = useState('')
  useEffect(() => {
    function selected() {
      const v = window.getSelection()?.toString().trim() || ''
      if (/^[a-zA-Z-]{2,45}$/.test(v)) set(v)
    }
    document.addEventListener('selectionchange', selected)
    return () => document.removeEventListener('selectionchange', selected)
  }, [])
  return (
    <Link to={'/dictionary' + (word ? '?word=' + encodeURIComponent(word) : '')} onClick={onUse}>
      {word ? 'Look up “' + word + '”' : 'Dictionary'}
      {onUse ? ' · assisted lookup' : ''}
    </Link>
  )
}
