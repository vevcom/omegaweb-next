import UserSettingsForm from './UserProfileSettingsForm'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import ChangeEmailForm from './ChangeEmailForm'
import { ChangeEmailAllowed } from './changeEmailSubmitters'
import AdminUserSettingsForm from './AdminUserSettingsForm'
import ChangeClassForm from './ChangeClassForm'
import { ChangeClassAllowed } from './changeClassSubmitters'
import { UpdateUserAllowed, UpdateUserProfileAllowed } from './userSettingsSubmitters'
import ManageUserStudyProgrammes from './ManageUserStudyProgrammes'
import ArchiveUserForm from './ArchiveUserForm'
import { ArchiveUserAllowed } from './archiveUserSubmitters'
import {
    UpdateProfileImageAllowed,
    UpdateProfileImageField,
    UpdateProfileImageSubmitter,
} from './profileImageSubmitters'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import Image from '@/components/Image/Image'
import CmsParagraphEditorForm from '@/components/Cms/CmsParagraph/CmsParagraphEditorForm'
import { updateUserBioParagraphContentAction } from '@/capabilities/users/actions'
import { userCapabilities } from '@/capabilities/users/capabilities'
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
        updateBio: { capability: userCapabilities.updateBioParagraphContent, authorizerData: { userId: profile.user.id } },
        manageStudyProgrammes: { capability: studyProgrammeCapabilities.update },
    }),
    render: ({ data, allowed }) => {
        const { profile, studyProgrammes, privateUser, ownAccount } = data

        return (
            <div className="flex flex-col gap-2">
                <UpdateProfileImageAllowed authorizerData={{ userField: { username: profile.user.username } }}>
                    <UserProfileSettingsCard>
                        <h2>Profilbilde</h2>
                        <div className="flex flex-wrap items-start gap-[1em]">
                            <Image width={300} image={profile.user.image} alt={profile.user.image.alt} />
                            <UpdateProfileImageSubmitter
                                params={{ username: profile.user.username }}
                                authorizerData={{ userField: { username: profile.user.username } }}
                                className="w-fit!"
                                submitText="Last opp"
                                refreshOnSuccess
                            >
                                <UpdateProfileImageField kind="file" name="imageFile" label="Velg bilde" accept="image/*" />
                            </UpdateProfileImageSubmitter>
                        </div>
                    </UserProfileSettingsCard>
                </UpdateProfileImageAllowed>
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
                {privateUser && (
                    <UpdateUserProfileAllowed authorizerData={{ userField: { username: profile.user.username } }}>
                        <UserProfileSettingsCard>
                            <UserSettingsForm user={privateUser} emailDomain={DomainContext.mailDomainOf(Site.root)} />
                        </UserProfileSettingsCard>
                    </UpdateUserProfileAllowed>
                )}
                {privateUser && (
                    <ChangeEmailAllowed authorizerData={{ userId: profile.user.id }}>
                        <UserProfileSettingsCard>
                            <ChangeEmailForm user={privateUser} />
                        </UserProfileSettingsCard>
                    </ChangeEmailAllowed>
                )}
                <UpdateUserAllowed>
                    <UserProfileSettingsCard>
                        <AdminUserSettingsForm user={profile.user} />
                    </UserProfileSettingsCard>
                </UpdateUserAllowed>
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
