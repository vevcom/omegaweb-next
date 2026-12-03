'use client'
import { LinkField, LinkSubSubmitter } from './linkSubSubmitter'
import type { CmsLink } from '@/prisma-generated-pn-types'

/**
 * The link's editor, in a pop-up opened from the pencil drawn over the link in edit mode. The owner's
 * submitter around the link saves it.
 */
export default function CmsLinkEditor({ cmsLink }: { cmsLink: CmsLink }) {
    return (
        <LinkSubSubmitter
            params={{ linkId: cmsLink.id }}
            defaultValues={{ text: cmsLink.text, url: cmsLink.url }}
            submitText="Endre lenke"
            refreshOnSuccess
            editMode="overlay"
        >
            <LinkField kind="string" name="text" label="Tekst" />
            <LinkField kind="string" name="url" label="URL" />
        </LinkSubSubmitter>
    )
}
