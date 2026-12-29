import SiteLink from '@/components/SiteLink/SiteLink'
import ButtonLink from '@/components/UI/ButtonLink'
import { siteRedirect } from '@/app/domainContextOfRequest'
import useSiteRouter from '@/hooks/useSiteRouter'
import { appHref } from '@/lib/sites/href'
import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

// Checked by `npx tsc --noEmit` and never run, as routes.typetest.ts.

const careers = routes({ site: 'CAREERS', mount: '' }, { about: page('about') })
const revue = routes({ site: 'REVUE', mount: '' }, { frontpage: page('/') })

/** What says its site stays there: it refuses a link to another, and what does not say it goes anywhere. */
export function OnOneSite() {
    const { push } = useSiteRouter<'CAREERS'>()
    push(careers.about)
    // @ts-expect-error A page of another site.
    push(revue.frontpage)
    void siteRedirect<'CAREERS'>(careers.about)
    // @ts-expect-error A page of another site.
    void siteRedirect<'CAREERS'>(revue.frontpage)
    return <>
        <SiteLink to={revue.frontpage}>To any site</SiteLink>
        <SiteLink to={revue.frontpage.href}>By the href that crossed from the server</SiteLink>
        <ButtonLink to={revue.frontpage}>As a button</ButtonLink>
        <SiteLink<'CAREERS'> to={careers.about}>On the site</SiteLink>
        {/* @ts-expect-error A page of another site. */}
        <SiteLink<'CAREERS'> to={revue.frontpage}>Out of the site</SiteLink>
        {/* @ts-expect-error An address written by hand. */}
        <SiteLink to={appHref('/career/about')}>By hand</SiteLink>
        {/* @ts-expect-error A link goes to one place. */}
        <SiteLink to={careers.about} href={careers.about.href}>Twice</SiteLink>
        {/* @ts-expect-error And to some place. */}
        <SiteLink>Nowhere</SiteLink>
    </>
}
