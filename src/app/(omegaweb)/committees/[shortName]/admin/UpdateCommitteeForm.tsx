import { UpdateCommitteeField, UpdateCommitteeSubmitter } from './committeeSubmitters'
import { appHref } from '@/lib/sites/href'

type PropTypes = {
    id: number,
    name: string,
    shortName: string,
    pensioned: boolean,
}

export default function UpdateCommitteeForm({ id, name, shortName, pensioned }: PropTypes) {
    return (
        <UpdateCommitteeSubmitter
            params={{ id }}
            authorizerData={{ pensioned }}
            defaultValues={{ name, shortName }}
            submitText="Lagre"
            refreshOnSuccess
            navigateWith={appHref('/committees')}
        >
            <UpdateCommitteeField kind="string" name="name" label="Navn" />
            <UpdateCommitteeField kind="string" name="shortName" label="Kortnavn" />
        </UpdateCommitteeSubmitter>
    )
}
