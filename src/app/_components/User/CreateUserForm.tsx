import { CreateUserSubmitter } from './CreateUserSubmitters'
import { Form } from '@/components/Form/Form'

type PropTypes = {
    className?: string,
    closePopUpOnSuccess?: boolean,
}

export default function CreateUserForm({ className = '', closePopUpOnSuccess }: PropTypes) {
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
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
        </div>
    )
}
