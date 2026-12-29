import { careerLinks } from '@/app/(careers)/links'
import { texts } from '@/app/texts'
import { usePickText } from '#pickText'
import SiteLink from '@/components/SiteLink/SiteLink'

export default function CareersNotFound() {
    const pickText = usePickText()
    return (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
            <h1 className="text-xxl text-careers-navy">404</h1>
            <p>{pickText(texts.couldNotFindPage)}</p>
            <SiteLink href={careerLinks.frontpage()} className="text-careers-accent-dark font-semibold">
                {texts.toFrontpage}
            </SiteLink>
        </div>
    )
}
