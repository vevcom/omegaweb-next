import { CreateLockerLocationSubmitter } from './LockerLocationSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

export default function CreateLockerLocationForm() {
    return (
        <Form.Form
            submitter={CreateLockerLocationSubmitter}
            title="Ny skaplokasjon"
            submitText="Opprett"
            refreshOnSuccess
            closePopUpOnSuccess="create_locker_location"
        />
    )
}
