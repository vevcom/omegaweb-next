import { UpdateCommitteeSubmitter } from './CommitteeSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    id: number,
    name: string,
    shortName: string,
    pensioned: boolean,
}

export default function UpdateCommitteeForm({ id, name, shortName, pensioned }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateCommitteeSubmitter, { params: { id }, authorizerData: { pensioned } })}
            defaultValues={{ name, shortName }}
            submitText={texts.save}
            refreshOnSuccess
        />
    )
}
