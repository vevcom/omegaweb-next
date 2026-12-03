'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsParagraphContract } from '@/cms/paragraphs/contract'
import type { CmsParagraph } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

export const {
    Submitter: ParagraphSubSubmitter,
    Field: ParagraphField,
    Allowed: ParagraphAllowed,
} = Form.SubSubmitter({
    subContract: cmsParagraphContract.updateContent,
})

/**
 * The editor of a paragraph in edit mode, as a form that saves itself, and the paragraph as it is read,
 * its children, otherwise. It is placed inside the submitter an owner makes with
 * `ParagraphSubSubmitter.implement`, which saves it and decides who may.
 */
export function ParagraphEditor({ cmsParagraph, children }: {
    cmsParagraph: Pick<CmsParagraph, 'id' | 'contentMd' | 'contentHtml'>,
    children: ReactNode,
}) {
    return (
        <ParagraphSubSubmitter
            params={{ paragraphId: cmsParagraph.id }}
            editMode
            fallback={children}
            defaultValues={{ markdown: cmsParagraph.contentMd }}
            autosave
            errorRoom={false}
            refreshOnSuccess
        >
            <ParagraphField
                kind="richText"
                name="markdown"
                label="Innhold"
                defaultHtml={cmsParagraph.contentHtml}
                errorRoom={false}
            />
            <Form.SaveStatus />
        </ParagraphSubSubmitter>
    )
}
