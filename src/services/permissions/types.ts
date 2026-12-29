import type { permissionCategories } from './constants'
import type { LanguageText } from '@/lib/languages'

export type PermissionCategory = typeof permissionCategories[number]
export type PermissionInfo = {
    name: LanguageText,
    description: LanguageText,
    category: PermissionCategory,
    /** Whether the permission may be a default permission, which everyone holds - visitors too. */
    canBeDefault: boolean,
}

