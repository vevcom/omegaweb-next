import { DestroyManualGroupSubmitter } from './ManualGroupSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    id: number,
    name: string,
    pensioned: boolean,
}

export default function DestroyManualGroup({ id, name, pensioned }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(DestroyManualGroupSubmitter, { params: { id }, authorizerData: { pensioned } })}
            refreshOnSuccess
            submitText="Slett"
            submitColor="error"
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil slette gruppen ${name}? Alle medlemskap forsvinner med den.`
            }}
        />
    )
}
