import { CreateUserField, CreateUserSubmitter } from './createUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'

type PropTypes = {
    className?: string
}

export default function CreateUserForm({ className }: PropTypes) {
    return (
        <div className={`
            ${'w-full'}
            ${className}
        `}>
            <CreateUserSubmitter title="Lag en bruker" submitText="Lag bruker" refreshOnSuccess>
                <CreateUserField kind="string" label="E-post" name="email"/>
                <CreateUserField kind="string" label="Brukernavn" name="username"/>
                <CreateUserField kind="string" label="Fornavn" name="firstname"/>
                <CreateUserField kind="string" label="Etternavn" name="lastname"/>
                <Form.Text>
                    <p>
                        Når en bruker opprettes, får brukeren tilsendt en e-post med en lenke for å fullføre registreringen.
                    </p>
                </Form.Text>
            </CreateUserSubmitter>
        </div>
    )
}
