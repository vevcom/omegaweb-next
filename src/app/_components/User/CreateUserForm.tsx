import { CreateUserSubmitter } from './CreateUserSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

type PropTypes = {
    className?: string
}

export default function CreateUserForm({ className }: PropTypes) {
    return (
        <div className={`
            ${'w-full'}
            ${className}
        `}>
            <Form.Form submitter={CreateUserSubmitter} title="Lag en bruker" submitText="Lag bruker" refreshOnSuccess />
        </div>
    )
}
