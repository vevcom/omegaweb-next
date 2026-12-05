'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsParagraphContract } from '@/cms/paragraphs/contract'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { CmsParagraph } from '@/prisma-generated-pn-types'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/** The paragraph's form, which saves itself, and shows where its save is. */
const UpdateParagraphSubSubmitter = Form.NewSubSubmitter(
    { subContract: cmsParagraphContract.updateContent },
    ({ Field }) => ({ defaultHtml }: { defaultHtml: string }) => <>
        <Field kind="richText" name="markdown" label="Innhold" defaultHtml={defaultHtml} errorRoom={false} />
        <Form.SaveStatus />
    </>,
)

/**
 * The editor of a paragraph in edit mode, as a form that saves itself, and the paragraph as it is read,
 * its children, otherwise. `standing` shows it outside edit mode too, on a page whose purpose is
 * editing, such as the user's settings, and nothing to one who may not. The owner's submitter of the
 * paragraph saves it and decides who may.
 */
export function ParagraphEditor<EntryRule extends Rule, ImplementationParams>({
    submitter,
    cmsParagraph,
    standing,
    children,
}: {
    submitter: Form.BoundSubmitters<CmsParagraphSubmitter<EntryRule, ImplementationParams>>,
    cmsParagraph: Pick<CmsParagraph, 'id' | 'contentMd' | 'contentHtml'>,
} & (
    | { standing?: false, children: ReactNode }
    | { standing: true, children?: undefined }
)) {
    return (
        <Form.Form
            submitter={submitter}
            params={{ paragraphId: cmsParagraph.id }}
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

/** An owner's submitter of a paragraph, from the capability of its implementation of the paragraph's update. */
export function implementCmsParagraphSubmitter<EntryRule extends Rule, ImplementationParams = never>(
    capability: ImplementedCapability<typeof cmsParagraphContract.updateContent, EntryRule, ImplementationParams>,
): CmsParagraphSubmitter<EntryRule, ImplementationParams> {
    const update = UpdateParagraphSubSubmitter.implement(capability)
    return update
}

export type CmsParagraphSubmitter<EntryRule extends Rule, ImplementationParams> = Form.ImplementedSubmitter<
    typeof cmsParagraphContract.updateContent,
    EntryRule,
    ImplementationParams,
    never,
    { defaultHtml: string }
>
