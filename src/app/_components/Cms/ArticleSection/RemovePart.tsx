'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { ArticleSectionSubmitters } from './ArticleSectionSubmitters'
import type { ArticleSectionPart } from '@/cms/articleSections/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    submitter: Form.BoundSubmitters<ArticleSectionSubmitters<EntryRule, Rule, ImplementationParams>['removePart']>,
    part: ArticleSectionPart,
    articleSectionName: string,
}

/** Removes a part of a section. The first click asks, on the button itself, and the second removes. */
export default function RemovePart<EntryRule extends Rule, ImplementationParams>({
    submitter,
    part,
    articleSectionName,
}: PropTypes<EntryRule, ImplementationParams>) {
    return (
        <Form.Form
            submitter={submitter}
            editMode
            params={{ articleSectionName }}
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
        />
    )
}
