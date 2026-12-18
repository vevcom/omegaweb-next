import { ParagraphEditor } from './DeclaredParagraphEditor'
import { htmlContentClassName } from './htmlContentClassName'
import { sanitizeHtml } from '@/lib/html/sanitizeHtml'
import React from 'react'
import type { CmsParagraph as CmsParagraphT } from '@/prisma-generated-pn-types'

/**
 * In edit mode the paragraph is edited in its place, by `ParagraphEditor` inside the owner's submitter,
 * which the owner places around the paragraph.
 */
export type PropTypes = {
    cmsParagraph: CmsParagraphT
    className?: string
}

export default function CmsParagraph({ cmsParagraph, className }: PropTypes) {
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
            <ParagraphEditor cmsParagraph={cmsParagraph}>{read}</ParagraphEditor>
        </div>
    )
}
