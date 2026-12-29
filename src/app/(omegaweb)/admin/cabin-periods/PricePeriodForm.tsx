import { CreatePricePeriodSubmitter, UpdatePricePeriodSubmitter } from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { PricePeriod } from '@/prisma-generated-pn-types'

type PropTypes = {
    period?: PricePeriod,
}

export default function PricePeriodForm({ period }: PropTypes) {
    if (!period) {
        return <Form.Form
            submitter={CreatePricePeriodSubmitter}
            defaultValues={{ copyPreviousPrices: true }}
            submitText="Lag ny prisperiode"
            refreshOnSuccess
            closePopUpOnSuccess
        />
    }
    return <Form.Form
        submitter={Submitter.bind(UpdatePricePeriodSubmitter, { params: { id: period.id } })}
        defaultValues={{ validFrom: period.validFrom }}
        submitText="Oppdater prisperiode"
        refreshOnSuccess
        closePopUpOnSuccess
    />
}
