import { useEffect, useState } from 'react'
import { useT } from '../i18n/useT'

export function FullscreenButton() {
  const t = useT()
  const [isFullscreen, setIsFullscreen] = useState(() => document.fullscreenElement !== null)

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = () => {
    if (isFullscreen) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }

  return (
    <button className="btn secondary" onClick={toggle}>
      {isFullscreen ? t('fullscreen.exit') : t('fullscreen.enter')}
    </button>
  )
}
