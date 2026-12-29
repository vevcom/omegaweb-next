import EventInfoRow from './EventInfoRow'
import EventQuotaBar from './EventQuotaBar'
import { texts } from './texts'
import { usePickText } from '#pickText'
import type { EventQuotaSummary } from '@/services/events/types'

type PropTypes = {
    quotas: EventQuotaSummary[],
    /** The quotas the viewer passes the visibility of, or null for a visitor who is not logged in. */
    eligibleQuotaIds: number[] | null,
}

/** One quota reads as plain places; several are listed in fill order, marking the ones open to the viewer. */
export default function EventQuotaList({ quotas, eligibleQuotaIds }: PropTypes) {
    const pickText = usePickText()

    if (quotas.length === 0) return null
    if (quotas.length === 1) {
        const [quota] = quotas
        return <>
            <EventInfoRow label={texts.places}>{quota.numOfRegistrations} / {quota.places}</EventInfoRow>
            <EventQuotaBar taken={quota.numOfRegistrations} places={quota.places} />
        </>
    }

    return <>
        <p className="m-0 text-s text-base-content/80">
            {pickText(texts.howQuotasFill)}
        </p>
        <ol className="
            m-0 p-0 list-none flex flex-col gap-1
            [&>li]:px-2 [&>li]:py-1 [&>li]:rounded-inner [&>li]:bg-base-200
        ">
            {quotas.map((quota, index) => {
                const eligible = eligibleQuotaIds?.includes(quota.id)
                return <li key={quota.id} className={eligible === false ? 'opacity-60' : ''}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className="font-medium">
                            {quota.name}
                            {index === 0 && (
                                <span className="ml-2 text-xs uppercase text-base-content/80">
                                    {pickText(texts.filledFirst)}
                                </span>
                            )}
                        </span>
                        <span>{quota.numOfRegistrations} / {quota.places}</span>
                    </div>
                    <EventQuotaBar taken={quota.numOfRegistrations} places={quota.places} />
                    {eligibleQuotaIds && (
                        <div className={eligible ? 'text-s text-success' : 'text-s text-base-content/80'}>
                            {pickText(eligible ? texts.openForYou : texts.notForYou)}
                        </div>
                    )}
                </li>
            })}
        </ol>
    </>
}
