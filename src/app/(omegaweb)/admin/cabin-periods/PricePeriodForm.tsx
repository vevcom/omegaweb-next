import { CreatePricePeriodSubmitter, UpdatePricePeriodSubmitter } from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { PricePeriod } from '@/prisma-generated-pn-types'
import type { PopUpKeyType } from '@/contexts/PopUp'

type PropTypes = {
    period?: PricePeriod,
    closePopUpOnSuccess: PopUpKeyType,
}

export default function PricePeriodForm({ period, closePopUpOnSuccess }: PropTypes) {
    if (!period) {
        return <Form.Form
            submitter={CreatePricePeriodSubmitter}
            defaultValues={{ copyPreviousPrices: true }}
            submitText="Lag ny prisperiode"
            refreshOnSuccess
            closePopUpOnSuccess={closePopUpOnSuccess}
        />
    }
    return <Form.Form
        submitter={Submitter.bind(UpdatePricePeriodSubmitter, { params: { id: period.id } })}
        defaultValues={{ validFrom: period.validFrom }}
        submitText="Oppdater prisperiode"
        refreshOnSuccess
        closePopUpOnSuccess={closePopUpOnSuccess}
    />
}
