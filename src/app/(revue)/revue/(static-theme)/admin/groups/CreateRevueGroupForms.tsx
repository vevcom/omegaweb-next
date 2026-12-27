'use client'
import {
    CreateCommitteeRevueGroupSubmitter,
    CreateRevueSubGroupSubmitter,
} from '@/app/(revue)/_components/RevueGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { RevueGroupShownIn } from '@/app/(revue)/_components/RevueGroupSubmitters'

type PropTypes = {
    /** The committees that are no revue group yet, or null for one who may not read the committees. */
    committees: { id: number, name: string }[] | null,
    closePopUpOnSuccess: string,
}

/** A new revue sub group, or a committee made a revue group, each in no revue until it is put in one. */
export default function CreateRevueGroupForms({ committees, closePopUpOnSuccess }: PropTypes) {
    const navigateWith: RevueGroupShownIn = 'admin'
    const formProps = {
        className: 'min-w-[min(24rem,80vw)]',
        submitText: 'Legg til',
        refreshOnSuccess: true,
        closePopUpOnSuccess,
        navigateWith,
    }

    return <div className="flex flex-col gap-8">
        <Form.Form
            submitter={Submitter.bind(CreateRevueSubGroupSubmitter, { params: {} })}
            title="Ny revyundergruppe"
            {...formProps}
        />
        {committees && committees.length > 0 && <Form.Form
            submitter={Submitter.bind(CreateCommitteeRevueGroupSubmitter, { params: {} })}
            title="Komité som revygruppe"
            {...formProps}
            props={{ committees }}
        />}
    </div>
}
