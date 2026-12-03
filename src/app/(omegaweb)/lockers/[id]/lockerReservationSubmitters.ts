'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerReservationCapabilities } from '@/capabilities/lockers/reservations/capabilities'

export const {
    Submitter: CreateLockerReservationSubmitter,
    Field: CreateLockerReservationField,
    Show: CreateLockerReservationShow,
    Allowed: CreateLockerReservationAllowed,
} = Form.Submitter({ capability: lockerReservationCapabilities.create })

export const {
    Submitter: UpdateLockerReservationSubmitter,
    Field: UpdateLockerReservationField,
    Show: UpdateLockerReservationShow,
    Allowed: UpdateLockerReservationAllowed,
} = Form.Submitter({ capability: lockerReservationCapabilities.update })

export const { Submitter: DeactivateLockerReservationSubmitter } = Form.Submitter({
    capability: lockerReservationCapabilities.deactivate,
})
