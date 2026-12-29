'use client'
import { defineKind } from './kind'
import { SelectInput } from './SelectKind'
import { texts } from '@/components/Form/texts'
import { licenseClientCapabilities } from '@/capabilities/licenses/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useEffect, useState } from 'react'
import type { ControlledBinding } from './kind'
import type { License } from '@/prisma-generated-pn-types'

/** A license picked among all of them, which it reads itself, written as its id, and null for none. */
export const licenseKind = defineKind.controlled<{ writes: number | null, props: Record<never, never> }>(
    undefined,
    LicenseInput,
)

/**
 * A select writes its first option when none has its value, so until the licenses are read the option of
 * none carries the license held, which is then what a save sends.
 */
function LicenseInput({ label, field }: { label: string, field: ControlledBinding<number | null> }) {
    const licenses = useLicenses()
    const held = typeof field.value === 'number' ? field.value : null

    return <SelectInput
        label={label}
        field={field}
        options={[
            { value: licenses ? null : held, label: texts.noLicense },
            ...(licenses ?? []).map(license => ({ value: license.id, label: license.name })),
        ]}
    />
}

/** Every license, or null until they are read, which they stay when the read fails. */
function useLicenses() {
    const [licenses, setLicenses] = useState<License[] | null>(null)
    const { sessionLoading, run } = useAction(ClientCapabilities.under(licenseClientCapabilities, 'readAll'))
    useEffect(() => {
        if (licenses !== null || sessionLoading) return
        void run({}).then(result => {
            if (result.success) setLicenses(result.data)
        })
    }, [licenses, sessionLoading, run])
    return licenses
}
