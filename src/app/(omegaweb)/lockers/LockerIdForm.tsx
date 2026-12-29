'use client'
import { texts } from './texts'
import Button from '@/components/UI/Button'
import NumberInput from '@/components/UI/NumberInput'
import useSiteRouter from '@/hooks/useSiteRouter'
import { appHref } from '@/lib/sites/href'
import { useState } from 'react'
import type { FormEvent } from 'react'

/**
 * Goes to a locker by its number, for whoever stands in front of one without a working camera.
 */
export default function LockerIdForm() {
    const router = useSiteRouter()
    const [lockerId, setLockerId] = useState('')

    const goToLocker = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (lockerId) router.push(appHref(`/lockers/${lockerId}`))
    }

    return (
        <form className="
            flex items-end gap-2
            [&>div]:m-0
            [&>button]:m-0 [&>button]:whitespace-nowrap
        " onSubmit={goToLocker}>
            <NumberInput
                name="lockerId"
                label={texts.lockerNumber}
                min="1"
                value={lockerId}
                onChange={event => setLockerId(event.target.value)}
            />
            <Button type="submit" color="neutral">{texts.goToLocker}</Button>
        </form>
    )
}
