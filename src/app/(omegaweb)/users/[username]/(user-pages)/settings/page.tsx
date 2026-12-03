import UserSettingsForm from './UserProfileSettingsForm'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import ChangeEmailForm from './ChangeEmailForm'
import { ChangeEmailAllowed } from './changeEmailSubmitters'
import AdminUserSettingsForm from './AdminUserSettingsForm'
import ChangeClassForm from './ChangeClassForm'
import { ChangeClassAllowed } from './changeClassSubmitters'
import ManageUserStudyProgrammes from './ManageUserStudyProgrammes'
import ArchiveUserForm from './ArchiveUserForm'
import { ArchiveUserAllowed } from './archiveUserSubmitters'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import Image from '@/components/Image/Image'
import CmsParagraphEditorForm from '@/components/Cms/CmsParagraph/CmsParagraphEditorForm'
import Form from '@/components/Form/Form'
import FileInput from '@/components/UI/FileInput'
import { updateUserProfileImageAction } from '@/services/users/actions'
import { updateUserBioParagraphContentAction } from '@/capabilities/users/actions'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { userAuth } from '@/services/users/auth'
import { userOperations } from '@/services/users/operations'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import { configureAction } from '@/services/configureAction'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { PageOperationArgs } from '@/app/ServerPage'

/**
 * The first cards are what the user may change about themselves, which an administrator may change
 * for them as well. The rest is for administrators only.
 */
const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'settings', session)

        // Study programme membership normally comes from Feide. Putting someone on one by hand is
        // an administrator's job, so the form only shows for one - the actions check per programme
        // anyway.
        const studyProgrammes = runCapabilities(session, {
            manage: { capability: studyProgrammeCapabilities.update },
        }).manage.authorized
            ? await studyProgrammeOperations.readMany({})
            : []
        const privateUser = runCapabilities(session, {
            read: { capability: userCapabilities.read, authorizerData: { userField: { id: profile.user.id } } },
        }).read.authorized
            ? await userOperations.read({ params: { id: profile.user.id } })
            : null

        return { profile, studyProgrammes, privateUser, ownAccount: session.user?.id === profile.user.id }
    },
    capabilities: ({ profile }) => ({
        updateProfile: {
            capability: userCapabilities.updateProfile,
            authorizerData: { userField: { username: profile.user.username } },
        },
        updateBio: { capability: userCapabilities.updateBioParagraphContent, authorizerData: { userId: profile.user.id } },
        updateImage: userAuth.updateProfileImage.data({
            userField: { username: profile.user.username }
        }),
        updateUser: { capability: userCapabilities.update },
        manageStudyProgrammes: { capability: studyProgrammeCapabilities.update },
    }),
    render: ({ data, allowed }) => {
        const { profile, studyProgrammes, privateUser, ownAccount } = data

        return (
            <div className="flex flex-col gap-2">
                {allowed.updateImage.authorized && (
                    <UserProfileSettingsCard>
                        <h2>Profilbilde</h2>
                        <div className="flex flex-wrap items-start gap-[1em]">
                            <Image width={300} image={profile.user.image} alt={profile.user.image.alt} />
                            <Form
                                className="w-fit!"
                                submitText="Last opp"
                                action={configureAction(
                                    updateUserProfileImageAction,
                                    { params: { username: profile.user.username } }
                                )}
                                refreshOnSuccess
                            >
                                <FileInput label="Velg bilde" name="imageFile" color="primary" accept="image/*" />
                            </Form>
                        </div>
                    </UserProfileSettingsCard>
                )}
                {allowed.updateBio.authorized && (
                    <UserProfileSettingsCard>
                        <h2>Bio</h2>
                        <CmsParagraphEditorForm
                            cmsParagraph={profile.user.bioParagraph}
                            updateCmsParagraphAction={configureAction(
                                updateUserBioParagraphContentAction,
                                { implementationParams: { userId: profile.user.id } }
                            )}
                        />
                    </UserProfileSettingsCard>
                )}
                {privateUser && allowed.updateProfile.authorized && (
                    <UserProfileSettingsCard>
                        <UserSettingsForm user={privateUser} emailDomain={DomainContext.mailDomainOf(Site.root)} />
                    </UserProfileSettingsCard>
                )}
                {privateUser && (
                    <ChangeEmailAllowed authorizerData={{ userId: profile.user.id }}>
                        <UserProfileSettingsCard>
                            <ChangeEmailForm user={privateUser} />
                        </UserProfileSettingsCard>
                    </ChangeEmailAllowed>
                )}
                {allowed.updateUser.authorized && (
                    <UserProfileSettingsCard>
                        <AdminUserSettingsForm user={profile.user} />
                    </UserProfileSettingsCard>
                )}
                <ChangeClassAllowed>
                    <UserProfileSettingsCard>
                        <ChangeClassForm
                            userId={profile.user.id}
                            currentLevel={profile.class?.level ?? null}
                        />
                    </UserProfileSettingsCard>
                </ChangeClassAllowed>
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
                <ArchiveUserAllowed authorizerData={{ userId: profile.user.id }}>
                    <UserProfileSettingsCard>
                        <ArchiveUserForm userId={profile.user.id} ownAccount={ownAccount} />
                    </UserProfileSettingsCard>
                </ArchiveUserAllowed>
            </div>
        )
    },
})

export default page
export { generateMetadata }
