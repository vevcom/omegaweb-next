import ButtonLink from '@/components/UI/ButtonLink'
import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import { releaseText } from '@/app/(revue)/_lib/releaseText'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import SiteLink from '@/components/SiteLink/SiteLink'
import { revueThemeOf } from '@/app/(revue)/_lib/revueTheme'
import { scopedThemeProps } from '@/lib/theme'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'

type PropTypes = {
    revue: { year: number, name: string, released: boolean, releaseTime: Date | null } & RevuePalette,
}

export default function RevueRow({ revue }: PropTypes) {
    return <li {...scopedThemeProps(revueThemeOf(revue))} className="
        flex items-center justify-between gap-4 px-4 py-3 border-t border-base-300 bg-base-100 text-base-content
    ">
        <SiteLink to={revueMainLink(revue)} className="min-w-0 text-inherit">
            <span className="font-semibold">{revue.name}</span>
            <span className="text-base-content/80">
                {' '}({revue.year}){!revue.released && ` · ${releaseText(revue)}`}
            </span>
        </SiteLink>
        <ButtonLink to={revueAdminRoutes.revues.revue(revue)} color="neutral" className="m-0">Administrer</ButtonLink>
    </li>
}
