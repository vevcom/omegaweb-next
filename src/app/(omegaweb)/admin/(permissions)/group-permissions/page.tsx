import BooleanIndicator from '@/components/UI/BooleanIndicator'
import SiteLink from '@/components/SiteLink/SiteLink'
import { permissionConfig } from '@/services/permissions/constants'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { Permission } from '@/prisma-generated-pn-types'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.groupPermissions,
    operation: async ({ session }) => {
        await authorizeAdminPage('group-permissions', session)
        return permissionServerCapabilities.readPermissionMatrix({})
    },
    metadata: () => ({ title: 'Tilgangsoversikt' }),
    render: ({ data: permissionMatrix }) => {
        const permissionList = Object.keys(permissionConfig)

        return <div className="relative overflow-auto h-[calc(100vh-5rem)] w-full">
            <p className="italic mb-2">
                Trykk på en gruppe for å endre tilgangene dens, eller velg den
                under <SiteLink to={adminRoutes.permissionsOfGroups}>Gruppetilganger</SiteLink>.
            </p>
            <table className="block w-max border-spacing-0">
                <thead
                    className="
                        align-bottom
                        [&_th]:whitespace-nowrap [&_th]:px-[0.2rem] [&_th]:pb-[0.3rem] [&_th]:sticky [&_th]:top-0
                        [&_th]:z-2 [&_th]:bg-base-100 [&_th]:border-b-2 [&_th]:border-primary [&_th]:text-base-content
                        [&_th:first-child]:left-0 [&_th:first-child]:z-3
                    "
                >
                    <tr>
                        <th>Gruppe</th>
                        {permissionList.map((permission, i) =>
                            <th
                                key={i}
                                className="
                                    [&>span]:[writing-mode:vertical-rl] [&>span]:rotate-180 [&>span]:whitespace-nowrap
                                    text-base-content
                                "
                                title={permissionConfig[permission as Permission].description}
                            >
                                <span className="text-base-content">{permissionConfig[permission as Permission].name}</span>
                            </th>
                        )}
                    </tr>
                </thead>

                <tbody className="text-center">
                    {permissionMatrix.map(group => (
                        <tr key={group.id} className="
                            bg-base-100
                            even:bg-base-200
                            hover:bg-base-300
                        ">
                            <th
                                className="
                                    text-right font-normal sticky pr-[0.3rem] left-0 z-1 bg-inherit border-r-2
                                    border-primary
                                "
                            >
                                <SiteLink
                                    to={adminRoutes.permissionsOfGroups.group(group)}
                                    className="
                                        inline-block
                                        max-mobile:w-[8rem]
                                        mobile:text-nowrap
                                    "
                                >
                                    {group.name}
                                </SiteLink>{group.pensioned && ', pensjonert'}
                            </th>
                            {permissionList.map(permission => (
                                <td key={permission}>
                                    {group.permissions.includes(permission as Permission) && <>
                                        <BooleanIndicator value />
                                        <span className="sr-only">Ja</span>
                                    </>}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    },
})

export default page
export { generateMetadata }
