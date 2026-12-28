'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { socialPlatforms } from '@/services/socialIcons/constants'
import { socialIconsContract } from '@/services/socialIcons/contract'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { SocialLinks } from '@/services/socialIcons/types'

const platforms = Object.values(socialPlatforms)

const UpdateSocialIconsSubmitter = Submitter.fromContract({ entry: socialIconsContract.update }, ({ Field }) => <>
    {platforms.map(({ platform, name }) => (
        <Field key={platform} kind="string" name={platform} label={name} />
    ))}
</>)

/** The editor of the icons, in a pop-up opened from the pencil drawn over them in edit mode. */
export default function SocialIconsEditor({ links, capability }: {
    links: SocialLinks,
    capability: ClientCapabilities.Of<typeof socialIconsContract.update>,
}) {
    return (
        <Form.Form
            submitter={Submitter.setCapability(UpdateSocialIconsSubmitter, capability)}
            defaultValues={Object.fromEntries(platforms.map(({ platform }) => [platform, links[platform] ?? '']))}
            title="Sosiale medier"
            submitText="Lagre"
            refreshOnSuccess
            editMode="overlay"
            className="min-w-[min(24rem,80vw)]"
        />
    )
}
