'use client'
import { DestroyMailAddressExternalSubmitter, UpdateMailAddressExternalSubmitter } from './MailAddressExternalSubmitters'
import { CreateMailingListExternalRelationOfExternalSubmitter } from './MailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailingList } from '@/prisma-generated-pn-types'
import type { MailFlowObject } from '@/services/mail/types'

export default function EditMailAddressExternal({
    config,
    id,
    data,
    mailingLists,
}: {
    config: MailServerPagesConfig,
    id: number,
    data: MailFlowObject,
    mailingLists: MailingList[],
}) {
    const focusedExternal = data.mailaddressExternal.find(external => external.id === id)
    if (!focusedExternal) throw new Error('Fant ikke den eksterne adressen')

    const connectedListIds = new Set(data.mailingList.map(list => list.id))
    const availableLists = mailingLists.filter(list => !connectedListIds.has(list.id))

    return <>
        <Form.Form
            submitter={Submitter.bind(UpdateMailAddressExternalSubmitter, { params: { id: focusedExternal.id } })}
            defaultValues={{ address: focusedExternal.address, description: focusedExternal.description ?? '' }}
            title="Rediger ekstern adresse"
            submitText="Oppdater"
            refreshOnSuccess
        />

        {availableLists.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateMailingListExternalRelationOfExternalSubmitter, {
                authorizerData: { listVisibility: ownersNotKnownHere },
            })}
            defaultValues={{ mailAddressExternalId: focusedExternal.id }}
            title="Sett på e-postliste"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableLists.map(list => ({ value: list.id, label: list.name })) }}
        />}

        <Form.Form
            submitter={Submitter.bind(DestroyMailAddressExternalSubmitter, { params: { id: focusedExternal.id } })}
            navigateWith={config}
            submitText="Slett adressen"
            submitColor="error"
            confirmation={{
                confirm: true,
                text: 'Er du sikker på at du vil slette denne eksterne adressen? Dette kan ikke angres.',
            }}
        />
    </>
}
