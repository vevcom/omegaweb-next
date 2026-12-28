import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { faBuilding, faCog, faUsers } from '@fortawesome/free-solid-svg-icons'

/** The pages of a company, in the order the tabs show them. */
export function companyNavDef(company: { id: number, name: string }) {
    const ownership = { companyId: company.id }
    return defineNavDef([
        {
            key: 'overview',
            name: 'Oversikt',
            href: companyRoutes.company(company).href,
            icon: faBuilding,
            needsCapabilities: () => [{ capability: companyCapabilities.read, authorizerData: ownership }],
        },
        {
            key: 'users',
            name: 'Brukere',
            href: companyRoutes.company(company).users.href,
            icon: faUsers,
            needsCapabilities: () => [{ capability: companyUserCapabilities.readOfCompany, authorizerData: ownership }],
        },
        {
            key: 'settings',
            name: 'Innstillinger',
            href: companyRoutes.company(company).settings.href,
            icon: faCog,
            needsCapabilities: () => [
                { capability: companyCapabilities.update, authorizerData: ownership },
                { capability: companyCapabilities.updateLogo, authorizerData: ownership },
                { capability: companyCapabilities.updateSocialIcons, authorizerData: ownership },
                { capability: companyCapabilities.updateSponsorTier },
                { capability: companyCapabilities.destroy },
            ],
        },
    ])
}
