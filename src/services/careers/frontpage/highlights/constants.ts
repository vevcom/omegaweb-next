import { careerEventKinds } from '@/app/(careers)/eventKinds'
import type { EventKind } from '@/prisma-generated-pn-types'

/**
 * Whether the front page shows this highlight's target now, as `readCurrent` filters on
 * `currentlyHighlightable` and the job ad being active. The highlight's own period is not considered.
 */
export function isHighlightShowable({ event, jobAd }: {
    event: { kind: EventKind, published: boolean, eventEnd: Date } | null,
    jobAd: { active: boolean } | null,
}, now: Date): boolean {
    if (event) return careerEventKinds.includes(event.kind) && event.published && event.eventEnd >= now
    return jobAd?.active ?? false
}
