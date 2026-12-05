'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { CmsLinkSubmitter } from './CmsLinkSubmitter'
import type { CmsLink } from '@/prisma-generated-pn-types'
import type { Rule } from '@/services/serviceContract'

/** The link's editor, in a pop-up opened from the pencil drawn over the link in edit mode. */
export default function CmsLinkEditor<EntryRule extends Rule, ImplementationParams>({ cmsLink, submitter }: {
    cmsLink: CmsLink,
    submitter: Form.BoundSubmitters<CmsLinkSubmitter<EntryRule, ImplementationParams>>,
}) {
    return (
        <Form.Form
            submitter={submitter}
            params={{ linkId: cmsLink.id }}
            defaultValues={{ text: cmsLink.text, url: cmsLink.url }}
            submitText="Endre lenke"
            refreshOnSuccess
            editMode="overlay"
        />
    )
}
