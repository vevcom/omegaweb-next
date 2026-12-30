import { userCapabilities } from '@/capabilities/users/capabilities'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { omegaMailServerRoutes } from '@/app/(omegaweb)/admin/mail/routes'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { mailServerNavCapabilities } from '@/pageKits/mailServer/navCapabilities'
import { dotCapabilities } from '@/capabilities/dots/capabilities'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'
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
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import { oidcRoleCapabilities } from '@/capabilities/auth/oidc/roles/capabilities'
import { oidcServiceCapabilities } from '@/capabilities/auth/oidc/services/capabilities'
import { statusOidcRoleCapabilities } from '@/capabilities/status/oidcRoles/capabilities'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { defineGroupedNavDef } from '@/lib/navDef/groupedNavDef'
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
import type { NavRequest } from '@/lib/navDef/navDef'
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
                href: adminRoutes.users.href,
                needsCapabilities: () => [{ capability: userCapabilities.create }],
            },
            {
                key: 'users/archived',
                name: 'Arkiverte brukere',
                href: adminRoutes.users.archived.href,
                needsCapabilities: () => [{ capability: userCapabilities.readArchivedPage }],
            },
        ],
    },
    {
        header: { icon: faChild, title: 'Opptak og tilstand' },
        items: [
            {
                key: 'admission',
                name: 'Opptak',
                href: adminRoutes.admissions.href,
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
                href: adminRoutes.stateOfOmega.href,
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
                href: adminRoutes.classes.href,
                needsCapabilities: () => [
                    { capability: classCapabilities.bumpClasses },
                    { capability: classCapabilities.changeClassOfUser },
                ],
            },
            {
                key: 'committees',
                name: 'Komitéer',
                href: adminRoutes.committees.href,
                needsCapabilities: () => [
                    { capability: committeeCapabilities.create },
                    { capability: committeeCapabilities.update, authorizerData: { pensioned: false } },
                ],
            },
            {
                key: 'interest-groups',
                name: 'Interessegrupper',
                href: adminRoutes.interestGroups.href,
                needsCapabilities: () => [{ capability: interestGroupCapabilities.create }],
            },
            {
                key: 'omega-membership-groups',
                name: 'Medlemsgrupper',
                href: adminRoutes.omegaMembershipGroups.href,
                needsCapabilities: () => [
                    { capability: omegaMembershipGroupCapabilities.updateUserLevel },
                    { capability: omegaMembershipGroupCapabilities.updateUserOrder },
                ],
            },
            {
                key: 'study-programmes',
                name: 'Studieprogrammer',
                href: adminRoutes.studyProgrammes.href,
                needsCapabilities: () => [
                    { capability: studyProgrammeCapabilities.create },
                    { capability: studyProgrammeCapabilities.update },
                ],
            },
            {
                key: 'manual-groups',
                name: 'Andre grupper',
                href: adminRoutes.manualGroups.href,
                needsCapabilities: () => [
                    { capability: manualGroupCapabilities.create },
                    { capability: manualGroupCapabilities.update, authorizerData: { pensioned: false } },
                ],
            },
            {
                key: 'revue-sub-groups',
                name: 'Revyundergrupper',
                href: revueAdminRoutes.groups.href,
                needsCapabilities: () => [{ capability: revueGroupCapabilities.readMany }],
            },
            {
                key: 'chat-spaces',
                name: 'Chatområder',
                href: adminRoutes.chatSpaces.href,
                needsCapabilities: () => [{ capability: manualChatSpaceCapabilities.readAll }],
            },
        ],
    },
    {
        header: { icon: faKey, title: 'Tilgangsstyring' },
        items: [
            {
                key: 'permissions-of-groups',
                name: 'Gruppetilganger',
                href: adminRoutes.permissionsOfGroups.href,
                needsCapabilities: () => [{
                    allOf: [
                        { capability: permissionCapabilities.updatePermissionsOfGroup },
                        { capability: permissionCapabilities.readNamesOfGroups },
                    ],
                }],
            },
            {
                key: 'group-permissions',
                name: 'Tilgangsoversikt',
                href: adminRoutes.groupPermissions.href,
                needsCapabilities: () => [{
                    allOf: [
                        { capability: permissionCapabilities.updatePermissionsOfGroup },
                        { capability: permissionCapabilities.readPermissionMatrixPage },
                    ],
                }],
            },
            {
                key: 'default-permissions',
                name: 'Standardtilganger',
                href: adminRoutes.defaultPermissions.href,
                needsCapabilities: () => [{ capability: permissionCapabilities.updateDefaultPermissions }],
            },
            {
                key: 'api-keys',
                name: 'API-nøkler',
                href: adminRoutes.apiKeys.href,
                needsCapabilities: () => [{ capability: apiKeyCapabilities.readMany }],
            },
            {
                key: 'oidc',
                name: 'Innlogging til andre tjenester',
                href: adminRoutes.oidc.href,
                // The page shows whoever administers a special role that role alone.
                needsCapabilities: () => [
                    {
                        allOf: [
                            { capability: oidcServiceCapabilities.readAll },
                            { capability: oidcServiceCapabilities.readSpecial },
                            { capability: oidcRoleCapabilities.readAll },
                            { capability: oidcRoleCapabilities.readSpecial },
                            { capability: oidcRoleCapabilities.groups.readGroups },
                        ],
                    },
                    {
                        allOf: [
                            { capability: statusOidcRoleCapabilities.readDetails.read },
                            { capability: statusOidcRoleCapabilities.readDetails.groups.readGroups },
                        ],
                    },
                    {
                        allOf: [
                            { capability: statusOidcRoleCapabilities.writeNotices.read },
                            { capability: statusOidcRoleCapabilities.writeNotices.groups.readGroups },
                        ],
                    },
                ],
            },
        ],
    },
    {
        header: { icon: faPaperPlane, title: 'Varslinger' },
        items: [
            {
                key: 'notification-channels',
                name: 'Varslingskanaler',
                href: adminRoutes.notificationChannels.href,
                needsCapabilities: () => [
                    { capability: manualNotificationChannelCapabilities.create },
                    { capability: manualNotificationChannelCapabilities.update },
                ],
            },
            {
                key: 'send-notification',
                name: 'Send varsel',
                href: adminRoutes.sendNotification.href,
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
                href: omegaMailServerRoutes.part({ part: 'mailingList' }).href,
                needsCapabilities: mailServerNavCapabilities,
            },
            {
                key: 'mail/alias',
                name: 'E-postalias',
                href: omegaMailServerRoutes.part({ part: 'alias' }).href,
                needsCapabilities: mailServerNavCapabilities,
            },
            {
                key: 'mail/mailaddressExternal',
                name: 'Eksterne adresser',
                href: omegaMailServerRoutes.part({ part: 'mailaddressExternal' }).href,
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
                href: adminRoutes.dots.href,
                needsCapabilities: () => [
                    { capability: dotCapabilities.update },
                    { capability: dotCapabilities.destroy },
                ],
            },
            {
                key: 'dots-freeze-periods',
                name: 'Frysperioder',
                href: adminRoutes.dotsFreezePeriods.href,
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
                href: adminRoutes.cabinPeriods.href,
                needsCapabilities: () => [
                    { capability: cabinReleasePeriodCapabilities.create },
                    { capability: cabinPricePeriodCapabilities.create },
                ],
            },
            {
                key: 'cabin-product',
                name: 'Produkter',
                href: adminRoutes.cabinProducts.href,
                needsCapabilities: () => [{ capability: cabinProductCapabilities.create }],
            },
            {
                key: 'cabin-booking',
                name: 'Bookinger',
                href: adminRoutes.cabinBookings.href,
                needsCapabilities: () => [{ capability: cabinBookingCapabilities.readMany }],
            },
        ],
    },
    {
        header: { icon: faMoneyBillWave, title: 'Økonomi' },
        items: [
            {
                key: 'accounts',
                name: 'Kontoer',
                href: adminRoutes.accounts.href,
                needsCapabilities: () => [{ capability: ledgerAccountCapabilities.readPage }],
            },
            {
                key: 'ledger-review',
                name: 'Trenger oppfølging',
                href: adminRoutes.ledgerReview.href,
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
                href: adminRoutes.promos.href,
                needsCapabilities: () => [{ capability: promoCapabilities.readAll }],
            },
            {
                key: 'licenses',
                name: 'Lisenser',
                href: adminRoutes.licenses.href,
                needsCapabilities: () => [
                    { capability: licenseCapabilities.create },
                    { capability: licenseCapabilities.update },
                ],
            },
            {
                key: 'flairs',
                name: 'Flairs',
                href: adminRoutes.flairs.href,
                needsCapabilities: () => [
                    { capability: flairCapabilities.create },
                    { capability: flairCapabilities.update },
                ],
            },
            {
                key: 'lockers',
                name: 'Skap',
                href: adminRoutes.lockers.href,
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
                href: adminRoutes.components.href,
                needsCapabilities: ({ session }) => capabilitiesOfOtherPages(session),
            },
        ],
    },
])

function capabilitiesOfOtherPages(session: SessionMaybeUser): Promise<NavRequest[]> {
    return adminNavDef.needsCapabilities(session, { except: 'components' })
}
