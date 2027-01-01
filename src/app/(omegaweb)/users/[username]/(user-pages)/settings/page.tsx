import UserSettingsForm from './UserProfileSettingsForm'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import ChangeEmailForm from './ChangeEmailForm'
import AdminUserSettingsForm from './AdminUserSettingsForm'
import ChangeClassForm from './ChangeClassForm'
import { ChangeClassSubmitter } from './ChangeClassSubmitters'
import { UpdateUserSubmitter } from './UserSettingsSubmitters'
import ManageUserStudyProgrammes from './ManageUserStudyProgrammes'
import ArchiveUserForm from './ArchiveUserForm'
import { UpdateProfileImageSubmitter } from './ProfileImageSubmitters'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import Image from '@/components/Image/Image'
import { ParagraphEditor, UpdateParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import SocialIconsEditor, { UpdateSocialIconsSubmitter } from '@/components/SocialIcons/SocialIconsEditor'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { studyProgrammeServerCapabilities } from '@/capabilities/groups/studyProgrammes/serverCapabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'

/**
 * The first cards are what the user may change about themselves, which an administrator may change
 * for them as well. The rest is for administrators only.
 */
const { page, generateMetadata } = serverPage({
    route: userRoutes.user.settings,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'settings', session)

        // Study programme membership normally comes from Feide. Putting someone on one by hand is
        // an administrator's job, so the form only shows for one who may also read the programmes to
        // pick from - the actions check per programme anyway.
        const managesStudyProgrammes = runCapability(session, { capability: studyProgrammeCapabilities.update }).authorized
            && runCapability(session, { capability: studyProgrammeCapabilities.readMany }).authorized
        const studyProgrammes = managesStudyProgrammes ? await studyProgrammeServerCapabilities.readMany({}) : null
        const privateUser = runCapability(session, {
            capability: userCapabilities.read,
            authorizerData: { userField: { id: profile.user.id } },
        }).authorized
            ? await userServerCapabilities.read({ params: { id: profile.user.id } })
            : null

        return { profile, studyProgrammes, privateUser, ownAccount: session.user?.id === profile.user.id }
    },
    render: ({ data }) => {
        const { profile, studyProgrammes, privateUser, ownAccount } = data
        const profileImage = Submitter.bind(UpdateProfileImageSubmitter, {
            authorizerData: { userField: { username: profile.user.username } },
        })
        const bio = ClientCapabilities.bind(ClientCapabilities.under(userClientCapabilities, 'updateBioParagraphContent'), {
            implementationParams: { userId: profile.user.id },
            authorizerData: { userId: profile.user.id },
        })

        const socialIcons = ClientCapabilities.bind(ClientCapabilities.under(userClientCapabilities, 'updateSocialIcons'), {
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
                <Form.Allowed submitter={Submitter.setCapability(UpdateSocialIconsSubmitter, socialIcons)}>
                    <UserProfileSettingsCard>
                        <SocialIconsEditor capability={socialIcons} inputs={profile.user.socialIcons.inputs} standing />
                    </UserProfileSettingsCard>
                </Form.Allowed>
                {privateUser && (
                    <UserSettingsForm user={privateUser} emailDomain={DomainContext.mailDomainOf(Site.root)} />
                )}
                {privateUser && <ChangeEmailForm user={privateUser} />}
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
                {studyProgrammes && (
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
                <ArchiveUserForm userId={profile.user.id} ownAccount={ownAccount} />
            </div>
        )
    },
})

export default page
export { generateMetadata }
