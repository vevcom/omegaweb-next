import { userCapabilities } from '@/capabilities/users/capabilities'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import { dotCapabilities } from '@/capabilities/dots/capabilities'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { chatUserCapabilities } from '@/capabilities/chat/users/capabilities'
import { omegaIdCapabilities } from '@/capabilities/omegaid/capabilities'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import { notificationSubscriptionCapabilities } from '@/capabilities/notifications/subscription/capabilities'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { defineNavDef } from '@/lib/navDef/navDef'
import { appHref } from '@/lib/sites/href'
import {
    faCalendarCheck,
    faCircleDot,
    faComments,
    faEnvelope,
    faHatWizard,
    faIdCard,
    faKey,
    faMoneyBill,
    faPaperPlane,
    faQrcode,
    faSliders,
    faSwatchbook,
    faUser,
    faUsers,
} from '@fortawesome/free-solid-svg-icons'

/** The user a page is about - everything a page's authorizers are allowed to key off. */
export type UserNavSubject = {
    username: string,
    userId: number,
    /** Read only for one who may open every account, whom the link to the user's is for. */
    ledgerAccountId?: number,
}

/**
 * The pages that make up a user's own corner of the site, in two navs and in the order they are
 * shown, with `all` for what goes for both.
 *
 * Each item has one authorizer per thing the page lets you do, as a page you can do something on is
 * a page worth a link. The page then decides which of its parts to render, since being able to do
 * one thing there says nothing about the rest.
 */
