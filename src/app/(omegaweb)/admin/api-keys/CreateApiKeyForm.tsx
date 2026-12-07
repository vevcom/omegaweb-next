import { CreateApiKeySubmitter } from './ApiKeySubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { PopUpKeyType } from '@/contexts/PopUp'

type PropTypes = {
    popUpKey: PopUpKeyType
}

/**
 * Component for creating a new API key
 * @param popUpKey - Used to know the popUp to use after the form is submitted and the key has displayed
 * @returns
 */
export default function CreateApiKeyForm({ popUpKey }: PropTypes) {
    return (
        <Form.Form
            submitter={CreateApiKeySubmitter}
            title="Lag en ny nøkkel"
            className="min-w-[50vw] grid grid-cols-2"
            refreshOnSuccess
            closePopUpOnSuccess={popUpKey}
            closePopUpDelayMs={20_000}
        />
    )
}
