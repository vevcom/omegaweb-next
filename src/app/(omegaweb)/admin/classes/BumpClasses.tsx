import { BumpClassesSubmitter } from './bumpClassesSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

export default function BumpClasses() {
    return (
        <Form.Form
            submitter={BumpClassesSubmitter}
            refreshOnSuccess
            submitText="Rykk opp klassene"
            confirmation={{
                confirm: true,
                text: 'Dette rykker alle studenter opp én klasse. Er du sikker på at du vil fortsette?'
            }}
        />
    )
}
