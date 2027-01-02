import { CreateApiKeySubmitter } from './ApiKeySubmitters'
import { Form } from '@/components/Form/Form'

export default function CreateApiKeyForm() {
    return (
        <Form.Form
            submitter={CreateApiKeySubmitter}
            title="Lag en ny nøkkel"
            className="min-w-[50vw] grid grid-cols-2"
            refreshOnSuccess
            closePopUpOnSuccess
            closePopUpDelayMs={20_000}
        />
    )
}
