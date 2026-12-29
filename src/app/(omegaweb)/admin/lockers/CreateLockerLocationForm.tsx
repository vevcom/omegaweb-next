import { CreateLockerLocationSubmitter } from './LockerLocationSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'

export default function CreateLockerLocationForm() {
    return (
        <Form.Form
            submitter={CreateLockerLocationSubmitter}
            title={texts.newLockerLocation}
            refreshOnSuccess
            closePopUpOnSuccess="create_locker_location"
        />
    )
}
