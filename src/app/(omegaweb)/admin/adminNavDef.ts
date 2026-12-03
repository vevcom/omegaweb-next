import { userAuth } from '@/services/users/auth'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { omegaMailServerLinks } from '@/app/(omegaweb)/admin/mail/links'
import { revueAdminLinks } from '@/app/(revue)/revue/(static-theme)/admin/links'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { mailServerNavCapabilities } from '@/pageKits/mailServer/navCapabilities'
import { dotCapabilities } from '@/capabilities/dots/capabilities'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'
import { cabinBookingAuth } from '@/services/cabin/booking/auth'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import { lockerLocationCapabilities } from '@/capabilities/lockers/locations/capabilities'
import { manualReviewCapabilities } from '@/capabilities/ledger/transactions/manualReviews/capabilities'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { omegaOrderCapabilities } from '@/capabilities/omegaOrder/capabilities'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { cabinPricePeriodCapabilities } from '@/capabilities/cabin/pricePeriod/capabilities'
import { cabinReleasePeriodCapabilities } from '@/capabilities/cabin/releasePeriod/capabilities'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { defineGroupedNavDef } from '@/lib/navDef/groupedNavDef'
import { appHref } from '@/lib/sites/href'
import {
    faChild,
    faKey,
    faUser,
    faUserGroup,
    faPaperPlane,
    faEnvelopesBulk,
    faDotCircle,
    faHouse,
    faListDots,
    faMoneyBillWave,
} from '@fortawesome/free-solid-svg-icons'
import type { NavAuthorizer } from '@/lib/navDef/navDef'
import type { AnyCapabilityRequest } from '@/auth/authorizer/capabilities'
import type { SessionMaybeUser } from '@/auth/session/Session'

/**
 * The admin pages, grouped and in the order the sidebar shows them, keyed by their path under `/admin`.
 *
 * Each item has one authorizer per thing the page lets you administer. They are the administering
 * authorizers rather than the reading ones on purpose: reads are routinely granted as default
 * permissions, and a read alone would put the admin button in front of everyone.
 *
 * Being let in says nothing about which parts of a page to render. That is the page's own job: it
 * re-runs the authorizers it cares about against the session.
 */
