'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { cmsLinkContract } from '@/cms/links/contract'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { CmsLink } from '@/prisma-generated-pn-types'

const UpdateLinkSubmitter = Submitter.fromContract({ entry: cmsLinkContract.update }, ({ Field }) => <>
    <Field kind="string" name="text" label="Tekst" />
    <Field kind="string" name="url" label="URL" />
</>)

/** The link's editor, in a pop-up opened from the pencil drawn over the link in edit mode. */
export default function CmsLinkEditor({ cmsLink, capability }: {
    cmsLink: CmsLink,
    capability: ClientCapabilities.Of<typeof cmsLinkContract.update>,
}) {
    const submitter = Submitter.setCapability(UpdateLinkSubmitter, capability)

    return (
        <Form.Form
            submitter={Submitter.bind(submitter, { params: { linkId: cmsLink.id } })}
            defaultValues={{ text: cmsLink.text, url: cmsLink.url }}
            submitText="Endre lenke"
            refreshOnSuccess
            editMode="overlay"
        />
    )
}
