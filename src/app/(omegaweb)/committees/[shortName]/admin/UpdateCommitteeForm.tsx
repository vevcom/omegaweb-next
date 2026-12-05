import { UpdateCommitteeSubmitter } from './CommitteeSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { appHref } from '@/lib/sites/href'

type PropTypes = {
    id: number,
    name: string,
    shortName: string,
    pensioned: boolean,
}

export default function UpdateCommitteeForm({ id, name, shortName, pensioned }: PropTypes) {
    return (
        <Form.Form
            submitter={UpdateCommitteeSubmitter}
            params={{ id }}
            authorizerData={{ pensioned }}
            defaultValues={{ name, shortName }}
            submitText="Lagre"
            refreshOnSuccess
            navigateWith={appHref('/committees')}
        />
    )
}
