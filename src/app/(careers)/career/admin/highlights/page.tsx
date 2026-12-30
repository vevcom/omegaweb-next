import CreateHighlight from './CreateHighlight'
import EditHighlight from './EditHighlight'
import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import {
    careerFrontpageHighlightServerCapabilities,
} from '@/capabilities/careers/frontpage/highlights/serverCapabilities'
import { isHighlightShowable } from '@/services/careers/frontpage/highlights/constants'
import { eventKinds } from '@/services/events/kinds'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { displayDate } from '@/lib/dates/displayDate'
import { careerAdminRoutes } from '@/app/(careers)/career/admin/routes'
import { serverPage } from '@/app/ServerPage'
import type { ExpandedCareerFrontpageHighlight } from '@/services/careers/frontpage/highlights/types'

/** The front page only shows the highlight if the target still qualifies, so a disqualified one is hidden. */
function statusOf(highlight: ExpandedCareerFrontpageHighlight, now: Date) {
    if (highlight.end < now) return 'Utløpt'
    if (!isHighlightShowable(highlight, now)) return 'Skjult'
    return highlight.start > now ? 'Planlagt' : 'Aktiv'
}

const { page, generateMetadata } = serverPage({
    route: careerAdminRoutes.highlights,
    operation: async ({ session }) => {
        await careerAdminNavDef.authorize('highlights', session)
        const [highlights, targets] = await Promise.all([
            careerFrontpageHighlightServerCapabilities.readMany({}),
            careerFrontpageHighlightServerCapabilities.readTargets({}),
        ])
        return { highlights, targets }
    },
    metadata: () => ({ title: 'Fremhevinger' }),
    render: ({ data: { highlights, targets } }) => {
        const now = new Date()
        return (
            <PageWrapper createItem={<CreateHighlight targets={targets} />}>
                {highlights.length ? (
                    <ul className="flex flex-col gap-2 m-0 p-0 list-none">
                        {highlights.map(highlight => {
                            const name = highlight.event?.name ?? highlight.jobAd?.articleName ?? ''
                            return (
                                <li key={highlight.id} className="
                                    flex flex-wrap items-center gap-x-6 gap-y-1 p-4 rounded-(--rounding) bg-base-200
                                ">
                                    <div className="flex-1 min-w-[14rem]">
                                        <p className="m-0 font-semibold">{name}</p>
                                        <p className="m-0 text-s text-base-content/80">
                                            {highlight.event ? eventKinds[highlight.event.kind].name : 'Jobbannonse'}
                                        </p>
                                    </div>
                                    <p className="m-0 text-s text-base-content/80">
                                        {displayDate(highlight.start)} – {displayDate(highlight.end)}
                                    </p>
                                    <p className="m-0 text-s font-semibold">{statusOf(highlight, now)}</p>
                                    <EditHighlight highlight={highlight} targets={targets} name={name} />
                                </li>
                            )
                        })}
                    </ul>
                ) : (
                    <p className="text-base-content/80">Ingenting er fremhevet ennå.</p>
                )}
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
