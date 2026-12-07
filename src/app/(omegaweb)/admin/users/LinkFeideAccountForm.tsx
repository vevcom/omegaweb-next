'use client'
import { LinkFeideAccountSubmitter } from './LinkFeideAccountSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

/**
 * Admin safety net for the Feide account linking of migrated users: moves the Feide
 * account from an accidentally created duplicate user onto the user's migrated,
 * unclaimed user, and deletes the duplicate.
 */
export default function LinkFeideAccountForm() {
    return <Form.Form submitter={LinkFeideAccountSubmitter} title="Flytt Feide-innlogging" submitButton={false} />
}
