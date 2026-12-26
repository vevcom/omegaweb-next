import { careerAdminLinks } from './links'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import { careerFrontpageHighlightCapabilities } from '@/capabilities/careers/frontpage/highlights/capabilities'
import { mailServerNavCapabilities } from '@/pageKits/mailServer/navCapabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { faBuilding, faEnvelopesBulk, faStar, faUserTie } from '@fortawesome/free-solid-svg-icons'

/** The admin pages of the career site, in the order the sidebar shows them. */
export const careerAdminNavDef = defineNavDef([
    {
        key: 'companies',
        name: 'Bedrifter',
        href: careerAdminLinks.companies(),
        icon: faBuilding,
        needsCapabilities: () => [{ capability: companyCapabilities.create }],
    },
    {
        key: 'companyUsers',
        name: 'Bedriftsbrukere',
        href: careerAdminLinks.companyUsers(),
        icon: faUserTie,
        needsCapabilities: () => [{ capability: companyUserCapabilities.searchAcrossCompanies }],
    },
    {
        key: 'highlights',
        name: 'Fremhevinger',
        href: careerAdminLinks.highlights(),
        icon: faStar,
        needsCapabilities: () => [{ capability: careerFrontpageHighlightCapabilities.readMany }],
    },
    {
        key: 'mail',
        name: 'E-posttjener',
        href: careerAdminLinks.mail(),
        icon: faEnvelopesBulk,
        needsCapabilities: mailServerNavCapabilities,
    },
])
