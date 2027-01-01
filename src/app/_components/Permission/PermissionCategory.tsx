import Permission from './Permission'
import { permissionConfig } from '@/services/permissions/constants'
import { Permission as PermissionEnum } from '@/prisma-generated-pn-types'
import type { PermissionCategory } from '@/services/permissions/types'
import type { ReactNode } from 'react'

export type PropTypes = {
    category: PermissionCategory
    renderBesidePermission?: (permission: PermissionEnum) => ReactNode
    /** What is said of a permission below its description, such as that everyone has it. */
    noteOfPermission?: (permission: PermissionEnum) => string | undefined
}

/**
 * Displays all permissions in a category
 * @param category - The category of permissions to display
 * @returns
 */
export default function PermissionCategory({ category, renderBesidePermission, noteOfPermission }: PropTypes) {
    const permissionsInCategory = Object.values(PermissionEnum).filter(permission =>
        permissionConfig[permission].category === category
    )

    return (
        <div className="[&>h2]:text-xl">
            <h2 className="text-base-content">{category.toUpperCase()}</h2>
            <div className="flex flex-col gap-4">
                {
                    permissionsInCategory.map(permission => (
                        <Permission
                            key={permission}
                            permission={permission}
                            displayCategory={false}
                            note={noteOfPermission?.(permission)}
                        >
                            {renderBesidePermission ? renderBesidePermission(permission) : <></>}
                        </Permission>
                    ))
                }
            </div>
        </div>
    )
}
