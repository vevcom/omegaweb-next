'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { cmsParagraphContract } from '@/cms/paragraphs/contract'
import type { CmsParagraph } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

/** The paragraph's form, which saves itself, and shows where its save is. */
export const UpdateParagraphSubSubmitter = Form.SubSubmitter(
    { subContract: cmsParagraphContract.updateContent },
    ({ Field }) => ({ defaultHtml }: { defaultHtml: string }) => <>
        <Field kind="richText" name="markdown" label="Innhold" defaultHtml={defaultHtml} errorRoom={false} />
        <Form.SaveStatus />
    </>,
)

/**
 * The editor of a paragraph in edit mode, as a form that saves itself, and the paragraph as it is read,
 * its children, otherwise. `standing` shows it outside edit mode too, on a page whose purpose is
 * editing, such as the user's settings, and nothing to one who may not. The owner's capability of the
 * paragraph saves it and decides who may.
 */
export function ParagraphEditor({
    capability,
    cmsParagraph,
    standing,
    children,
}: {
    capability: Form.BoundCapability<typeof cmsParagraphContract.updateContent>,
    cmsParagraph: Pick<CmsParagraph, 'id' | 'contentMd' | 'contentHtml'>,
} & (
    | { standing?: false, children: ReactNode }
    | { standing: true, children?: undefined }
)) {
    const submitter = Form.implement(UpdateParagraphSubSubmitter, capability)

    return (
        <Form.Form
            submitter={Form.bind(submitter, { params: { paragraphId: cmsParagraph.id } })}
            props={{ defaultHtml: cmsParagraph.contentHtml }}
            editMode={standing ? undefined : true}
            fallback={children}
            defaultValues={{ markdown: cmsParagraph.contentMd }}
            autosave
            errorRoom={false}
            refreshOnSuccess
        />
    )
}
