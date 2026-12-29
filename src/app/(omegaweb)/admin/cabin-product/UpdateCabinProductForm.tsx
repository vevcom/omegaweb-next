import { CreateCabinProductSubmitter } from './CabinProductSubmitters'
import { Form } from '@/components/Form/Form'

export function UpdateCabinProductForm() {
    return <Form.Form
        submitter={CreateCabinProductSubmitter}
        closePopUpOnSuccess
        submitText="Opprett nytt produkt"
        defaultValues={{ type: 'BED', amount: 1 }}
        refreshOnSuccess
    />
}
