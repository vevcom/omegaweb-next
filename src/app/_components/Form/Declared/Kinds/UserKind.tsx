'use client'
import { defineKind } from './kind'
import UserPicker from '@/components/User/UserList/UserPicker'
import type { ControlledBinding } from './kind'
import type { UserPickerProps } from '@/components/User/UserList/UserPicker'

/**
 * A user picked in a user list of the field's own, written as the user's id, and nothing when none is
 * picked, as a select that holds no value, so a schema that requires the user refuses the form. Picking
 * the user picked, or removing it, picks none. A pick or a removal leaves the field.
 */
export const userKind = defineKind.controlled<{ writes: number, props: UserPickerProps }>(undefined, UserInput)

function UserInput({ label, field, known, readPage }: {
    label: string,
    field: ControlledBinding<number>,
} & UserPickerProps) {
    const picked = typeof field.value === 'number' ? field.value : undefined
    const write = (userId: number | undefined) => {
        field.set(userId)
        field.leave()
    }

    return <UserPicker
        label={label}
        selected={picked === undefined ? [] : [picked]}
        known={known}
        readPage={readPage}
        onToggle={user => write(user.id === picked ? undefined : user.id)}
        onRemove={() => write(undefined)}
    />
}
