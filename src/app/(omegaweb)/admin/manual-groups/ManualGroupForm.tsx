import {
    CreateManualGroupField,
    CreateManualGroupSubmitter,
    UpdateManualGroupField,
    UpdateManualGroupSubmitter,
} from './manualGroupSubmitters'
import type { ManualGroup } from '@/prisma-generated-pn-types'

type PropTypes = {
    manualGroup?: ManualGroup & { group: { pensioned: boolean } }
}

export default function ManualGroupForm({ manualGroup }: PropTypes) {
    if (manualGroup === undefined) {
        return (
            <CreateManualGroupSubmitter title="Opprett gruppe" submitText="Opprett" refreshOnSuccess>
                <CreateManualGroupField kind="string" name="name" label="Navn" />
                <CreateManualGroupField kind="string" name="shortName" label="Kortnavn" />
            </CreateManualGroupSubmitter>
        )
    }

    return (
        <UpdateManualGroupSubmitter
            params={{ id: manualGroup.id }}
            authorizerData={{ pensioned: manualGroup.group.pensioned }}
            defaultValues={{ name: manualGroup.name, shortName: manualGroup.shortName }}
            title="Oppdater gruppe"
            submitText="Oppdater"
            refreshOnSuccess
        >
            <UpdateManualGroupField kind="string" name="name" label="Navn" />
            <UpdateManualGroupField kind="string" name="shortName" label="Kortnavn" />
        </UpdateManualGroupSubmitter>
    )
}
