'use client'
import { seatingKinds } from './SeatingKinds'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventSeatingCapabilities } from '@/capabilities/events/seating/capabilities'
import DateDisplay from '@/components/DateDisplay/DateDisplay'
import type { SeatingPlanProps } from './SeatingPlanInput'
import type { OwnSeating } from '@/services/events/seating/types'

export const OpenSeatingWishesSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.openWishes },
    ({ Field }) => <Field kind="date" name="wishesEnd" label="Frist for ønsker" includeTime />,
)

export const SetSeatingPublishedSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.setPublished },
    ({ Field }) => <Field kind="hidden" name="published" label="Publisert" />,
)

export const SaveSeatingPlanSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.savePlan, kinds: seatingKinds },
    ({ Field }) => ({ board, onState }: SeatingPlanProps) => <>
        <Field
            kind="seatingPlan"
            name="plan"
            label="Bordplassering"
            board={board}
            onState={onState}
            errorRoom={false}
        />
        <Field kind="hidden" name="version" label="Versjon" />
    </>,
)

export const UpdateSeatingWishesSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.updateWishes, kinds: seatingKinds },
    ({ Field }) => ({ seating }: { seating: Pick<OwnSeating, 'wishesEnd' | 'options'> }) => <>
        <p className="m-0 text-base-content/80">
            Hvem vil du sitte med? Svar innen <DateDisplay date={seating.wishesEnd ?? new Date()} includeSeconds={false} />.
        </p>
        <Field
            kind="seatingWishes"
            name="wishes"
            label="Ønsker"
            options={seating.options}
            errorRoom={false}
        />
    </>,
)
