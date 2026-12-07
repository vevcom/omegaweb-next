'use client'
import { CreateHighlightSubmitter } from './HighlightSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { CareerFrontpageHighlightTargets } from '@/services/careers/frontpage/highlights/types'

const popUpKey = 'CreateCareerFrontpageHighlight'

export default function CreateHighlight({ targets }: { targets: CareerFrontpageHighlightTargets }) {
    return (
        <AddHeaderItemPopUp popUpKey={popUpKey}>
            <Form.Form
                submitter={CreateHighlightSubmitter}
                props={{ targets }}
                defaultValues={{ eventId: null, jobAdId: null }}
                title="Ny fremheving"
                submitText="Lag"
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            />
        </AddHeaderItemPopUp>
    )
}
