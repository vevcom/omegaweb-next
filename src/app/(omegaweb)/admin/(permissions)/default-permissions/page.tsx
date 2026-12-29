import { texts } from './texts'
import { UpdateDefaultPermissionsSubmitter } from './DefaultPermissionsSubmitters'
import { Form } from '@/components/Form/Form'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { permissionsAllowedAsDefault } from '@/services/permissions/constants'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const allowedAsDefault = permissionsAllowedAsDefault()

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('default-permissions', session)
        return permissionServerCapabilities.readDefaultPermissions({})
    },
    metadata: () => ({ title: texts.defaultPermissions }),
    render: ({ data: defaultPermissions }) => (
        <>
            <h1 className="text-base-content">Standardtilganger</h1>
            <i>Dette er tilganger alle har på nettsiden, uavhengig av innlogging og gruppetilhørighet.</i>
            <Form.Form
                submitter={UpdateDefaultPermissionsSubmitter}
                submitText={texts.save}
                defaultValues={{
                    permissions: defaultPermissions.filter(permission => allowedAsDefault.includes(permission)),
                }}
                props={{ defaultPermissions }}
            />
        </>
    ),
})

export default page
export { generateMetadata }
