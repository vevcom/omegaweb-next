import { TagHeaderItemPopUp, Button, TextInput } from '@ohma/ui'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/** The panel only opens from a real press on the trigger, so drive that on mount. */
function OpenOnMount({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        ref.current?.querySelector<HTMLButtonElement>('button')?.click()
    }, [])
    return <div ref={ref}>{children}</div>
}

const panel = (
    <div style={{ display: 'grid', gap: '1rem', minWidth: '17rem' }}>
        <h2 style={{ margin: 0 }}>Merkelapper</h2>
        <TextInput name="tagName" label="Ny merkelapp" background="base200" />
        <Button color="green">Legg til merkelapp</Button>
    </div>
)

export const Trigger = () => (
    <TagHeaderItemPopUp popUpKey="tag-trigger" ariaLabel="Merkelapper">{panel}</TagHeaderItemPopUp>
)

export const Opened = () => (
    <OpenOnMount>
        <TagHeaderItemPopUp popUpKey="tag-opened" ariaLabel="Merkelapper">{panel}</TagHeaderItemPopUp>
    </OpenOnMount>
)

export const CustomLabel = () => (
    <TagHeaderItemPopUp popUpKey="tag-label" label="Merkelapper">{panel}</TagHeaderItemPopUp>
)
