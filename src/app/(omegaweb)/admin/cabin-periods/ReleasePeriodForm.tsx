import { CreateReleasePeriodSubmitter, UpdateReleasePeriodSubmitter } from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ReleasePeriod } from '@/prisma-generated-pn-types'
import type { PopUpKeyType } from '@/contexts/PopUp'

type PropTypes = {
    period?: ReleasePeriod,
    closePopUpOnSuccess: PopUpKeyType,
}

export default function ReleasePeriodForm({ period, closePopUpOnSuccess }: PropTypes) {
    if (!period) {
        return <Form.Form
            submitter={CreateReleasePeriodSubmitter}
            submitText="Lag nytt slipp"
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        />
    }
    return <Form.Form
        submitter={Submitter.bind(UpdateReleasePeriodSubmitter, { params: { id: period.id } })}
        defaultValues={{ releaseTime: period.releaseTime, releaseUntil: period.releaseUntil }}
        submitText="Oppdater slipp"
        refreshOnSuccess
        closePopUpOnSuccess={closePopUpOnSuccess}
    />
}
