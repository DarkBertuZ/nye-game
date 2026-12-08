import { Howl } from 'howler'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n/useT'

interface AudioClipProps {
  file: string
  start: number
  duration: number
}

type Status = 'loading' | 'ready' | 'playing' | 'error'

export function AudioClip({ file, start, duration }: AudioClipProps) {
  const t = useT()
  const [status, setStatus] = useState<Status>('loading')
  const sound = useRef<Howl | null>(null)

  useEffect(() => {
    // StrictMode (and a changed clip) unloads a Howl that may still be loading; its late
    // "decode failed" error must not override the state of the current instance.
    let active = true
    const howl = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/${file}`],
      sprite: { clip: [start * 1000, duration * 1000] },
      onload: () => active && setStatus('ready'),
      onloaderror: () => active && setStatus('error'),
      onplay: () => active && setStatus('playing'),
      onend: () => active && setStatus('ready'),
      onstop: () => active && setStatus('ready'),
    })
    sound.current = howl
    return () => {
      active = false
      howl.unload()
    }
  }, [file, start, duration])

  if (status === 'error') {
    return <p className="muted">{t('audio.notFound', { file })}</p>
  }

  const toggle = () => {
    if (status === 'playing') sound.current?.stop()
    else sound.current?.play('clip')
  }

  return (
    <button className="btn secondary large" disabled={status === 'loading'} onClick={toggle}>
      {status === 'playing' ? t('audio.stop') : t('audio.play')}
    </button>
  )
}