export function userNavDef({ username, userId, ledgerAccountId }: UserNavSubject) {
    /**
     * What being a member is about: who you are, your ID, your money, your standing and your groups.
     * Shown in the island at the bottom of every user page.
     */
    const membership = defineNavDef([
        {
            key: 'profile',
            name: 'Profil',
            href: omegaLinks.user({ username }),
            icon: faUser,
            needsCapabilities: () => [
                { capability: userCapabilities.readProfile, authorizerData: { userField: { username } } },
            ],
        },
        {
            key: 'omegaid',
            name: 'Omega-ID',
            href: omegaLinks.userPage({ username }, 'omegaid'),
            icon: faQrcode,
            needsCapabilities: () => [{ capability: omegaIdCapabilities.generate, authorizerData: { userId } }],
        },
        {
            key: 'registrations',
            name: 'Påmeldinger',
            href: omegaLinks.userPage({ username }, 'registrations'),
            icon: faCalendarCheck,
            needsCapabilities: () => [
                { capability: eventRegistrationCapabilities.readUpcomingOfUser, authorizerData: { userId } },
            ],
        },
        {
            key: 'mail',
            // Your address and the aliases you receive mail on: yours alone, as the mail is. A user
            // admin gets in to change the address, and sees no aliases.
            name: 'E-post',
            href: omegaLinks.userPage({ username }, 'mail'),
            icon: faEnvelope,
            needsCapabilities: () => [
                { capability: userCapabilities.vevenMailAddress.update },
                { capability: mailAliasCapabilities.readReceived, authorizerData: { userId } },
            ],
        },
        {
            key: 'chat',
            name: 'Chat',
            href: omegaLinks.userPage({ username }, 'chat'),
            icon: faComments,
            needsCapabilities: () => [{ capability: chatUserCapabilities.readSpaces, authorizerData: { userId } }],
        },
        {
            key: 'account',
            // The page only ever shows the session user's own account.
            name: 'Konto',
            href: omegaLinks.userPage({ username }, 'account'),
            icon: faMoneyBill,
            needsCapabilities: () => [
                { capability: stripeCustomerCapabilities.createSetupIntent, authorizerData: { userId } },
            ],
        },
        {
            key: 'membership-status',
            // Reading the trials is the floor: the level itself is on the profile anyway, so it is the
            // trials - and being able to act on them - that make this page worth opening.
            name: 'Medlemsstatus',
            href: omegaLinks.userPage({ username }, 'membership-status'),
            icon: faIdCard,
            needsCapabilities: ({ session }) => [
                { capability: omegaMembershipGroupCapabilities.updateUserLevel },
                { capability: omegaMembershipGroupCapabilities.updateUserOrder },
                { capability: admissionCapabilities.readTrial, authorizerData: { userId } },
                {
                    capability: admissionCapabilities.createTrial,
                    authorizerData: session.user ? { callerId: session.user.id } : null,
                },
            ],
        },
        {
            key: 'groups',
            // Every group type guards its own memberships, and any one of them is something to show.
            name: 'Grupper',
            href: omegaLinks.userPage({ username }, 'groups'),
            icon: faUsers,
            needsCapabilities: () => [
                { capability: omegaMembershipGroupCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: classCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: studyProgrammeCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: committeeCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: interestGroupCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: manualGroupCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
                { capability: revueSubGroupCapabilities.groupType.readMembershipsOfUser, authorizerData: { userId } },
            ],
        },
        {
            key: 'dots',
            name: 'Prikker',
            href: omegaLinks.userPage({ username }, 'dots'),
            icon: faCircleDot,
            needsCapabilities: () => [
                { capability: dotCapabilities.readForUser, authorizerData: { userId } },
                { capability: dotCapabilities.create, authorizerData: { userId } },
            ],
        },
    ])

    /**
     * How the user is set up on the site: its settings, what it may do and its flairs, which is also
     * where administrators manage someone. Shown on the profile as one settings button under the log
     * out button, which unfolds into these.
     */
    const settings = defineNavDef([
        {
            key: 'settings',
            name: 'Generelt',
            href: omegaLinks.userSettings({ username }),
            icon: faSliders,
            needsCapabilities: () => [
                { capability: userCapabilities.updateProfile, authorizerData: { userField: { username } } },
                { capability: userCapabilities.updateProfileImage, authorizerData: { userField: { username } } },
                { capability: userCapabilities.update },
                { capability: userCapabilities.updateBioParagraphContent, authorizerData: { userId } },
                { capability: classCapabilities.changeClassOfUser },
                { capability: studyProgrammeCapabilities.update },
                { capability: userCapabilities.registerNewEmail, authorizerData: { userId } },
            ],
        },
        {
            key: 'notifications',
            name: 'Varslinger',
            href: omegaLinks.userNotifications({ username }),
            icon: faPaperPlane,
            needsCapabilities: () => [
                { capability: notificationSubscriptionCapabilities.read, authorizerData: { userId } },
                { capability: notificationSubscriptionCapabilities.update, authorizerData: { userId } },
            ],
        },
        {
            key: 'theme',
            name: 'Tema',
            href: omegaLinks.userPage({ username }, 'theme'),
            icon: faSwatchbook,
            needsCapabilities: () => [
                { capability: userCapabilities.updateTheme, authorizerData: { userField: { username } } },
            ],
        },
        {
            key: 'permissions',
            name: 'Tilganger',
            href: omegaLinks.userPage({ username }, 'permissions'),
            icon: faKey,
            needsCapabilities: () => [{
                capability: permissionCapabilities.readPermissionsOfUser,
                authorizerData: { userId },
            }],
        },
        {
            key: 'flairs',
            name: 'Kapper',
            href: omegaLinks.userPage({ username }, 'flairs'),
            icon: faHatWizard,
            needsCapabilities: () => [{ capability: flairCapabilities.assignToUser }],
        },
        ...(ledgerAccountId === undefined ? [] : [{
            key: 'ledger-account' as const,
            // Offered on the terms of the list of accounts, which leads to the same page.
            name: 'Administrer konto',
            href: appHref(`/admin/accounts/${ledgerAccountId}`),
            icon: faMoneyBill,
            needsCapabilities: () => [{ capability: ledgerAccountCapabilities.readPage }],
        }]),
    ])

    return { membership, settings, all: defineNavDef([...membership.items, ...settings.items]) }
}

/**
 * The keys of the pages under a user, which are their paths there. The profile is the user itself, and the
 * page an administrator opens the account on is not under the user.
 */
export type UserNavPath = Exclude<
    Parameters<ReturnType<typeof userNavDef>['all']['authorize']>[0],
    'profile' | 'ledger-account'
>
