'use client'
import { CreateHighlightSubmitter } from './HighlightSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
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
                title={texts.newHighlight}
                submitText={texts.create}
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            />
        </AddHeaderItemPopUp>
    )
}
