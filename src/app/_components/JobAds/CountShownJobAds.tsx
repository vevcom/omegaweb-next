'use client'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

const VISIBLE_SHARE = 0.4
const GATHERED_FOR_MS = 300

/**
 * Counts each job ad under it when enough of its card is visible, once each time the list is shown, also when
 * one comes back to it. A card is an element with `data-job-ad-id`. Those that come into view shortly after each
 * other are counted in one call.
 */
export default function CountShownJobAds({ children }: { children: ReactNode }) {
    const root = useRef<HTMLDivElement>(null)
    const counted = useRef(new Set<number>())
    const { authorized, run } = useAction(ClientCapabilities.under(jobAdClientCapabilities, 'countShown'))

    // The children are new when the list is read again, and may then hold cards that are not observed yet.
    useEffect(() => {
        if (!authorized) return undefined
        const waiting: number[] = []
        let timer: ReturnType<typeof setTimeout> | undefined

        const send = () => {
            timer = undefined
            if (waiting.length) void run({ params: { countedIds: waiting.splice(0) } })
        }
        const observer = new IntersectionObserver(entries => {
            for (const { target, intersectionRatio } of entries) {
                if (intersectionRatio < VISIBLE_SHARE) continue
                observer.unobserve(target)
                const id = Number(target.getAttribute('data-job-ad-id'))
                if (counted.current.has(id)) continue
                counted.current.add(id)
                waiting.push(id)
            }
            if (waiting.length) timer ??= setTimeout(send, GATHERED_FOR_MS)
        }, { threshold: VISIBLE_SHARE })
        root.current?.querySelectorAll('[data-job-ad-id]').forEach(card => observer.observe(card))

        return () => {
            observer.disconnect()
            clearTimeout(timer)
            send()
        }
    }, [authorized, run, children])

    return <div ref={root} className="contents">{children}</div>
}
