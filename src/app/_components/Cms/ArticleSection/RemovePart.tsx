'use client'
import { RemovePartSubSubmitter } from './ArticleSectionSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { ArticleSectionPart } from '@/cms/articleSections/types'

type PropTypes = {
    capability: Form.BoundCapability<typeof articleSectionContract.removePart>,
    part: ArticleSectionPart,
    articleSectionName: string,
}

/** Removes a part of a section. The first click asks, on the button itself, and the second removes. */
export default function RemovePart({ capability, part, articleSectionName }: PropTypes) {
    const submitter = Form.implement(RemovePartSubSubmitter, capability)

    return (
        <Form.Form
            submitter={Form.bind(submitter, { params: { articleSectionName } })}
            editMode
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
        />
    )
}
