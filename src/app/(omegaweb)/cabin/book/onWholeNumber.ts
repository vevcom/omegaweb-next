import type { ChangeEvent } from 'react'

/** Lets go of what is typed when it is not a whole number from 0 to `max`, as the server would refuse it. */
export function onWholeNumber(change: (value: number) => void, max = Infinity) {
    return (event: ChangeEvent<HTMLInputElement>) => {
        const value = Number(event.target.value)
        if (Number.isInteger(value) && value >= 0 && value <= max) change(value)
    }
}
