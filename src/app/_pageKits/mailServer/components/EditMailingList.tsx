'use client'
import { mailOwners } from './mailOwnersVisibility'
import MailingListUsers from './MailingListUsers'
import { DestroyMailingListSubmitter, UpdateMailingListSubmitter } from './MailingListSubmitters'
import {
    CreateAliasMailingListRelationOfMailingListSubmitter,
    CreateMailingListExternalRelationOfMailingListSubmitter,
    CreateMailingListGroupRelationOfMailingListSubmitter,
} from './MailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
import { Form } from '@/components/Form/Declared/Form'
import { mailingListClientCapabilities } from '@/capabilities/mail/list/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailAddressExternal, MailAlias } from '@/prisma-generated-pn-types'
import type { ExpandedGroup } from '@/services/groups/types'
import type { MailFlowObject } from '@/services/mail/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

export default function EditMailingList({
    config,
    id,
    data,
    mailaliases,
    mailAddressExternal,
    groups,
    owners,
    viewerId,
    ledGroupIds,
}: {
    config: MailServerPagesConfig,
    id: number,
    data: MailFlowObject,
    mailaliases: MailAlias[],
    mailAddressExternal: MailAddressExternal[],
    groups: ExpandedGroup[],
    owners: VisibilityMatrix,
    viewerId: number | undefined,
    /** The groups the viewer leads, of which one is given to the rule of adding a group before one is picked. */
    ledGroupIds: number[],
}) {
    const focusedMailingList = data.mailingList.find(list => list.id === id)
    if (!focusedMailingList) throw new Error('Fant ikke e-postlisten')

    // Only offer what is not already connected - the flow graphic is where existing
    // connections are shown and removed.
    const connectedAliasIds = new Set(data.alias.map(alias => alias.id))
    const availableAliases = mailaliases.filter(alias => !connectedAliasIds.has(alias.id))
    const connectedGroupIds = new Set(data.group.map(group => group.id))
    const availableGroups = groups.filter(group => !connectedGroupIds.has(group.id))
    const connectedExternalIds = new Set(data.mailaddressExternal.map(external => external.id))
    const availableExternal = mailAddressExternal.filter(external => !connectedExternalIds.has(external.id))

    return <>
        <Form.Form
            submitter={Submitter.bind(UpdateMailingListSubmitter, {
                params: { id: focusedMailingList.id },
                authorizerData: { visibility: owners },
            })}
            defaultValues={{ name: focusedMailingList.name, description: focusedMailingList.description }}
            title="Rediger e-postliste"
            submitText="Oppdater"
        />

        <mailOwners.Form
            capabilities={ClientCapabilities.bind(ClientCapabilities.under(mailingListClientCapabilities, 'visibility'), {
                implementationParams: { id: focusedMailingList.id },
                authorizerData: { readMatrix: { visibility: owners }, update: { visibility: owners } },
            })}
            visibility={owners}
            visibilityId={focusedMailingList.ownerVisibilityId}
        >
            <h3 className="m-0">Eiere</h3>
        </mailOwners.Form>

        {availableAliases.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateAliasMailingListRelationOfMailingListSubmitter, {
                authorizerData: { aliasVisibility: ownersNotKnownHere, listVisibility: owners },
            })}
            defaultValues={{ mailingListId: focusedMailingList.id }}
            title="Koble til alias"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableAliases.map(alias => ({ value: alias.id, label: alias.address })) }}
        />}

        {availableGroups.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateMailingListGroupRelationOfMailingListSubmitter, {
                authorizerData: {
                    listVisibility: owners,
                    groupId: ledGroupIds.find(groupId => availableGroups.some(group => group.id === groupId))
                        ?? availableGroups[0].id,
                },
            })}
            defaultValues={{ mailingListId: focusedMailingList.id }}
            title="Legg til gruppe"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableGroups.map(group => ({ value: group.id, label: group.name })) }}
        />}

        {availableExternal.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateMailingListExternalRelationOfMailingListSubmitter, {
                authorizerData: { listVisibility: owners },
            })}
            defaultValues={{ mailingListId: focusedMailingList.id }}
            title="Legg til ekstern adresse"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableExternal.map(external => ({ value: external.id, label: external.address })) }}
        />}

        <Form.Form
            submitter={Submitter.bind(DestroyMailingListSubmitter, {
                params: { id: focusedMailingList.id },
                authorizerData: { visibility: owners },
            })}
            navigateWith={config}
            submitText="Slett e-postlisten"
            submitColor="error"
            confirmation={{
                confirm: true,
                text: 'Er du sikker på at du vil slette denne e-postlisten? Dette kan ikke angres.',
            }}
        />

        <MailingListUsers
            mailingListId={focusedMailingList.id}
            users={data.user.filter(user => user.direct)}
            owners={owners}
            viewerId={viewerId}
        />
    </>
}
