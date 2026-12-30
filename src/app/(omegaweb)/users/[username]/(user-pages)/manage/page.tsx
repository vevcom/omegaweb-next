import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import AdminUserSettingsForm from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/AdminUserSettingsForm'
import ArchiveUserForm from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/ArchiveUserForm'
import ChangeClassForm from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/ChangeClassForm'
import { ChangeClassSubmitter } from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/ChangeClassSubmitters'
import ManageUserStudyProgrammes from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/ManageUserStudyProgrammes'
import UserProfileSettingsCard from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/UserProfileSettingsCard'
import { UpdateUserSubmitter } from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/UserSettingsSubmitters'
import { Form } from '@/components/Form/Form'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { studyProgrammeServerCapabilities } from '@/capabilities/groups/studyProgrammes/serverCapabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

/** What an administrator changes about a user: the name, the class, the study programmes, and archiving them. */
const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'manage', session)

        // Study programme membership normally comes from Feide. Putting someone on one by hand is
        // an administrator's job, so the form only shows for one - the actions check per programme
        // anyway.
        const studyProgrammes = runCapability(session, { capability: studyProgrammeCapabilities.update }).authorized
            ? await studyProgrammeServerCapabilities.readMany({})
            : []

        return { profile, studyProgrammes, ownAccount: session.user?.id === profile.user.id }
    },
    capabilities: () => ({
        manageStudyProgrammes: { capability: studyProgrammeCapabilities.update },
    }),
    metadata: () => ({ title: 'Administrer bruker' }),
    render: ({ data: { profile, studyProgrammes, ownAccount }, allowed }) => (
        <div className="flex flex-col gap-2">
            <Form.Allowed submitter={UpdateUserSubmitter}>
                <UserProfileSettingsCard>
                    <AdminUserSettingsForm user={profile.user} />
                </UserProfileSettingsCard>
            </Form.Allowed>
            <Form.Allowed submitter={ChangeClassSubmitter}>
                <UserProfileSettingsCard>
                    <ChangeClassForm
                        userId={profile.user.id}
                        currentLevel={profile.class?.level ?? null}
                    />
                </UserProfileSettingsCard>
            </Form.Allowed>
            {allowed.manageStudyProgrammes.authorized && (
                <UserProfileSettingsCard>
                    <ManageUserStudyProgrammes
                        userId={profile.user.id}
                        studyProgrammes={studyProgrammes}
                        memberships={profile.groups.activeStudyProgrammes.map(({ groupId, order }) => ({
                            groupId,
                            order,
                        }))}
                    />
                </UserProfileSettingsCard>
            )}
            {/* One's own account is archived from the personal details. */}
            {!ownAccount && <ArchiveUserForm userId={profile.user.id} ownAccount={false} />}
        </div>
    ),
})

export default page
export { generateMetadata }
