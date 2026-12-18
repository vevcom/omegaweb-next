'use client'
import {
    CreateCommitteeRevueGroupField,
    CreateCommitteeRevueGroupSubmitter,
    CreateRevueSubGroupField,
    CreateRevueSubGroupSubmitter,
} from '@/app/(revue)/_components/revueGroupSubmitters'
import type { RevueGroupShownIn } from '@/app/(revue)/_components/revueGroupSubmitters'

type PropTypes = {
    /** The committees that are no revue group yet, or null for one who may not read the committees. */
    committees: { id: number, name: string }[] | null,
    closePopUpOnSuccess: string,
}

/** A new revue sub group, or a committee made a revue group, each in no revue until it is put in one. */
export default function CreateRevueGroupForms({ committees, closePopUpOnSuccess }: PropTypes) {
    const navigateWith: RevueGroupShownIn = 'admin'
    const formProps = {
        params: {},
        className: 'min-w-[min(24rem,80vw)]',
        submitText: 'Legg til',
        closePopUpOnSuccess,
        navigateWith,
    }

    return <div className="flex flex-col gap-8">
        <CreateRevueSubGroupSubmitter title="Ny revyundergruppe" {...formProps}>
            <CreateRevueSubGroupField kind="string" name="name" label="Navn" />
        </CreateRevueSubGroupSubmitter>
        {committees && committees.length > 0 && <CreateCommitteeRevueGroupSubmitter
            title="Komité som revygruppe"
            {...formProps}
        >
            <CreateCommitteeRevueGroupField
                kind="select"
                name="committeeId"
                label="Komité"
                options={committees.map(committee => ({ value: committee.id, label: committee.name }))}
            />
            <CreateCommitteeRevueGroupField kind="string" name="name" label="Navn på revysiden" />
        </CreateCommitteeRevueGroupSubmitter>}
    </div>
}
