'use client'
import { UnarchiveUserSubmitter } from './UnarchiveUserSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

/**
 * Lets an archived user back in, and reloads the list it sits in.
 */
export default function UnarchiveUserForm({ userId }: { userId: number }) {
    return (
        <Form.Form
            submitter={Form.bind(UnarchiveUserSubmitter, { params: { id: userId } })}
            submitText="Åpne igjen"
            submitColor="neutral"
            confirmation={{ confirm: true, text: 'Brukeren kan da logge inn igjen.' }}
        />
    )
}
