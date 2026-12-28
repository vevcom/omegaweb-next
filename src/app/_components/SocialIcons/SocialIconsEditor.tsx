'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { forEachSocialPlatform, socialPlatforms } from '@/services/socialIcons/constants'
import { socialIconsContract } from '@/services/socialIcons/contract'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { SocialInputs } from '@/services/socialIcons/types'

const UpdateSocialIconsSubmitter = Submitter.fromContract({ entry: socialIconsContract.update }, ({ Field }) => <>
    {Object.values(socialPlatforms).map(({ field, name, example }) => (
        <Field key={field} kind="string" name={field} label={`${name}, som ${example}`} />
    ))}
</>)

/** The editor of the icons, in a pop-up opened from the pencil drawn over them in edit mode. */
export default function SocialIconsEditor({ inputs, capability }: {
    inputs: SocialInputs,
    capability: ClientCapabilities.Of<typeof socialIconsContract.update>,
}) {
    return (
        <Form.Form
            submitter={Submitter.setCapability(UpdateSocialIconsSubmitter, capability)}
            defaultValues={forEachSocialPlatform(({ field }) => inputs[field] ?? '')}
            title="Sosiale medier"
            submitText="Lagre"
            refreshOnSuccess
            editMode="overlay"
            className="min-w-[min(24rem,80vw)]"
        />
    )
}
