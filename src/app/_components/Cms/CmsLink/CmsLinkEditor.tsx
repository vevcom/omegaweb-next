'use client'
import { UpdateLinkSubmitter } from './CmsLinkSubmitter'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/capabilities/clientCapabilities'
import type { cmsLinkContract } from '@/cms/links/contract'
import type { CmsLink } from '@/prisma-generated-pn-types'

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
