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
 * its children, otherwise. `standing` shows it outside edit mode too, on a page whose purpose is
 * editing, such as the user's settings, and nothing to one who may not. It is placed inside the
 * submitter an owner makes with `ParagraphSubSubmitter.implement`, which saves it and decides who may.
 */
export function ParagraphEditor({ cmsParagraph, standing, children }: {
    cmsParagraph: Pick<CmsParagraph, 'id' | 'contentMd' | 'contentHtml'>,
} & (
    | { standing?: false, children: ReactNode }
    | { standing: true, children?: undefined }
)) {
    return (
        <ParagraphSubSubmitter
            params={{ paragraphId: cmsParagraph.id }}
            editMode={standing ? undefined : true}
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
