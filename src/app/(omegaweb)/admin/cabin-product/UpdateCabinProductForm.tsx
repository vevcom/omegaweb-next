import { CreateCabinProductSubmitter } from './CabinProductSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

export function UpdateCabinProductForm() {
    return <Form.Form
        submitter={CreateCabinProductSubmitter}
        submitText="Opprett nytt produkt"
        defaultValues={{ type: 'BED', amount: 1 }}
    />
}
