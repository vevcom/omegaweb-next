import { UpdateDefaultPermissionsSubmitter } from './DefaultPermissionsSubmitters'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { permissionsAllowedAsDefault } from '@/services/permissions/constants'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const allowedAsDefault = permissionsAllowedAsDefault()

const { page, generateMetadata } = serverPage({
    route: adminRoutes.defaultPermissions,
    operation: async ({ session }) => {
        await authorizeAdminPage('default-permissions', session)
        return permissionServerCapabilities.readDefaultPermissions({})
    },
    metadata: () => ({ title: 'Standardtilganger' }),
    render: ({ data: defaultPermissions }) => (
        <PageWrapper>
            <i>Dette er tilganger alle har på nettsiden, uavhengig av innlogging og gruppetilhørighet.</i>
            <Form.Form
                submitter={UpdateDefaultPermissionsSubmitter}
                submitText="Lagre"
                defaultValues={{
                    permissions: defaultPermissions.filter(permission => allowedAsDefault.includes(permission)),
                }}
                props={{ defaultPermissions }}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
