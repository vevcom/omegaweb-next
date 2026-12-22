import UserSettingsForm from './UserProfileSettingsForm'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import ChangeEmailForm from './ChangeEmailForm'
import { ChangeEmailSubmitter } from './ChangeEmailSubmitters'
import AdminUserSettingsForm from './AdminUserSettingsForm'
import ChangeClassForm from './ChangeClassForm'
import { ChangeClassSubmitter } from './ChangeClassSubmitters'
import { UpdateUserProfileSubmitter, UpdateUserSubmitter } from './UserSettingsSubmitters'
import ManageUserStudyProgrammes from './ManageUserStudyProgrammes'
import ArchiveUserForm from './ArchiveUserForm'
import { ArchiveUserSubmitter } from './ArchiveUserSubmitters'
import { UpdateProfileImageSubmitter } from './ProfileImageSubmitters'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import Image from '@/components/Image/Image'
import { ParagraphEditor, UpdateParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { userOperations } from '@/services/users/operations'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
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
    capabilities: () => ({
        manageStudyProgrammes: { capability: studyProgrammeCapabilities.update },
    }),
    render: ({ data, allowed }) => {
        const { profile, studyProgrammes, privateUser, ownAccount } = data
        const profileImage = Submitter.bind(UpdateProfileImageSubmitter, {
            authorizerData: { userField: { username: profile.user.username } },
        })
        const bio = ClientCapabilities.bind(ClientCapabilities.under(userClientCapabilities, 'updateBioParagraphContent'), {
            implementationParams: { userId: profile.user.id },
            authorizerData: { userId: profile.user.id },
        })

        return (
            <div className="flex flex-col gap-2">
                <Form.Allowed submitter={profileImage}>
                    <UserProfileSettingsCard>
                        <h2>Profilbilde</h2>
                        <div className="flex flex-wrap items-start gap-[1em]">
                            <Image width={300} image={profile.user.image} alt={profile.user.image.alt} />
                            <Form.Form
                                submitter={Submitter.bind(profileImage, { params: { username: profile.user.username } })}
                                className="w-fit!"
                                submitText="Last opp"
                                refreshOnSuccess
                            />
                        </div>
                    </UserProfileSettingsCard>
                </Form.Allowed>
                <Form.Allowed submitter={Submitter.setCapability(UpdateParagraphSubmitter, bio)}>
                    <UserProfileSettingsCard>
                        <h2>Bio</h2>
                        <ParagraphEditor capability={bio} cmsParagraph={profile.user.bioParagraph} standing />
                    </UserProfileSettingsCard>
                </Form.Allowed>
                {privateUser && (
                    <Form.Allowed
                        submitter={Submitter.bind(UpdateUserProfileSubmitter, {
                            authorizerData: { userField: { username: profile.user.username } },
                        })}
                    >
                        <UserProfileSettingsCard>
                            <UserSettingsForm user={privateUser} emailDomain={DomainContext.mailDomainOf(Site.root)} />
                        </UserProfileSettingsCard>
                    </Form.Allowed>
                )}
                {privateUser && (
                    <Form.Allowed
                        submitter={Submitter.bind(ChangeEmailSubmitter, { authorizerData: { userId: profile.user.id } })}
                    >
                        <UserProfileSettingsCard>
                            <ChangeEmailForm user={privateUser} />
                        </UserProfileSettingsCard>
                    </Form.Allowed>
                )}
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
                <Form.Allowed
                    submitter={Submitter.bind(ArchiveUserSubmitter, { authorizerData: { userId: profile.user.id } })}
                >
                    <UserProfileSettingsCard>
                        <ArchiveUserForm userId={profile.user.id} ownAccount={ownAccount} />
                    </UserProfileSettingsCard>
                </Form.Allowed>
            </div>
        )
    },
})

export default page
export { generateMetadata }
