import { Howl } from 'howler'
import { useEffect, useRef, useState } from 'react'

interface AudioClipProps {
  file: string
  start: number
  duration: number
}

type Status = 'loading' | 'ready' | 'playing' | 'error'

export function AudioClip({ file, start, duration }: AudioClipProps) {
  const [status, setStatus] = useState<Status>('loading')
  const sound = useRef<Howl | null>(null)

  useEffect(() => {
    const howl = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/${file}`],
      sprite: { clip: [start * 1000, duration * 1000] },
      onload: () => setStatus('ready'),
      onloaderror: () => setStatus('error'),
      onplay: () => setStatus('playing'),
      onend: () => setStatus('ready'),
      onstop: () => setStatus('ready'),
    })
    sound.current = howl
    return () => {
      howl.unload()
    }
  }, [file, start, duration])

  if (status === 'error') {
    return <p className="muted">Audio file "{file}" not found in public/audio/</p>
  }

  const toggle = () => {
    if (status === 'playing') sound.current?.stop()
    else sound.current?.play('clip')
  }

  return (
    <button className="btn secondary large" disabled={status === 'loading'} onClick={toggle}>
      {status === 'playing' ? '■ Stop' : '▶ Play fragment'}
    </button>
  )
}
