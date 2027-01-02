'use client'
import { CreateHighlightSubmitter } from './HighlightSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { CareerFrontpageHighlightTargets } from '@/services/careers/frontpage/highlights/types'

export default function CreateHighlight({ targets }: { targets: CareerFrontpageHighlightTargets }) {
    return (
        <AddHeaderItemPopUp popUpKey="CreateCareerFrontpageHighlight">
            <Form.Form
                submitter={CreateHighlightSubmitter}
                props={{ targets }}
                defaultValues={{ eventId: null, jobAdId: null }}
                title="Ny fremheving"
                submitText="Lag"
                refreshOnSuccess
                closePopUpOnSuccess
            />
        </AddHeaderItemPopUp>
    )
}
