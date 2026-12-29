'use client'
import Checkbox from '@/components/UI/Checkbox'
import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import type React from 'react'
import type { NotificationMethodGeneral, NotificationMethods } from '@/services/notifications/types'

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
    function handleChange(method: NotificationMethods, event: React.ChangeEvent<HTMLInputElement>) {
        onChange({ ...methods, [method]: event.target.checked })
    }

    return notificationMethodsArray.map(method => {
        const canEdit = !editable || editable[method]

        return <Checkbox
            key={method}
            checked={canEdit && methods[method]}
            {...(label ? { label: notificationMethodsDisplayMap[method] } : {})}
            disabled={!canEdit}
            onChange={event => handleChange(method, event)}
        />
    })
}
