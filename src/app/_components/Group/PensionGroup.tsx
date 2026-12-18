'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMigrationContract } from '@/services/groups/contract'

export const {
    Submitter: PensionGroupSubSubmitter,
    Field: PensionGroupField,
    Allowed: PensionGroupAllowed,
} = Form.SubSubmitter({
    subContract: groupMigrationContract.pension,
})

type PropTypes = {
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
 * changed afterwards, which is why the wording spells out what is about to happen. It is placed
 * inside the submitter of the group type's implementation of `groupMigrationContract.pension`.
 */
export default function PensionGroup({
    groupId,
    groupName,
    pensioned,
    currentOmegaOrder,
}: PropTypes) {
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

            <PensionGroupSubSubmitter
                params={{ groupId }}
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
            >
                <PensionGroupField kind="hidden" name="pensioned" label="Pensjonert" />
            </PensionGroupSubSubmitter>
        </div>
    )
}
