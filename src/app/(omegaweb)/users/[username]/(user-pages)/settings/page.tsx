import UserSettingsForm from './UserProfileSettingsForm'
import ChangeEmailForm from './ChangeEmailForm'
import ArchiveUserForm from './ArchiveUserForm'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { PageOperationArgs } from '@/app/ServerPage'

/**
 * What the brotherhood holds about the user and the user may change: the personal details, the
 * e-mail, and archiving one's own account. An administrator may change the first two for them.
 */
const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'settings', session)

        const privateUser = runCapability(session, {
            capability: userCapabilities.read,
            authorizerData: { userField: { id: profile.user.id } },
        }).authorized
            ? await userServerCapabilities.read({ params: { id: profile.user.id } })
            : null

        return { profile, privateUser, ownAccount: session.user?.id === profile.user.id }
    },
    metadata: () => ({ title: 'Personalia' }),
    render: ({ data: { profile, privateUser, ownAccount } }) => (
        <div className="flex flex-col gap-2">
            {privateUser && (
                <UserSettingsForm user={privateUser} emailDomain={DomainContext.mailDomainOf(Site.root)} />
            )}
            {privateUser && <ChangeEmailForm user={privateUser} />}
            {/* Another's account is archived from the page that administrates them. */}
            {ownAccount && <ArchiveUserForm userId={profile.user.id} ownAccount />}
        </div>
    ),
})

export default page
export { generateMetadata }
