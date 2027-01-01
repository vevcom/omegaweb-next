'use client'
import useInterval from '@/hooks/useInterval'
import useSiteRouter from '@/hooks/useSiteRouter'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { LinkHref } from '@/lib/routes/link'

type PropTypes = {
    releaseTime: Date,
    /** The server's time when it rendered this, which the reader's clock is set after. */
    renderedAt: Date,
    /** Whether the server says that the revue is released. */
    released: boolean,
    revueHref: LinkHref,
}

const askAgainMs = 5_000

const units = [
    { label: 'dager', inSeconds: 24 * 60 * 60 },
    { label: 'timer', inSeconds: 60 * 60 },
    { label: 'minutter', inSeconds: 60 },
    { label: 'sekunder', inSeconds: 1 },
]

/**
 * Counts down to the release on the server's clock, and then reads the page anew until the server says that the revue is
 * released. Whoever had the page open before the release is then taken to the revue. The page is also read anew when it
 * opens, since the browser may show a page it has kept, with a `renderedAt` that is long past.
 */
export default function RevueCountDown({ releaseTime, renderedAt, released, revueHref }: PropTypes) {
    const { push, refresh } = useSiteRouter()
    const [openedBeforeRelease] = useState(!released)
    const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
    const releasedAt = releaseTime.getTime()
    const serverTime = renderedAt.getTime()

    const clockAheadBy = useRef(0)
    useEffect(() => {
        clockAheadBy.current = Date.now() - serverTime
    }, [serverTime])

    const askedAt = useRef<number | null>(null)
    useInterval(useCallback(() => {
        const now = Date.now() - clockAheadBy.current
        setSecondsLeft(Math.max(0, Math.ceil((releasedAt - now) / 1000)))
        if (released || now < askNextAt(askedAt.current, releasedAt)) return
        askedAt.current = now
        refresh()
    }, [releasedAt, released, refresh]), 250)

    useEffect(() => {
        if (released && openedBeforeRelease) push(revueHref)
    }, [released, openedBeforeRelease, push, revueHref])

    if (released || secondsLeft === null) return null

    return (
        <div role="timer" className="flex justify-center gap-[clamp(0.75rem,4vw,2.5rem)]">
            {units.map(({ label, inSeconds }, index) => {
                const inNext = index === 0 ? secondsLeft : secondsLeft % units[index - 1].inSeconds
                return (
                    <div key={label} className="flex flex-col items-center">
                        <span className="
                            font-secondary text-[clamp(2rem,9vw,4.5rem)] font-bold leading-none tabular-nums text-accent
                        ">
                            {String(Math.floor(inNext / inSeconds)).padStart(2, '0')}
                        </span>
                        <span className="text-s text-base-content/80">{label}</span>
                    </div>
                )
            })}
        </div>
    )
}

/** At once when it opens, then at the release, and every `askAgainMs` from there. */
function askNextAt(askedAt: number | null, releasedAt: number) {
    if (askedAt === null) return 0
    return askedAt < releasedAt ? releasedAt : askedAt + askAgainMs
}
