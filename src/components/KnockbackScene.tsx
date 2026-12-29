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
  // A new URL per scene makes the animation start at its first frame.
  const swingSrc = `${import.meta.env.BASE_URL}img/quinne-swing.webp?run=${id}`
  const [swinging, setSwinging] = useState(false)
  const done = useEffectEvent(onDone)
  useEffect(() => {
    new Image().src = swingSrc
  }, [swingSrc])
  useEffect(() => {
    const wack = sfx.preloadWack()
    const timers = [
      window.setTimeout(() => sfx.whoosh(), 1850),
      window.setTimeout(() => sfx.whoosh(), 2250),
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
            <path d="M0 0H1051V190H745L711 247Q707 306 689 340L722 353H1051V767L653 760L625 790L520 812L487 799L408 787L314 764H0V575H300L312 437L322 430L318 395L327 361L360 356L388 348L374 304L312 318L303 286H0Z" />
          </clipPath>
          <clipPath id={`${id}-hair`}>
            <path d="M298 284L376 300L392 350L360 359L322 364Z" />
          </clipPath>
          <clipPath id={`${id}-forearm`}>
            <path d="M0 575H320L345 530L349 480L340 445L322 430L318 394H212V420H0Z" />
          </clipPath>
          <clipPath id={`${id}-left`}>
            <path d="M215 727H482L488 832L459 1497H215Z" />
          </clipPath>
          <clipPath id={`${id}-right`}>
            <path d="M488 742H830V1497H478L488 834Z" />
          </clipPath>
          <clipPath id={`${id}-grip`}>
            <path d="M205 339Q228 285 289 285L304 292L313 329L305 338Q322 334 321 355L318 396H212L215 378L287 357L303 354L300 342L288 343Q284 355 275 351Q270 361 260 357Q249 365 241 356L228 340Z" />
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
          <image href={swingSrc} x="-375" y="-18" width="1758" height="1660" />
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
                  {/* The art has no hair behind the bat, so repeat the strands from just above it. */}
                  <g clipPath={`url(#${id}-hair)`}>
                    <use href={`#${id}-art`} transform="matrix(1 0 0.35 1 -82 66)" />
                  </g>
                  <g transform="translate(266 350)">
                    <use href={`#${id}-bat`} className={styles.bat} />
                  </g>
                  <use href={`#${id}-art`} clipPath={`url(#${id}-body)`} />
                  <g transform="translate(300 575)">
                    <g className={styles.forearm}>
                      <g transform="translate(-300 -575)">
                        <g className={styles.openHand} strokeLinecap="round" strokeLinejoin="round">
                          {[
                            { color: '#140d0b', width: 29 },
                            { color: '#d98a5c', width: 19 },
                            { color: '#f4b488', width: 12, shift: 'translate(-2 -2)' },
                          ].map(({ color, width, shift }) => (
                            <path
                              key={color}
                              fill={color}
                              stroke={color}
                              strokeWidth={width}
                              transform={shift}
                              d="M236 348Q222 326 215 308Q222 326 236 348M248 342Q238 312 236 288Q238 312 248 342M264 340Q262 308 265 283Q262 308 264 340M280 344Q288 314 294 294Q288 314 280 344M276 374Q304 360 316 336Q304 360 276 374M236 348L256 338L280 344L281 372L277 400H242L239 372Z"
                            />
                          ))}
                          <path
                            fill="none"
                            stroke="#b9683f"
                            strokeWidth="3"
                            d="M280 352Q262 358 260 384M236 358Q250 350 266 354"
                          />
                        </g>
                        <use href={`#${id}-art`} clipPath={`url(#${id}-forearm)`} />
                        <g className={styles.fist}>
                          <use href={`#${id}-art`} clipPath={`url(#${id}-grip)`} />
                        </g>
                      </g>
                    </g>
                  </g>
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
