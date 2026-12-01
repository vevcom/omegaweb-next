import { CreateCabinProductField, CreateCabinProductSubmitter } from './cabinProductSubmitters'

export function UpdateCabinProductForm() {
    return <CreateCabinProductSubmitter
        submitText="Opprett nytt produkt"
        defaultValues={{ type: 'BED', amount: 1 }}
    >
        <CreateCabinProductField kind="hidden" name="type" label="Type" />
        <CreateCabinProductField kind="string" name="name" label="Produktnavn" />
        <CreateCabinProductField kind="number" name="amount" label="Antall på hytta" />
    </CreateCabinProductSubmitter>
}
