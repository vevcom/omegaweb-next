'use client'
import { defineKind } from './kind'
import UserPicker from '@/components/User/UserList/UserPicker'
import { useLayoutEffect } from 'react'
import type { ControlledBinding } from './kind'
import type { UserPickerProps } from '@/components/User/UserList/UserPicker'

const NONE: number[] = []

/**
 * Users picked in a user list of the field's own, written as their ids from lowest to highest, so a set
 * is one value however it was picked and the form sees the set it started from as no change. A pick
 * or a removal leaves the field.
 */
export const usersKind = defineKind.controlled<{ writes: number[], props: UserPickerProps }>(NONE, UsersInput)

function UsersInput({ label, field, known, readPage }: {
    label: string,
    field: ControlledBinding<number[]>,
} & UserPickerProps) {
    const held: unknown[] = Array.isArray(field.value) ? field.value : NONE
    const picked = held.filter(isId)
    const inOrder = ascending(picked)
    useLayoutEffect(() => {
        if (!holdsExactly(held, inOrder)) field.setShown(inOrder)
    }, [field, held, inOrder])
    const write = (userIds: number[]) => {
        field.set(ascending(userIds))
        field.leave()
    }

    return <UserPicker
        label={label}
        selected={inOrder}
        known={known}
        readPage={readPage}
        onToggle={user => write(inOrder.includes(user.id)
            ? inOrder.filter(userId => userId !== user.id)
            : [...inOrder, user.id])}
        onRemove={removed => write(inOrder.filter(userId => userId !== removed))}
    />
}

function isId(value: unknown): value is number {
    return typeof value === 'number'
}

function ascending(userIds: number[]) {
    return Array.from(new Set(userIds)).sort((first, second) => first - second)
}

function holdsExactly(held: unknown[], userIds: number[]) {
    return held.length === userIds.length && held.every((value, index) => value === userIds[index])
}
