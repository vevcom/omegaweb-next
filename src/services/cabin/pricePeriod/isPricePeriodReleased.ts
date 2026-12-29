import type { PricePeriod, ReleasePeriod } from '@/prisma-generated-pn-types'

/** A stay ends on `releaseUntil` at the latest, so a period that starts that day has no night to book yet. */
export function isPricePeriodReleased(
    { validFrom }: Pick<PricePeriod, 'validFrom'>,
    currentReleasePeriod: ReleasePeriod | null,
) {
    return currentReleasePeriod !== null && validFrom < currentReleasePeriod.releaseUntil
}
