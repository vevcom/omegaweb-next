import { releaseText } from '@/app/(revue)/_lib/releaseText'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import RevueCover from '@/app/(revue)/_components/RevueCover'
import { revueTitleClassName } from '@/app/(revue)/_lib/revueClassNames'
import ButtonLink from '@/components/UI/ButtonLink'

type PropTypes = {
    revue: { year: number, name: string, releaseTime: Date | null },
}

/** What stands in place of a revue's article for those who may not read it yet. */
export default function UnreleasedRevue({ revue }: PropTypes) {
    return (
        <div className="flex flex-col items-start gap-6">
            <RevueCover
                image={null}
                year={revue.year}
                imageWidth={1100}
                className="w-full min-h-[clamp(18rem,45vw,26rem)]"
            >
                <h1 className={revueTitleClassName}>{revue.name}</h1>
            </RevueCover>
            <p className="m-0 text-l">Revyen er ikke sluppet ennå. {releaseText(revue)}.</p>
            <ButtonLink to={revueYearRoutes.revue(revue).teaser} className="m-0">Se teaseren</ButtonLink>
        </div>
    )
}
