import { ParagraphEditor } from './DeclaredParagraphEditor'
import { htmlContentClassName } from './htmlContentClassName'
import { sanitizeHtml } from '@/lib/html/sanitizeHtml'
import React from 'react'
import type { cmsParagraphContract } from '@/cms/paragraphs/contract'
import type { CmsParagraph as CmsParagraphT } from '@/prisma-generated-pn-types'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

/** In edit mode the paragraph is edited in its place, by `ParagraphEditor` with the owner's capability of it. */
export type PropTypes = {
    cmsParagraph: CmsParagraphT
    capability: ClientCapabilities.Of<typeof cmsParagraphContract.updateContent>
    className?: string
}

export default function CmsParagraph({
    cmsParagraph,
    capability,
    className = '',
}: PropTypes) {
    const read = cmsParagraph.contentHtml ? (
        <div
            className={htmlContentClassName}
            // Sanitized again on the way out, not only when written: older rows, and the
            // html imported from OmegaWeb Basic, never passed through it.
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(cmsParagraph.contentHtml) }}
        />
    ) : (
        <i>Her var det ikke noe innhold</i>
    )

    return (
        <div className={`
            w-full relative
            ${className}
        `}>
            <ParagraphEditor capability={capability} cmsParagraph={cmsParagraph}>{read}</ParagraphEditor>
        </div>
    )
}
