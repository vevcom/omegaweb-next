import CmsParagraphEditor from './CmsParagraphEditor'
import CmsParagraphEditorForm from './CmsParagraphEditorForm'
import { ParagraphEditor } from './DeclaredParagraphEditor'
import { htmlContentClassName } from './htmlContentClassName'
import { sanitizeHtml } from '@/lib/html/sanitizeHtml'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import React from 'react'
import type { CmsParagraph as CmsParagraphT } from '@/prisma-generated-pn-types'
import type { UpdateCmsParagraphAction } from '@/cms/paragraphs/types'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'

/**
 * In edit mode the paragraph is edited in its place, by `ParagraphEditor` inside the owner's submitter,
 * which an owner in the contract form places around the paragraph, or by the editor of before, given
 * the owner's `updateCmsParagraphAction` and what it allows.
 */
export type PropTypes = {
    cmsParagraph: CmsParagraphT
    className?: string
} & (
    | { updateCmsParagraphAction: UpdateCmsParagraphAction, allowed: AllowedCapabilities<'edit'> }
    | { updateCmsParagraphAction?: undefined, allowed?: undefined }
)

export default function CmsParagraph({ cmsParagraph, className, updateCmsParagraphAction, allowed }: PropTypes) {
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
            {updateCmsParagraphAction ? (
                <CmsParagraphEditor
                    allowed={allowedToJsObject(allowed)}
                    editor={<CmsParagraphEditorForm
                        cmsParagraph={cmsParagraph}
                        updateCmsParagraphAction={updateCmsParagraphAction}
                    />}
                >
                    {read}
                </CmsParagraphEditor>
            ) : (
                <ParagraphEditor cmsParagraph={cmsParagraph}>{read}</ParagraphEditor>
            )}
        </div>
    )
}
