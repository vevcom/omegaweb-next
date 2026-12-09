'use client'
import Checkbox from '@/components/UI/Checkbox'
import { notificationMethodsDisplayMap } from '@/services/notifications/constants'
import type React from 'react'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

export default function NotificationMethodCheckboxes({
    methods,
    label,
    editable,
    onChange,
}: {
    methods: NotificationMethodGeneral
    label?: boolean
    editable?: NotificationMethodGeneral,
    onChange: (method: NotificationMethodGeneral) => void
}) {
    function handleChange(key: keyof NotificationMethodGeneral, event: React.ChangeEvent<HTMLInputElement>) {
        onChange({ ...methods, [key]: event.target.checked })
    }

    return Object.entries(methods).map(([_key, value]) => {
        const key = _key as keyof NotificationMethodGeneral

        const canEdit = !editable || editable[key]

        return <Checkbox
            key={key}
            checked={canEdit && value}
            {...(label ? { label: notificationMethodsDisplayMap[key] } : {})}
            disabled={!canEdit}
            onChange={event => handleChange(key, event)}
        />
    })
}
