'use client'
import { seatingKinds } from './SeatingKinds'
import { texts } from './texts'
import { texts as eventTexts } from '@/components/Event/texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventSeatingCapabilities } from '@/capabilities/events/seating/capabilities'
import DateDisplay from '@/components/Date/Date'
import PickedText from '@/components/UI/PickedText'
import type { SeatingPlanProps } from './SeatingPlanInput'
import type { OwnSeating } from '@/services/events/seating/types'

export const OpenSeatingWishesSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.openWishes },
    ({ Field }) => <Field kind="date" name="wishesEnd" label={texts.wishesDeadline} includeTime />,
)

export const SetSeatingPublishedSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.setPublished },
    ({ Field }) => <Field kind="hidden" name="published" label={eventTexts.published} />,
)

export const SaveSeatingPlanSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.savePlan, kinds: seatingKinds },
    ({ Field }) => ({ board, onState }: SeatingPlanProps) => <>
        <Field
            kind="seatingPlan"
            name="plan"
            label={texts.seating}
            board={board}
            onState={onState}
            errorRoom={false}
        />
        <Field kind="hidden" name="version" label={texts.version} />
    </>,
)

export const UpdateSeatingWishesSubmitter = Submitter.fromCapability(
    { capability: eventSeatingCapabilities.updateWishes, kinds: seatingKinds },
    ({ Field }) => ({ seating }: { seating: Pick<OwnSeating, 'wishesEnd' | 'options'> }) => <>
        <p className="m-0 text-base-content/80">
            <PickedText>{texts.whoToSitWith}</PickedText>
            {' '}<DateDisplay date={seating.wishesEnd ?? new Date()} includeSeconds={false} />.
        </p>
        <Field
            kind="seatingWishes"
            name="wishes"
            label={texts.wishes}
            options={seating.options}
            errorRoom={false}
        />
    </>,
)
