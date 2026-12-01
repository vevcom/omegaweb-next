'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsParagraphContract } from '@/cms/paragraphs/contract'
import type { CmsParagraph } from '@/prisma-generated-pn-types'

export const { Submitter: ParagraphSubSubmitter, Field: ParagraphField } = Form.SubSubmitter({
    subContract: cmsParagraphContract.updateContent,
})

/**
 * The editor of a paragraph, as a form that saves itself. It is placed inside the submitter an owner
 * makes with `ParagraphSubSubmitter.implement`, which saves it.
 */
export function ParagraphEditor({ cmsParagraph }: {
    cmsParagraph: Pick<CmsParagraph, 'id' | 'contentMd' | 'contentHtml'>,
}) {
    return (
        <ParagraphSubSubmitter
            params={{ paragraphId: cmsParagraph.id }}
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
