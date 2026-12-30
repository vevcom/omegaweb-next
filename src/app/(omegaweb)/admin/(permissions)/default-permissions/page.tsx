import { UpdateDefaultPermissionsSubmitter } from './DefaultPermissionsSubmitters'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { permissionLib } from '@/services/permissions/lib'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const allowedAsDefault = permissionLib.allowedAsDefault()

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
                refreshOnSuccess
                saveBar
                defaultValues={{
                    permissions: defaultPermissions.filter(permission => allowedAsDefault.includes(permission)),
                    basedOnPermissions: defaultPermissions,
                }}
                props={{ defaultPermissions }}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