export const adminNavDef = defineGroupedNavDef([
    {
        header: { icon: faUser, title: 'Brukere' },
        items: [
            {
                key: 'users',
                name: 'Brukere',
                href: appHref('/admin/users'),
                needsCapabilities: () => [{ capability: userCapabilities.create }],
            },
            {
                key: 'users/archived',
                name: 'Arkiverte brukere',
                href: appHref('/admin/users/archived'),
                authorizers: () => [userAuth.readArchivedPage],
            },
        ],
    },
    {
        header: { icon: faChild, title: 'Opptak og tilstand' },
        items: [
            {
                key: 'admission',
                name: 'Opptak',
                href: appHref('/admin/admission'),
                needsCapabilities: ({ session }) => [
                    { capability: omegaMembershipGroupCapabilities.updateUserLevel },
                    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
                    {
                        capability: admissionCapabilities.createTrial,
                        authorizerData: session.user ? { callerId: session.user.id } : null,
                    },
                ],
            },
            {
                key: 'state-of-omega',
                name: 'Omegas tilstand',
                href: appHref('/admin/state-of-omega'),
                needsCapabilities: () => [{ capability: omegaOrderCapabilities.create }],
            },
        ],
    },
    {
        header: { icon: faUserGroup, title: 'Grupper' },
        items: [
            {
                key: 'classes',
                name: 'Klasser',
                href: appHref('/admin/classes'),
                needsCapabilities: () => [
                    { capability: classCapabilities.bumpClasses },
                    { capability: classCapabilities.changeClassOfUser },
                ],
            },
            {
                key: 'committees',
                name: 'Komitéer',
                href: appHref('/admin/committees'),
                needsCapabilities: () => [
                    { capability: committeeCapabilities.create },
                    { capability: committeeCapabilities.update, authorizerData: { pensioned: false } },
                ],
            },
            {
                key: 'interest-groups',
                name: 'Interessegrupper',
                href: appHref('/admin/interest-groups'),
                needsCapabilities: () => [{ capability: interestGroupCapabilities.create }],
            },
            {
                key: 'omega-membership-groups',
                name: 'Medlemsgrupper',
                href: appHref('/admin/omega-membership-groups'),
                needsCapabilities: () => [
                    { capability: omegaMembershipGroupCapabilities.updateUserLevel },
                    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
                ],
            },
            {
                key: 'study-programmes',
                name: 'Studieprogrammer',
                href: appHref('/admin/study-programmes'),
                needsCapabilities: () => [
                    { capability: studyProgrammeCapabilities.create },
                    { capability: studyProgrammeCapabilities.update },
                ],
            },
            {
                key: 'manual-groups',
                name: 'Andre grupper',
                href: appHref('/admin/manual-groups'),
                needsCapabilities: () => [
                    { capability: manualGroupCapabilities.create },
                    { capability: manualGroupCapabilities.update, authorizerData: { pensioned: false } },
                ],
            },
            {
                key: 'revue-sub-groups',
                name: 'Revyundergrupper',
                href: revueAdminLinks.groups(),
                needsCapabilities: () => [{ capability: revueGroupCapabilities.readMany }],
            },
            {
                key: 'chat-spaces',
                name: 'Chatområder',
                href: appHref('/admin/chat-spaces'),
                needsCapabilities: () => [{ capability: manualChatSpaceCapabilities.readAll }],
            },
        ],
    },
    {
        header: { icon: faKey, title: 'Tilgangsstyring' },
        items: [
            {
                key: 'group-permissions',
                name: 'Gruppetilganger',
                href: appHref('/admin/group-permissions'),
                needsCapabilities: () => [{ capability: permissionCapabilities.updateGroupPermission }],
            },
            {
                key: 'default-permissions',
                name: 'Standardtilganger',
                href: appHref('/admin/default-permissions'),
                needsCapabilities: () => [{ capability: permissionCapabilities.updateDefaultPermissions }],
            },
            {
                key: 'api-keys',
                name: 'API-nøkler',
                href: appHref('/admin/api-keys'),
                needsCapabilities: () => [{ capability: apiKeyCapabilities.readMany }],
            },
        ],
    },
    {
        header: { icon: faPaperPlane, title: 'Varslinger' },
        items: [
            {
                key: 'notification-channels',
                name: 'Varslingskanaler',
                href: appHref('/admin/notification-channels'),
                needsCapabilities: () => [
                    { capability: manualNotificationChannelCapabilities.create },
                    { capability: manualNotificationChannelCapabilities.update },
                ],
            },
            {
                key: 'send-notification',
                name: 'Send varsel',
                href: appHref('/admin/send-notification'),
                needsCapabilities: () => [{ capability: manualNotificationChannelCapabilities.createNotification }],
            },
        ],
    },
    {
        header: { icon: faEnvelopesBulk, title: 'E-posttjener' },
        items: [
            {
                key: 'mail/mailingList',
                name: 'E-postlister',
                href: omegaMailServerLinks.part('mailingList'),
                needsCapabilities: mailServerNavCapabilities,
            },
            {
                key: 'mail/alias',
                name: 'E-postalias',
                href: omegaMailServerLinks.part('alias'),
                needsCapabilities: mailServerNavCapabilities,
            },
            {
                key: 'mail/mailaddressExternal',
                name: 'Eksterne adresser',
                href: omegaMailServerLinks.part('mailaddressExternal'),
                needsCapabilities: mailServerNavCapabilities,
            },
        ],
    },
    {
        header: { icon: faDotCircle, title: 'Prikker' },
        items: [
            {
                key: 'dots',
                name: 'Prikker',
                href: appHref('/admin/dots'),
                needsCapabilities: () => [
                    { capability: dotCapabilities.update },
                    { capability: dotCapabilities.destroy },
                ],
            },
            {
                key: 'dots-freeze-periods',
                name: 'Frysperioder',
                href: appHref('/admin/dots-freeze-periods'),
                needsCapabilities: () => [
                    { capability: dotFreezePeriodCapabilities.create },
                    { capability: dotFreezePeriodCapabilities.update },
                ],
            },
        ],
    },
    {
        header: { icon: faHouse, title: 'Heutte' },
        items: [
            {
                key: 'cabin-periods',
                name: 'Perioder',
                href: appHref('/admin/cabin-periods'),
                needsCapabilities: () => [
                    { capability: cabinReleasePeriodCapabilities.readMany },
                    { capability: cabinPricePeriodCapabilities.readMany },
                ],
            },
            {
                key: 'cabin-product',
                name: 'Produkter',
                href: appHref('/admin/cabin-product'),
                needsCapabilities: () => [{ capability: cabinProductCapabilities.create }],
            },
            {
                key: 'cabin-booking',
                name: 'Bookinger',
                href: appHref('/admin/cabin-booking'),
                authorizers: () => [cabinBookingAuth.readMany],
            },
        ],
    },
    {
        header: { icon: faMoneyBillWave, title: 'Økonomi' },
        items: [
            {
                key: 'accounts',
                name: 'Kontoer',
                href: appHref('/admin/accounts'),
                needsCapabilities: () => [{ capability: ledgerAccountCapabilities.readPage }],
            },
            {
                key: 'ledger-review',
                name: 'Trenger oppfølging',
                href: appHref('/admin/ledger-review'),
                needsCapabilities: () => [{ capability: manualReviewCapabilities.readOpen }],
            },
        ],
    },
    {
        header: { icon: faListDots, title: 'Annet' },
        items: [
            {
                key: 'promo',
                name: 'Promo',
                href: appHref('/admin/promo'),
                needsCapabilities: () => [{ capability: promoCapabilities.readAll }],
            },
            {
                key: 'licenses',
                name: 'Lisenser',
                href: appHref('/admin/licenses'),
                needsCapabilities: () => [
                    { capability: licenseCapabilities.create },
                    { capability: licenseCapabilities.update },
                ],
            },
            {
                key: 'flairs',
                name: 'Flairs',
                href: appHref('/admin/flairs'),
                needsCapabilities: () => [
                    { capability: flairCapabilities.create },
                    { capability: flairCapabilities.update },
                ],
            },
            {
                key: 'lockers',
                name: 'Skap',
                href: appHref('/admin/lockers'),
                needsCapabilities: () => [
                    { capability: lockerCapabilities.create },
                    { capability: lockerLocationCapabilities.create },
                ],
            },
            {
                key: 'components',
                // A showcase with nothing of its own to administer: it is for whoever administers
                // anything else, and must not be what puts the admin button in front of someone.
                name: 'Komponenter',
                href: appHref('/admin/components'),
                authorizers: ({ session }) => authorizersOfOtherPages(session),
                needsCapabilities: ({ session }) => capabilitiesOfOtherPages(session),
            },
        ],
    },
])

function authorizersOfOtherPages(session: SessionMaybeUser): Promise<NavAuthorizer[]> {
    return adminNavDef.authorizers(session, { except: 'components' })
}

function capabilitiesOfOtherPages(session: SessionMaybeUser): Promise<AnyCapabilityRequest[]> {
    return adminNavDef.needsCapabilities(session, { except: 'components' })
}
