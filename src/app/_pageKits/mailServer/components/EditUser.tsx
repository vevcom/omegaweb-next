'use client'
import { CreateMailingListUserRelationOfUserSubmitter } from './MailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailFlowObject } from '@/services/mail/types'
import type { MailingList } from '@/prisma-generated-pn-types'

export default function EditUser({
    id,
    data,
    mailingLists
}: {
    id: number,
    data: MailFlowObject,
    mailingLists: MailingList[]
}) {
    const focusedUser = data.user.find(user => user.id === id)
    if (!focusedUser) throw new Error('Fant ikke brukeren')

    // Lists the user is on via a group are still selectable - a direct relation outlives the
    // group membership. Only already-direct relations are left out.
    const directListIds = new Set(data.mailingList.filter(list => list.direct).map(list => list.id))
    const availableLists = mailingLists.filter(list => !directListIds.has(list.id))

    return <>
        {availableLists.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateMailingListUserRelationOfUserSubmitter, {
                authorizerData: { listVisibility: ownersNotKnownHere, userId: focusedUser.id },
            })}
            defaultValues={{ userId: focusedUser.id }}
            title="Sett på e-postliste"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableLists.map(list => ({ value: list.id, label: list.name })) }}
        />}
    </>
}
