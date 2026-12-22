'use client'
import { CreateMailingListGroupRelationOfGroupSubmitter } from './MailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailFlowObject } from '@/services/mail/types'
import type { MailingList } from '@/prisma-generated-pn-types'

export default function EditGroup({
    id,
    data,
    mailingLists
}: {
    id: number,
    data: MailFlowObject,
    mailingLists: MailingList[]
}) {
    const connectedListIds = new Set(data.mailingList.map(list => list.id))
    const availableLists = mailingLists.filter(list => !connectedListIds.has(list.id))

    return <>
        {availableLists.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateMailingListGroupRelationOfGroupSubmitter, {
                authorizerData: { listVisibility: ownersNotKnownHere, groupId: id },
            })}
            defaultValues={{ groupId: id }}
            title="Sett på e-postliste"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableLists.map(list => ({ value: list.id, label: list.name })) }}
        />}
    </>
}
