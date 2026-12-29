'use client'
import { texts } from './texts'
import { ChangeClassSubmitter } from './ChangeClassSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { CLASS_LEVEL_ORDERING } from '@/services/groups/constants'
import type { ClassLevel } from '@/prisma-generated-pn-types'

type PropTypes = {
    userId: number,
    /**
     * The class the user is in now, or null when they have not been placed in one. It is only the
     * starting point of the select - the service decides what changing it means.
     */
    currentLevel: ClassLevel | null,
}

/**
 * Moves a user into a class. The class is set for the order the class groups are in - the current
 * one - and the memberships the user held before are kept, inactive, as the record of which class
 * they were in then.
 */
export default function ChangeClassForm({ userId, currentLevel }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(ChangeClassSubmitter, { params: { userId } })}
            props={{ currentLevel }}
            defaultValues={{ level: currentLevel ?? CLASS_LEVEL_ORDERING[0] }}
            title={texts.class}
            submitButton={false}
            refreshOnSuccess
        />
    )
}
