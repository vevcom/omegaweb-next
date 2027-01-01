import PermissionMatrixRows from './PermissionMatrixRows'
import SiteLink from '@/components/SiteLink/SiteLink'
import { Paging } from '@/components/Paging/Paging'
import { PermissionMatrixPaging } from '@/contexts/paging/PermissionMatrixPaging'
import { permissionConfig } from '@/services/permissions/constants'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const pageSize = 50

const { page, generateMetadata } = serverPage({
    route: adminRoutes.groupPermissions,
    operation: async ({ session }) => {
        await authorizeAdminPage('group-permissions', session)
        return permissionServerCapabilities.readPermissionMatrixPage({
            params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
        })
    },
    metadata: () => ({ title: 'Tilgangsoversikt' }),
    render: ({ data: firstGroups }) => (
        <div className="relative overflow-auto h-full w-full">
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
                        {Object.entries(permissionConfig).map(([permission, { name, description }]) =>
                            <th
                                key={permission}
                                className="
                                    [&>span]:[writing-mode:vertical-rl] [&>span]:rotate-180 [&>span]:whitespace-nowrap
                                    text-base-content
                                "
                                title={description}
                            >
                                <span className="text-base-content">{name}</span>
                            </th>
                        )}
                    </tr>
                </thead>

                <tbody className="text-center">
                    <Paging.Provider
                        paging={PermissionMatrixPaging}
                        startPage={{ pageSize, page: 0 }}
                        details={undefined}
                        serverRenderedData={firstGroups}
                    >
                        <PermissionMatrixRows />
                    </Paging.Provider>
                </tbody>
            </table>
        </div>
    ),
})

export default page
export { generateMetadata }
