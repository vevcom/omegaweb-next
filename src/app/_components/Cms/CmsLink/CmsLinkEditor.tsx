'use client'
import { UpdateLinkSubSubmitter } from './CmsLinkSubmitter'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { cmsLinkContract } from '@/cms/links/contract'
import type { CmsLink } from '@/prisma-generated-pn-types'

/** The link's editor, in a pop-up opened from the pencil drawn over the link in edit mode. */
export default function CmsLinkEditor({ cmsLink, capability }: {
    cmsLink: CmsLink,
    capability: Form.BoundCapability<typeof cmsLinkContract.update>,
}) {
    const submitter = Form.implement(UpdateLinkSubSubmitter, capability)

    return (
        <Form.Form
            submitter={Form.bind(submitter, { params: { linkId: cmsLink.id } })}
            defaultValues={{ text: cmsLink.text, url: cmsLink.url }}
            submitText="Endre lenke"
            refreshOnSuccess
            editMode="overlay"
        />
    )
}
