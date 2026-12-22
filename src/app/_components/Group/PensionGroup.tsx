'use client'
import { PensionGroupSubmitter } from './GroupMigrationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ClientCapabilities } from '@/capabilities/clientCapabilities'
import type { groupMigrationContract } from '@/services/groups/subservice/contract'

type PropTypes = {
    capability: ClientCapabilities.Of<typeof groupMigrationContract.pension>,
    groupId: number,
    groupName: string,
    /**
     * Whether the group is pensioned now. The control is a toggle either way: a live group can be
     * retired, and a retired one is the only thing a pensioned group still offers.
     */
    pensioned: boolean,
    currentOmegaOrder: number,
}

/**
 * Retires a group rather than migrating it on, or brings a retired one back.
 *
 * Pensioning is the way out for a group that has run its course: it ends every active membership and
 * stops the group holding omega back from incrementing. Nothing about a pensioned group can be
 * changed afterwards, which is why the wording spells out what is about to happen. Its capability
 * is the group type's of `groupMigrationContract.pension`.
 */
export default function PensionGroup({
    capability,
    groupId,
    groupName,
    pensioned,
    currentOmegaOrder,
}: PropTypes) {
    const submitter = Submitter.setCapability(PensionGroupSubmitter, capability)

    return (
        <div className="flex flex-col gap-2">
            <p className="text-base-content/80 max-w-[70ch]">
                {pensioned
                    ? `${groupName} er pensjonert. Gruppen har ingen aktive medlemmer, kan ikke endres, `
                        + 'og holder ikke igjen inkrementering av Omega.'
                    : 'En gruppe som har gått ut av tiden kan pensjoneres i stedet for å migreres videre. '
                        + 'Alle aktive medlemskap blir satt inaktive, gruppen kan ikke lenger endres, og den '
                        + 'teller ikke lenger med i kravene for å inkrementere Omega.'}
            </p>

            <Form.Form
                submitter={Submitter.bind(submitter, { params: { groupId } })}
                defaultValues={{ pensioned: !pensioned }}
                refreshOnSuccess
                submitText={pensioned ? 'Gjenopprett gruppen' : 'Pensjoner gruppen'}
                submitColor={pensioned ? 'primary' : 'error'}
                confirmation={{
                    confirm: true,
                    text: pensioned
                        ? `Gjenopprette ${groupName}? Gruppen blir satt i orden ${currentOmegaOrder}, `
                            + 'men får ingen medlemmer tilbake.'
                        : `Pensjonere ${groupName}? Alle aktive medlemskap blir satt inaktive, og `
                            + 'gruppen kan ikke endres før den eventuelt gjenopprettes.',
                }}
            />
        </div>
    )
}
