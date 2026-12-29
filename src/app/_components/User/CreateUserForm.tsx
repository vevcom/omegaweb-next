import { CreateUserSubmitter } from './CreateUserSubmitters'
import { Form } from '@/components/Form/Form'
import type { PopUpKeyType } from '@/contexts/PopUp'

type PropTypes = {
    className?: string,
    /** The pop-up the form stands in, where it stands in one. */
    popUpKey?: PopUpKeyType,
}

export default function CreateUserForm({ className = '', popUpKey }: PropTypes) {
    return (
        <div className={`
            w-full
            ${className}
        `}>
            <Form.Form
                submitter={CreateUserSubmitter}
                title="Lag en bruker"
                submitText="Lag bruker"
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            />
        </div>
    )
}
