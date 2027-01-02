//This file defines all the routes for the navbar and menu
//Higher placment in array gives hight priority on where it is placed (ie menu vs. navbar)
//does not include / or /login (or profile route) as they are always shown and ar special
import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { omegaJobAdRoutes } from '@/app/(omegaweb)/job-ads/routes'
import { shopRoutes } from '@/app/(omegaweb)/shop/routes'
import { newStudentRoutes } from '@/app/(omegaweb)/new-student/routes'
import { omegaquoteRoutes } from '@/app/(omegaweb)/omegaquotes/routes'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'
import { articleRoutes } from '@/app/(omegaweb)/articles/routes'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { ombulRoutes } from '@/app/(omegaweb)/ombul/routes'
import { bulshitRoutes } from '@/app/(omegaweb)/bulshit/routes'
import { cabinRoutes } from '@/app/(omegaweb)/cabin/routes'
import { lockerRoutes } from '@/app/(omegaweb)/lockers/routes'
import { imageCollectionRoutes } from '@/app/(omegaweb)/image-collections/routes'
import { applicationRoutes } from '@/app/(omegaweb)/applications/routes'
import { revueRoutes } from '@/app/(revue)/routes'
import { careerRoutes } from '@/app/(careers)/routes'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { omegaEventRoutes } from '@/app/(omegaweb)/events/routes'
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
        href: omegaJobAdRoutes.list.href,
        icon: faBriefcase,
        needsCapabilities: () => [{ capability: jobAdCapabilities.readActive }],
    },
    {
        key: 'events',
        name: 'Hvad der hender',
        href: omegaEventRoutes.list.href,
        icon: faCalendar,
        needsCapabilities: () => [{ capability: eventCapabilities.readManyCurrent }],
    },
    {
        key: 'shops',
        name: 'Butikker',
        href: shopRoutes.list.href,
        icon: faShoppingCart,
        needsCapabilities: () => [{ capability: shopCapabilities.readMany }],
    },
    {
        key: 'newStudent',
        name: 'Ny student?',
        href: newStudentRoutes.page.href,
        icon: faGraduationCap,
        needsCapabilities: () => [{ capability: articleCategoryCapabilities.readAll }],
        audience: 'loggedOut',
    },
    {
        key: 'omegaquotes',
        name: 'Omegaquotes',
        href: omegaquoteRoutes.page.href,
        icon: faComment,
        needsCapabilities: () => [{ capability: omegaquoteCapabilities.readPage }],
    },
    {
        key: 'news',
        name: 'Nyheter',
        href: newsRoutes.list.href,
        icon: faNewspaper,
        needsCapabilities: () => [{ capability: newsCapabilities.readCurrent }],
    },
    {
        key: 'articles',
        name: 'Artikler',
        href: articleRoutes.categories.href,
        icon: faSignature,
        needsCapabilities: () => [{ capability: articleCategoryCapabilities.readAll }],
    },
    {
        key: 'users',
        name: 'Broedre iitem Systre',
        href: userRoutes.list.href,
        icon: faPeopleLine,
        needsCapabilities: () => [{ capability: userCapabilities.readPage }],
    },
    {
        key: 'committees',
        name: 'Komitéer',
        href: committeeRoutes.list.href,
        icon: faBeer,
        needsCapabilities: () => [{ capability: committeeCapabilities.readAll }],
    },
    {
        key: 'interestGroups',
        name: 'Interessegrupper',
        href: interestGroupRoutes.list.href,
        icon: faGamepad,
        needsCapabilities: () => [{ capability: interestGroupCapabilities.readMany }],
    },
    {
        key: 'ombul',
        name: 'OmBul',
        href: ombulRoutes.list.href,
        icon: faBook,
        needsCapabilities: () => [{ capability: ombulCapabilities.readLatest }],
    },
    {
        key: 'bulshit',
        name: 'Bulshit',
        href: bulshitRoutes.page.href,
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
        href: cabinRoutes.frontpage.href,
        icon: faHouseChimneyWindow,
        needsCapabilities: () => [{ capability: cabinArticleCapabilities.read }],
    },
    {
        key: 'lockers',
        name: 'Skap',
        href: lockerRoutes.list.href,
        icon: faLock,
        needsCapabilities: () => [{ capability: lockerCapabilities.readPage }],
    },
    {
        key: 'images',
        name: 'Bilder',
        href: imageCollectionRoutes.list.href,
        icon: faCamera,
        needsCapabilities: () => [{
            capability: dynamicImageCapabilities.readCollectionPage,
            authorizerData: { onlyAdministrated: false },
        }],
    },
    {
        key: 'applications',
        name: 'Søknadsperioder',
        href: applicationRoutes.list.href,
        icon: faIdCard,
        needsCapabilities: () => [{ capability: applicationPeriodCapabilities.readAll }],
    },
    {
        key: 'revue',
        name: 'Omegarevyen',
        href: revueRoutes.frontpage.href,
        icon: faMasksTheater,
        needsCapabilities: () => [{ capability: revueFrontpageCapabilities.mainRevueInfo.read }],
    },
    {
        key: 'career',
        name: 'Karriere',
        href: careerRoutes.frontpage.href, //purposly notredirectToMainDomain - keeping current domain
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
        href: docsRoutes.frontpage.href,
        icon: faFileLines,
        needsCapabilities: () => [{ capability: docsCapabilities.checkExist }],
    },
    {
        key: 'admin',
        name: 'Administrasjon',
        href: adminRoutes.frontpage.href,
        icon: faTools,
        needsCapabilities: ({ session }) => adminNavDef.needsCapabilities(session),
    },
])
