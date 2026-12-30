import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { UpdateProfileImageSubmitter } from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/ProfileImageSubmitters'
import UserProfileSettingsCard from '@/app/(omegaweb)/users/[username]/(user-pages)/settings/UserProfileSettingsCard'
import Image from '@/components/Image/Image'
import { ParagraphEditor, UpdateParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import SocialIconsEditor, { UpdateSocialIconsSubmitter } from '@/components/SocialIcons/SocialIconsEditor'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

/** What others see of the user on the profile: the picture, the bio and the links to other platforms. */
const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'edit-profile', session)
        return { profile }
    },
    metadata: () => ({ title: 'Rediger profil' }),
    render: ({ data: { profile } }) => {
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
            </div>
        )
    },
})

export default page
export { generateMetadata }
