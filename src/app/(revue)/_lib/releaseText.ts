import { displayDate } from '@/lib/dates/displayDate'

/** When a revue that is not released is, as far as it is known. */
export function releaseText({ releaseTime }: { releaseTime: Date | null }) {
    return releaseTime ? `Slippes ${displayDate(releaseTime, true, false)}` : 'Slippdatoen er ikke satt ennå'
}
