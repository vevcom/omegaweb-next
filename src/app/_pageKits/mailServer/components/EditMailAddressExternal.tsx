'use client'
import {
    DestroyMailAddressExternalSubmitter,
    UpdateMailAddressExternalField,
    UpdateMailAddressExternalSubmitter,
} from './mailAddressExternalSubmitters'

import Form from '@/components/Form/Form'
import { SelectNumber } from '@/components/UI/Select'
import { createMailingListExternalRelationAction } from '@/services/mail/actions'
import useSiteRouter from '@/hooks/useSiteRouter'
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
    const { refresh } = useSiteRouter()

    const focusedExternal = data.mailaddressExternal.find(external => external.id === id)
    if (!focusedExternal) throw new Error('Fant ikke den eksterne adressen')

    const connectedListIds = new Set(data.mailingList.map(list => list.id))
    const availableLists = mailingLists.filter(list => !connectedListIds.has(list.id))

    return <>
        <UpdateMailAddressExternalSubmitter
            params={{ id: focusedExternal.id }}
            defaultValues={{ address: focusedExternal.address, description: focusedExternal.description ?? '' }}
            title="Rediger ekstern adresse"
            submitText="Oppdater"
        >
            <UpdateMailAddressExternalField kind="string" name="address" label="Adresse" />
            <UpdateMailAddressExternalField kind="string" name="description" label="Beskrivelse" />
        </UpdateMailAddressExternalSubmitter>

        {availableLists.length > 0 && <Form
            title="Sett på e-postliste"
            submitText="Legg til"
            action={createMailingListExternalRelationAction}
            successCallback={refresh}
        >
            <input type="hidden" name="mailAddressExternalId" value={focusedExternal.id} />
            <SelectNumber
                options={availableLists.map(list => ({ value: list.id, label: list.name }))}
                name="mailingListId"
                label="E-postliste"
            />
        </Form>}

        <DestroyMailAddressExternalSubmitter
            params={{ id: focusedExternal.id }}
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
