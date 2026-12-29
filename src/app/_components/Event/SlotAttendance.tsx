'use client'
import AttendanceToggle from './AttendanceToggle'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { displayDate } from '@/lib/dates/displayDate'
import { displaySlot, onOneDay, slotClock, slotDay } from '@/services/events/slots/display'
import { registrantName } from '@/services/events/registration/registrantName'
import type { LanguageText } from '@/lib/languages'
import type { SlotAttendance as SlotAttendanceType } from '@/services/events/registration/types'
import type { EventAccess } from '@/services/events/types'

const SetAttendanceFinishedSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.setAttendanceFinished },
    ({ Field }) => <Field kind="hidden" name="finished" label={texts.finished} />,
)

/**
 * Who came, slot by slot, for a slotted variant: each slot in Oslo time with whoever holds it, marked
 * as having come or not. Once attendance is finished, those not marked did not come.
 */
export default function SlotAttendance({ variantId, title, attendance, registeredById, access }: {
    variantId: number,
    title: LanguageText,
    attendance: SlotAttendanceType,
    registeredById: number,
    access: EventAccess,
}) {
    const pickText = usePickText()
    const { slots, finishedAt } = attendance
    if (slots.length === 0) return null
    const oneDay = onOneDay(slots)
    const setFinished = Submitter.bind(SetAttendanceFinishedSubmitter, { params: { variantId }, authorizerData: access })

    return <section className="flex flex-col gap-2 text-left">
        <h2 className="m-0 text-l font-bold">{pickText(title)}{oneDay && ` ${slotDay(slots[0].start)}`}</h2>
        <ol className="m-0 p-0 list-none flex flex-col gap-1">
            {slots.map(({ registration, ...slot }) => {
                const attended = Boolean(registration?.attendedAt)
                return <li key={slot.id} className="
                    grid grid-cols-[8rem_1fr_auto] items-center gap-2 px-3 py-1 rounded-inner bg-base-200
                    max-mobile:grid-cols-[1fr_auto]
                ">
                    <span className="tabular-nums">{oneDay ? slotClock(slot) : displaySlot(slot)}</span>
                    {registration ? <>
                        <span>
                            {registrantName(registration)}
                            {(attended || finishedAt) && <span className="text-s text-base-content/80">
                                {pickText(attended ? texts.hasAttended : texts.hasNotAttended)}
                            </span>}
                        </span>
                        <AttendanceToggle
                            registrationId={registration.id}
                            registeredById={registeredById}
                            attended={attended}
                            registrantName={registrantName(registration)}
                            access={access}
                        />
                    </> : <span className="text-base-content/60">{pickText(texts.free)}</span>}
                </li>
            })}
        </ol>
        {finishedAt ? <div className="flex flex-wrap items-center gap-2">
            <p className="m-0 text-s text-base-content/80">
                {pickText(texts.attendanceFinished(displayDate(finishedAt, true, false)))}
            </p>
            <Form.Form
                submitter={setFinished}
                defaultValues={{ finished: false }}
                submitText={texts.reopenAttendance}
                buttonClassName="w-auto!"
                refreshOnSuccess
            />
        </div> : <Form.Form
            submitter={setFinished}
            defaultValues={{ finished: true }}
            submitText={texts.finishAttendance}
            buttonClassName="w-auto!"
            confirmation={{
                confirm: true,
                text: 'De som ikke er markert som møtt, regnes da som ikke møtt. Ingen får prikker av det.',
            }}
            refreshOnSuccess
        />}
    </section>
}
