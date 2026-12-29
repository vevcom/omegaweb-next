import { CreateReleasePeriodSubmitter, UpdateReleasePeriodSubmitter } from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ReleasePeriod } from '@/prisma-generated-pn-types'

type PropTypes = {
    period?: ReleasePeriod,
}

export default function ReleasePeriodForm({ period }: PropTypes) {
    if (!period) {
        return <Form.Form
            submitter={CreateReleasePeriodSubmitter}
            submitText="Lag nytt slipp"
            refreshOnSuccess
            closePopUpOnSuccess
        />
    }
    return <Form.Form
        submitter={Submitter.bind(UpdateReleasePeriodSubmitter, { params: { id: period.id } })}
        defaultValues={{ releaseTime: period.releaseTime, releaseUntil: period.releaseUntil }}
        submitText="Oppdater slipp"
        refreshOnSuccess
        closePopUpOnSuccess
    />
}
