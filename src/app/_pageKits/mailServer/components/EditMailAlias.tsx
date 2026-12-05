'use client'
import { mailAliasOwnersSubmitters, mailOwners } from './mailOwnersVisibility'
import { AliasMailAddressForwardingSubmitter, AliasMailAddressSubmitter } from './aliasMailAddressSubmitters'
import {
    DestroyMailAliasSubmitter,
    UpdateMailAliasDescriptionField,
    UpdateMailAliasDescriptionSubmitter,
} from './mailAliasSubmitters'
import { CreateAliasMailingListRelationField, CreateAliasMailingListRelationSubmitter } from './mailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'

import MailAddressForm from '@/components/Mail/MailAddressForm'
import MailForwardingForm from '@/components/Mail/MailForwardingForm'
import { Form } from '@/components/Form/Declared/Form'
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

    const connectedListIds = new Set(data.mailingList.map(list => list.id))
    const availableLists = mailingLists.filter(list => !connectedListIds.has(list.id))

    return <>
        <AliasMailAddressSubmitter implementationParams={{ id: focusedAlias.id }} authorizerData={{ visibility: owners }}>
            <MailAddressForm mailAddressId={mailAddress.id} address={focusedAlias.address} domains={domains} />
        </AliasMailAddressSubmitter>

        <UpdateMailAliasDescriptionSubmitter
            params={{ id: focusedAlias.id }}
            authorizerData={{ visibility: owners }}
            defaultValues={{ description: focusedAlias.description }}
            title="Rediger beskrivelse"
            submitText="Oppdater"
        >
            <UpdateMailAliasDescriptionField kind="string" name="description" label="Beskrivelse" />
        </UpdateMailAliasDescriptionSubmitter>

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

        {mailboxes && <AliasMailAddressForwardingSubmitter
            implementationParams={{ id: focusedAlias.id }}
            authorizerData={{ visibility: owners }}
        >
            <MailForwardingForm mailAddressId={mailAddress.id} forwardsToPrivateEmail={mailAddress.forwardsToPrivateEmail}>
                <p className="m-0 text-base-content/80">
                    Med videresending får hver mottaker også en kopi til sin private e-post. Uten leses e-posten
                    bare i postkassen.
                </p>
            </MailForwardingForm>
        </AliasMailAddressForwardingSubmitter>}

        <mailOwners.Form
            submitters={Form.boundSubmitters(mailAliasOwnersSubmitters, {
                implementationParams: { id: focusedAlias.id },
                authorizerData: { update: { visibility: owners } },
            })}
            visibility={owners}
            visibilityId={focusedAlias.ownerVisibilityId}
        >
            <h3 className="m-0">Eiere</h3>
        </mailOwners.Form>

        {availableLists.length > 0 && <CreateAliasMailingListRelationSubmitter
            authorizerData={{ aliasVisibility: owners, listVisibility: ownersNotKnownHere }}
            defaultValues={{ mailAliasId: focusedAlias.id }}
            title="Koble til e-postliste"
            submitText="Legg til"
            refreshOnSuccess
        >
            <CreateAliasMailingListRelationField kind="hidden" name="mailAliasId" label="E-postalias" />
            <CreateAliasMailingListRelationField
                kind="select"
                name="mailingListId"
                label="E-postliste"
                options={availableLists.map(list => ({ value: list.id, label: list.name }))}
            />
        </CreateAliasMailingListRelationSubmitter>}

        <DestroyMailAliasSubmitter
            params={{ id: focusedAlias.id }}
            authorizerData={{ visibility: owners }}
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
