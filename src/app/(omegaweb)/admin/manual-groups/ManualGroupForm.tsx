import { CreateManualGroupSubmitter, UpdateManualGroupSubmitter } from './ManualGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ManualGroup } from '@/prisma-generated-pn-types'

type PropTypes = {
    manualGroup?: ManualGroup & { group: { pensioned: boolean } }
}

export default function ManualGroupForm({ manualGroup }: PropTypes) {
    if (manualGroup === undefined) {
        return (
            <Form.Form
                submitter={CreateManualGroupSubmitter}
                title="Opprett gruppe"
                submitText="Opprett"
                refreshOnSuccess
                closePopUpOnSuccess="create manual group"
            />
        )
    }

    return (
        <Form.Form
            submitter={Submitter.bind(UpdateManualGroupSubmitter, {
                params: { id: manualGroup.id },
                authorizerData: { pensioned: manualGroup.group.pensioned },
            })}
            defaultValues={{ name: manualGroup.name, shortName: manualGroup.shortName }}
            title="Oppdater gruppe"
            submitText="Oppdater"
            closePopUpOnSuccess={`update manual group ${manualGroup.id}`}
            refreshOnSuccess
        />
    )
}
