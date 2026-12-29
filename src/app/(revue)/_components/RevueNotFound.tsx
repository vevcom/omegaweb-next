import { revueLinks } from '@/app/(revue)/links'
import { texts } from '@/app/texts'
import { usePickText } from '#pickText'
import SiteLink from '@/components/SiteLink/SiteLink'

export default function RevueNotFound() {
    const pickText = usePickText()
    return (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
            <h1 className="text-xxl">404</h1>
            <p>{pickText(texts.couldNotFindPage)}</p>
            <SiteLink href={revueLinks.frontpage()}>{texts.toFrontpage}</SiteLink>
        </div>
    )
}
