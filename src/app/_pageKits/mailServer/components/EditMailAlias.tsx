'use client'
import { mailOwners } from './mailOwnersVisibility'
import { DestroyMailAliasSubmitter, UpdateMailAliasDescriptionSubmitter } from './MailAliasSubmitters'
import { CreateAliasMailingListRelationOfAliasSubmitter } from './MailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'

import MailAddressForm from '@/components/Mail/MailAddressForm'
import MailForwardingForm from '@/components/Mail/MailForwardingForm'
import { Form } from '@/components/Form/Declared/Form'
import { mailAliasClientCapabilities } from '@/capabilities/mail/alias/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import useAuthorizer from '@/hooks/useAuthorizer'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailAddress, MailingList } from '@/prisma-generated-pn-types'
import type { MailFlowObject } from '@/services/mail/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

export default function EditMailAlias({
    config,
    id,
    data,
    mailAddress,
    mailingLists,
    domains,
    owners,
    mailboxes,
}: {
    config: MailServerPagesConfig,
    id: number,
    data: MailFlowObject,
    /** The row of the alias's address, which says whether its mail is forwarded. */
    mailAddress: MailAddress,
    mailingLists: MailingList[],
    /** The domains an alias may be on. */
    domains: string[],
    owners: VisibilityMatrix,
    /** Whether this installation keeps a mailbox per alias, see lib/mailServerSync/constants.ts. */
    mailboxes: boolean,
}) {
    const focusedAlias = data.alias.find(alias => alias.id === id)
    if (!focusedAlias) throw new Error('Fant ikke e-postaliaset')
    const canUpdateForwarding = useAuthorizer({
        capability: mailAliasCapabilities.mailAddress.updateForwarding,
        authorizerData: { visibility: owners },
    }).authorized

    const address = ClientCapabilities.bind(ClientCapabilities.under(mailAliasClientCapabilities, 'mailAddress'), {
        implementationParams: { id: focusedAlias.id },
        authorizerData: {
            read: { visibility: owners },
            update: { visibility: owners },
            updateForwarding: { visibility: owners },
        },
    })

    const connectedListIds = new Set(data.mailingList.map(list => list.id))
    const availableLists = mailingLists.filter(list => !connectedListIds.has(list.id))

    return <>
        <MailAddressForm
            capability={ClientCapabilities.under(address, 'update')}
            mailAddressId={mailAddress.id}
            address={focusedAlias.address}
            domains={domains}
        />

        <Form.Form
            submitter={Submitter.bind(UpdateMailAliasDescriptionSubmitter, {
                params: { id: focusedAlias.id },
                authorizerData: { visibility: owners },
            })}
            defaultValues={{ description: focusedAlias.description }}
            title="Rediger beskrivelse"
            submitText="Oppdater"
        />

        {mailboxes && <div className="flex flex-col gap-2">
            <h3 className="m-0">Postkasse</h3>
            <p className="m-0 text-base-content/80">
                Et alias er til korrespondanse. Alle som mottar e-posten til aliaset, gjennom e-postlistene det
                er koblet til, leser den også i en felles postkasse i webmailen, og kan svare og sende e-post
                som aliaset derfra. Informasjon som bare skal ut til mange, sendes som et varsel.
            </p>
            {!canUpdateForwarding && <p className="m-0 text-base-content/80">
                {mailAddress.forwardsToPrivateEmail
                    ? 'E-posten videresendes også til den private e-posten til hver mottaker.'
                    : 'E-posten videresendes ikke, og leses bare i postkassen.'}
            </p>}
        </div>}

        {mailboxes && <MailForwardingForm
            capability={ClientCapabilities.under(address, 'updateForwarding')}
            mailAddressId={mailAddress.id}
            forwardsToPrivateEmail={mailAddress.forwardsToPrivateEmail}
        >
            <p className="m-0 text-base-content/80">
                Med videresending får hver mottaker også en kopi til sin private e-post. Uten leses e-posten
                bare i postkassen.
            </p>
        </MailForwardingForm>}

        <mailOwners.Form
            capabilities={ClientCapabilities.bind(ClientCapabilities.under(mailAliasClientCapabilities, 'visibility'), {
                implementationParams: { id: focusedAlias.id },
                authorizerData: { readMatrix: { visibility: owners }, update: { visibility: owners } },
            })}
            visibility={owners}
            visibilityId={focusedAlias.ownerVisibilityId}
        >
            <h3 className="m-0">Eiere</h3>
        </mailOwners.Form>

        {availableLists.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateAliasMailingListRelationOfAliasSubmitter, {
                authorizerData: { aliasVisibility: owners, listVisibility: ownersNotKnownHere },
            })}
            defaultValues={{ mailAliasId: focusedAlias.id }}
            title="Koble til e-postliste"
            submitText="Legg til"
            refreshOnSuccess
            props={{ options: availableLists.map(list => ({ value: list.id, label: list.name })) }}
        />}

        <Form.Form
            submitter={Submitter.bind(DestroyMailAliasSubmitter, {
                params: { id: focusedAlias.id },
                authorizerData: { visibility: owners },
            })}
            navigateWith={config}
            submitText="Slett aliaset"
            submitColor="error"
            confirmation={{
                confirm: true,
                text: 'Er du sikker på at du vil slette dette aliaset? Dette kan ikke angres.',
            }}
        />
    </>
}
