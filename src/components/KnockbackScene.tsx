import { useEffect, useEffectEvent, useId, useState, type CSSProperties } from 'react'
import { sfx } from '../lib/sfx'
import type { Team } from '../store/gameStore'
import styles from './KnockbackScene.module.css'
import { Pawn } from './Pawn'

interface KnockbackSceneProps {
  opponents: Team[]
  onDone: () => void
}

const introMs = 2850
const frameMs = 120
const swingMs = 9 * frameMs
const duration = introMs + swingMs

export function KnockbackScene({ opponents, onDone }: KnockbackSceneProps) {
  const id = useId()
  const [swinging, setSwinging] = useState(false)
  const done = useEffectEvent(onDone)
  useEffect(() => {
    const wack = sfx.preloadWack()
    const timers = [
      window.setTimeout(() => sfx.whoosh(), 1650),
      window.setTimeout(() => sfx.whoosh(), 2300),
      window.setTimeout(() => setSwinging(true), introMs),
      window.setTimeout(() => sfx.whoosh(), introMs + 3 * frameMs),
      window.setTimeout(() => wack.play('impact'), introMs + 5 * frameMs),
      window.setTimeout(() => done(), duration),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  return (
    <div className={styles.scene} aria-hidden="true" style={{ animationDuration: `${duration}ms` }}>
      <svg
        viewBox="-620 -160 2080 1760"
        className={styles.stage}
        style={{ animationDuration: `${introMs}ms` }}
      >
        <defs>
          <image
            id={`${id}-art`}
            href={`${import.meta.env.BASE_URL}img/sannequin.png`}
            width="1051"
            height="1497"
          />
          <clipPath id={`${id}-body`}>
            <path d="M0 0H1051V190H745L711 247Q707 306 689 340L722 353H1051V767L653 760L625 790L520 812L487 799L408 787L314 764H0V412H220L216 381L321 359L360 351L378 344L365 309L312 318L303 291H0Z" />
          </clipPath>
          <clipPath id={`${id}-left`}>
            <path d="M215 727H482L488 832L459 1497H215Z" />
          </clipPath>
          <clipPath id={`${id}-right`}>
            <path d="M488 742H830V1497H478L488 834Z" />
          </clipPath>
          <clipPath id={`${id}-grip`}>
            <path d="M211 339Q231 293 289 292L304 299L313 329L305 338Q322 334 321 355L296 382L220 386L215 378L287 357L303 354L300 342L288 343Q284 355 275 351Q270 361 260 357Q249 365 241 356L228 340Z" />
          </clipPath>
          <image
            id={`${id}-bat`}
            href={`${import.meta.env.BASE_URL}img/knockback-bat.png`}
            x="-117"
            y="-41"
            width="783"
            height="100"
          />
        </defs>
        <ellipse cx="527" cy="1450" rx="333" ry="54" fill="#0008" />
        {swinging ? (
          <image
            href={`${import.meta.env.BASE_URL}img/sannequinnmep.gif?run=${id}`}
            x="-375"
            y="-18"
            width="1758"
            height="1660"
          />
        ) : (
          <g>
            <g transform="translate(410 757)">
              <g className={styles.stride}>
                <g transform="translate(-410 -757)">
                  <use href={`#${id}-art`} clipPath={`url(#${id}-left)`} />
                </g>
              </g>
            </g>
            <g transform="translate(564 757)">
              <g className={`${styles.stride} ${styles.other}`}>
                <g transform="translate(-564 -757)">
                  <use href={`#${id}-art`} clipPath={`url(#${id}-right)`} />
                </g>
              </g>
            </g>
            <g transform="translate(510 760)">
              <g className={styles.torso}>
                <g transform="translate(-510 -760)">
                  <g transform="translate(266 350) rotate(-10)">
                    <use href={`#${id}-bat`} className={styles.resting} />
                  </g>
                  <use href={`#${id}-art`} clipPath={`url(#${id}-body)`} />
                  <g transform="translate(266 350)">
                    <g className={styles.twirl}>
                      <use href={`#${id}-bat`} className={styles.bat} />
                    </g>
                  </g>
                  <use href={`#${id}-art`} clipPath={`url(#${id}-grip)`} />
                </g>
              </g>
            </g>
          </g>
        )}
        {swinging && (
          <g transform="translate(100 704)" style={{ animationDuration: `${swingMs}ms` }}>
            <g className={styles.burst}>
              <path
                fill="#ffd166"
                stroke="#e63946"
                strokeWidth="18"
                d="M-390 -41L-178 -85L-275 -270L-61 -142L24 -340L89 -153L314 -230L173 -54L380 36L138 89L193 282L-3 156L-179 306L-142 98L-351 154L-213 32Z"
              />
              <path
                fill="white"
                d="M-265 -36L-80 -55L-98 -158L-9 -84L136 -147L80 -25L229 65L58 57L46 172L-41 78L-207 109L-127 21Z"
              />
            </g>
            {opponents.map((team, index) => {
              const offset = index - (opponents.length - 1) / 2
              return (
                <g key={team.id} transform={`translate(${offset * 164} 0)`}>
                  <g
                    className={styles.target}
                    style={{ '--rise': `${offset * 360 - 90}px` } as CSSProperties}
                  >
                    <g transform="translate(0 108) scale(3.8)">
                      <Pawn pawn={team.pawn} color={team.color} equipped={team.equipped} />
                    </g>
                  </g>
                </g>
              )
            })}
          </g>
        )}
      </svg>
    </div>
  )
}
