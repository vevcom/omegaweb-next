'use client'
import { CreateMailingListGroupRelationField, CreateMailingListGroupRelationSubmitter } from './mailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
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
        {availableLists.length > 0 && <CreateMailingListGroupRelationSubmitter
            authorizerData={{ listVisibility: ownersNotKnownHere, groupId: id }}
            defaultValues={{ groupId: id }}
            title="Sett på e-postliste"
            submitText="Legg til"
            refreshOnSuccess
        >
            <CreateMailingListGroupRelationField kind="hidden" name="groupId" label="Gruppe" />
            <CreateMailingListGroupRelationField
                kind="select"
                name="mailingListId"
                label="E-postliste"
                options={availableLists.map(list => ({ value: list.id, label: list.name }))}
            />
        </CreateMailingListGroupRelationSubmitter>}
    </>
}
