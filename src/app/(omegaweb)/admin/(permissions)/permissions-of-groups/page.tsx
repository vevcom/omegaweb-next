import PageWrapper from '@/components/PageWrapper/PageWrapper'
import SiteLink from '@/components/SiteLink/SiteLink'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { groupTypesConfig } from '@/services/groups/constants'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.permissionsOfGroups,
    operation: async ({ session }) => {
        await authorizeAdminPage('permissions-of-groups', session)
        return permissionServerCapabilities.readPermissionMatrix({})
    },
    metadata: () => ({ title: 'Gruppetilganger' }),
    render: ({ data: groups }) => (
        <PageWrapper>
            <i>Velg gruppen du vil endre tilgangene til.</i>
            <table className="
                ohma-table
                [&_a]:text-primary [&_a]:no-underline
                [&_a:hover]:underline
            ">
                <thead>
                    <tr>
                        <th>Navn</th>
                        <th>Type</th>
                    </tr>
                </thead>
                <tbody>
                    {Object.entries(groupTypesConfig).flatMap(([groupType, { name: typeName }]) => groups
                        .filter(group => group.groupType === groupType)
                        .sort((one, two) => one.name.localeCompare(two.name, 'nb', { numeric: true }))
                        .map(group => (
                            <tr key={group.id}>
                                <th>
                                    <SiteLink to={adminRoutes.permissionsOfGroups.group(group)} prefetch={false}>
                                        {group.name}
                                    </SiteLink>
                                </th>
                                <td>{typeName}</td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
