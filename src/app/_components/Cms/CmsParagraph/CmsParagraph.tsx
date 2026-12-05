import { ParagraphEditor } from './DeclaredParagraphEditor'
import { htmlContentClassName } from './htmlContentClassName'
import { sanitizeHtml } from '@/lib/html/sanitizeHtml'
import React from 'react'
import type { CmsParagraphSubmitter } from './DeclaredParagraphEditor'
import type { CmsParagraph as CmsParagraphT } from '@/prisma-generated-pn-types'
import type { Form } from '@/components/Form/Declared/Form'
import type { Rule } from '@/services/serviceContract'

/** In edit mode the paragraph is edited in its place, by `ParagraphEditor` with the owner's submitter of it. */
export type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    cmsParagraph: CmsParagraphT
    submitter: Form.BoundSubmitters<CmsParagraphSubmitter<EntryRule, ImplementationParams>>
    className?: string
}

export default function CmsParagraph<EntryRule extends Rule, ImplementationParams>({
    cmsParagraph,
    submitter,
    className,
}: PropTypes<EntryRule, ImplementationParams>) {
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
            <ParagraphEditor submitter={submitter} cmsParagraph={cmsParagraph}>{read}</ParagraphEditor>
        </div>
    )
}
