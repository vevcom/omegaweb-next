import { careerJobAdRoutes } from '@/app/(careers)/career/job-ads/routes'
import { careerLinks } from '@/app/(careers)/links'
import { companyPresentationLinks } from '@/app/(careers)/career/company-presentations/links'
import { speedInterviewLinks } from '@/app/(careers)/career/speed-interviews/links'
import { careerAdminLinks } from '@/app/(careers)/career/admin/links'
import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import {
    faBriefcase,
    faBuilding,
    faCalendar,
    faPeopleGroup,
    faStopwatch,
    faTools,
    faUser,
} from '@fortawesome/free-solid-svg-icons'

/** The parts of the career pages, in the career site's navigation. */
export const careerNavDef = defineNavDef([
    {
        key: 'jobAds',
        name: 'Jobbannonser',
        href: careerJobAdRoutes.list.href,
        icon: faBriefcase,
        needsCapabilities: () => [{ capability: jobAdCapabilities.readActive }],
    },
    {
        key: 'companyPresentations',
        name: 'Bedriftspresentasjoner',
        href: companyPresentationLinks.list(),
        icon: faCalendar,
        needsCapabilities: () => [{ capability: eventCapabilities.readManyCurrent }],
    },
    {
        key: 'speedInterviews',
        name: 'Speedintervjuer',
        href: speedInterviewLinks.list(),
        icon: faStopwatch,
        needsCapabilities: () => [{ capability: eventCapabilities.readManyCurrent }],
    },
    {
        key: 'companies',
        name: 'Bedrifter',
        href: careerLinks.companies(),
        icon: faBuilding,
        needsCapabilities: () => [{ capability: companyCapabilities.readPage }],
    },
    {
        key: 'about',
        name: 'Om oss',
        href: careerLinks.about(),
        icon: faPeopleGroup,
        needsCapabilities: () => [{ capability: careersTeamCapabilities.readDepartments }],
    },
])

/** What belongs to the logged in user, which the navigation keeps apart from the pages of the site. */
export const careerAccountNavDef = defineNavDef([
    {
        key: 'profile',
        name: 'Min side',
        href: careerLinks.profile(),
        icon: faUser,
        needsCapabilities: ({ session }) => [{
            capability: userCapabilities.read,
            authorizerData: session.user ? { userField: { id: session.user.id } } : null,
        }],
    },
    {
        key: 'admin',
        name: 'Administrasjon',
        href: careerAdminLinks.frontpage(),
        icon: faTools,
        needsCapabilities: ({ session }) => careerAdminNavDef.needsCapabilities(session),
    },
])
