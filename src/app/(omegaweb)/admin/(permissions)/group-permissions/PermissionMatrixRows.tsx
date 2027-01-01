'use client'
import BooleanIndicator from '@/components/UI/BooleanIndicator'
import SiteLink from '@/components/SiteLink/SiteLink'
import { Paging } from '@/components/Paging/Paging'
import { PermissionMatrixPaging } from '@/contexts/paging/PermissionMatrixPaging'
import { permissionConfig } from '@/services/permissions/constants'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { memo } from 'react'
import type { GroupWithPermissions } from '@/services/permissions/types'

const permissionList = Object.keys(permissionConfig)

/** Remembered, so that a page more draws its own rows and not those above it. */
const PermissionMatrixRow = memo(MatrixRow)

export default function PermissionMatrixRows() {
    return <Paging.EndlessScroll
        paging={PermissionMatrixPaging}
        renderer={group => <PermissionMatrixRow key={group.id} group={group} />}
        loadingInfoWrapper={loadingInfo => (
            <tr>
                <td colSpan={permissionList.length + 1}>
                    <div className="sticky left-0 w-[16rem] text-left">{loadingInfo}</div>
                </td>
            </tr>
        )}
    />
}

function MatrixRow({ group }: { group: GroupWithPermissions }) {
    const given = new Set<string>(group.permissions)

    return <tr className="
        bg-base-100
        even:bg-base-200
        hover:bg-base-300
    ">
        <th
            className="text-right font-normal sticky pr-[0.3rem] left-0 z-1 bg-inherit border-r-2 border-primary"
        >
            <SiteLink
                to={adminRoutes.permissionsOfGroups.group(group)}
                prefetch={false}
                className="
                    inline-block
                    max-mobile:w-[8rem]
                    mobile:text-nowrap
                "
            >
                {group.name}
            </SiteLink>
        </th>
        {permissionList.map(permission => (
            <td key={permission}>
                {given.has(permission) && <>
                    <BooleanIndicator value />
                    <span className="sr-only">Ja</span>
                </>}
            </td>
        ))}
    </tr>
}
