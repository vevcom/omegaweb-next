'use client'
import { Form } from '@/components/Form/Declared/Form'
import { articleSectionContract } from '@/cms/articleSections/contract'

/** How a section is shown: each button of its toolbar is one of these, sending the one value it sets. */
export const {
    Submitter: SectionUpdateSubSubmitter,
    Field: SectionUpdateField,
    Editable: SectionUpdateEditable,
} = Form.SubSubmitter({
    subContract: articleSectionContract.update,
})

export const { Submitter: AddPartSubSubmitter, Field: AddPartField } = Form.SubSubmitter({
    subContract: articleSectionContract.addPart,
})

export const { Submitter: RemovePartSubSubmitter, Field: RemovePartField } = Form.SubSubmitter({
    subContract: articleSectionContract.removePart,
})
