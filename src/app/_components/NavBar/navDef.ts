//This file defines all the routes for the navbar and menu
//Higher placment in array gives hight priority on where it is placed (ie menu vs. navbar)
//does not include / or /login (or profile route) as they are always shown and ar special
import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { omegaEventLinks } from '@/app/(omegaweb)/events/links'
import { omegaJobAdLinks } from '@/app/(omegaweb)/job-ads/links'
import { revueLinks } from '@/app/(revue)/links'
import { careerLinks } from '@/app/(careers)/links'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'
import { careersFrontpageCapabilities } from '@/capabilities/careers/frontpage/capabilities'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { revueFrontpageCapabilities } from '@/capabilities/revue/frontpage/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { docsCapabilities } from '@/capabilities/docs/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { appHref } from '@/lib/sites/href'
import { externalHref } from '@/lib/sites/href'
import {
    faGamepad,
    faBook,
    faComment,
    faCamera,
    faNewspaper,
    faCalendar,
    faBeer,
    faBriefcase,
    faSuitcase,
    faGraduationCap,
    faTools,
    faSignature,
    faHouseChimneyWindow,
    faPeopleLine,
    faIdCard,
    faPoo,
    faShoppingCart,
    faLock,
    faChartLine,
    faFileLines,
    faMasksTheater,
} from '@fortawesome/free-solid-svg-icons'

export const navDef = defineNavDef([
    {
        key: 'jobAds',
        name: 'Jobbannonser',
        href: omegaJobAdLinks.list(),
        icon: faBriefcase,
        needsCapabilities: () => [{ capability: jobAdCapabilities.readActive }],
    },
    {
        key: 'events',
        name: 'Hvad der hender',
        href: omegaEventLinks.list(),
        icon: faCalendar,
        needsCapabilities: () => [{ capability: eventCapabilities.readManyCurrent }],
    },
    {
        key: 'shops',
        name: 'Butikker',
        href: appHref('/shop'),
        icon: faShoppingCart,
        needsCapabilities: () => [{ capability: shopCapabilities.readMany }],
    },
    {
        key: 'newStudent',
        name: 'Ny student?',
        href: appHref('/new-student'),
        icon: faGraduationCap,
        needsCapabilities: () => [{ capability: articleCategoryCapabilities.readAll }],
        audience: 'loggedOut',
    },
    {
        key: 'omegaquotes',
        name: 'Omegaquotes',
        href: appHref('/omegaquotes'),
        icon: faComment,
        needsCapabilities: () => [{ capability: omegaquoteCapabilities.readPage }],
    },
    {
        key: 'news',
        name: 'Nyheter',
        href: appHref('/news'),
        icon: faNewspaper,
        needsCapabilities: () => [{ capability: newsCapabilities.readCurrent }],
    },
    {
        key: 'articles',
        name: 'Artikler',
        href: appHref('/articles'),
        icon: faSignature,
        needsCapabilities: () => [{ capability: articleCategoryCapabilities.readAll }],
    },
    {
        key: 'users',
        name: 'Broedre iitem Systre',
        href: appHref('/users'),
        icon: faPeopleLine,
        needsCapabilities: () => [{ capability: userCapabilities.readPage }],
    },
    {
        key: 'committees',
        name: 'Komitéer',
        href: appHref('/committees'),
        icon: faBeer,
        needsCapabilities: () => [{ capability: committeeCapabilities.readAll }],
    },
    {
        key: 'interestGroups',
        name: 'Interessegrupper',
        href: appHref('/interest-groups'),
        icon: faGamepad,
        needsCapabilities: () => [{ capability: interestGroupCapabilities.readMany }],
    },
    {
        key: 'ombul',
        name: 'OmBul',
        href: appHref('/ombul'),
        icon: faBook,
        needsCapabilities: () => [{ capability: ombulCapabilities.readLatest }],
    },
    {
        key: 'bulshit',
        name: 'Bulshit',
        href: appHref('/bulshit'),
        icon: faPoo,
        needsCapabilities: ({ session }) => [
            { capability: bulshitCapabilities.readPage },
            ...(session.user
                ? [{ capability: bulshitCapabilities.create, authorizerData: { userId: session.user.id } }]
                : []),
        ],
    },
    {
        key: 'cabin',
        name: 'Hyttebooking',
        href: appHref('/cabin'),
        icon: faHouseChimneyWindow,
        needsCapabilities: () => [{ capability: cabinArticleCapabilities.read }],
    },
    {
        key: 'lockers',
        name: 'Skap',
        href: appHref('/lockers'),
        icon: faLock,
        needsCapabilities: () => [{ capability: lockerCapabilities.readPage }],
    },
    {
        key: 'images',
        name: 'Bilder',
        href: appHref('/image-collections'),
        icon: faCamera,
        needsCapabilities: () => [{
            capability: dynamicImageCapabilities.readCollectionPage,
            authorizerData: { onlyAdministrated: false },
        }],
    },
    {
        key: 'applications',
        name: 'Søknadsperioder',
        href: appHref('/applications'),
        icon: faIdCard,
        needsCapabilities: () => [{ capability: applicationPeriodCapabilities.readAll }],
    },
    {
        key: 'revue',
        name: 'Omegarevyen',
        href: revueLinks.frontpage(),
        icon: faMasksTheater,
        needsCapabilities: () => [{ capability: revueFrontpageCapabilities.mainRevueInfo.read }],
    },
    {
        key: 'career',
        name: 'Karriere',
        href: careerLinks.frontpage(), //purposly notredirectToMainDomain - keeping current domain
        icon: faSuitcase,
        needsCapabilities: () => [{ capability: careersFrontpageCapabilities.cmsParagraphs.read }],
        audience: 'loggedIn',
    },
    {
        key: 'phinans',
        name: 'Phinans',
        href: externalHref('https://phinans.com/'),
        icon: faChartLine,
    },
    {
        key: 'docs',
        name: 'Dokumentasjon',
        href: appHref('/docs'),
        icon: faFileLines,
        needsCapabilities: () => [{ capability: docsCapabilities.checkExist }],
    },
    {
        key: 'admin',
        name: 'Administrasjon',
        href: appHref('/admin'),
        icon: faTools,
        needsCapabilities: ({ session }) => adminNavDef.needsCapabilities(session),
    },
])
