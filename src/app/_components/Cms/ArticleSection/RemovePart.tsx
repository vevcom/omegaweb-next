'use client'
import { RemovePartSubmitter } from './ArticleSectionSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/capabilities/clientCapabilities'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { ArticleSectionPart } from '@/cms/articleSections/types'

type PropTypes = {
    capability: ClientCapabilities.Of<typeof articleSectionContract.removePart>,
    part: ArticleSectionPart,
    articleSectionName: string,
}

/** Removes a part of a section. The first click asks, on the button itself, and the second removes. */
export default function RemovePart({ capability, part, articleSectionName }: PropTypes) {
    const submitter = Submitter.setCapability(RemovePartSubmitter, capability)

    return (
        <Form.Form
            submitter={Submitter.bind(submitter, { params: { articleSectionName } })}
            editMode
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
        />
    )
}
