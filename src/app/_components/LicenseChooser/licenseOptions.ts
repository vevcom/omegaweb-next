import type { License } from '@/prisma-generated-pn-types'

/** The options of a declared form's license select, read by its page: no license first, as `LicenseChooser` lists them. */
export function licenseOptions(licenses: Pick<License, 'id' | 'name'>[]): { value: number | null, label: string }[] {
    return [
        { value: null, label: 'Ingen lisens' },
        ...licenses.map(license => ({ value: license.id, label: license.name })),
    ]
}
