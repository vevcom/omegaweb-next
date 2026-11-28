'use client'
import { Form } from '@/components/Form/Declared/Form'
import { lockerReservationCapabilities } from '@/capabilities/lockers/reservations/capabilities'

export const [
    CreateLockerReservationSubmitter,
    CreateLockerReservationField,
    CreateLockerReservationShow,
] = Form.Submitter({ capability: lockerReservationCapabilities.create })

export const [
    UpdateLockerReservationSubmitter,
    UpdateLockerReservationField,
    UpdateLockerReservationShow,
] = Form.Submitter({ capability: lockerReservationCapabilities.update })

export const [DeactivateLockerReservationSubmitter] = Form.Submitter({
    capability: lockerReservationCapabilities.deactivate,
})
