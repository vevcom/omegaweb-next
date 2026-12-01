import { UpdateDefaultPermissionsField, UpdateDefaultPermissionsSubmitter } from './defaultPermissionsSubmitters'
import { permissionOperations } from '@/services/permissions/operations'
import { permissionsAllowedAsDefault } from '@/services/permissions/constants'
import { permissionCapabilities } from '@/capabilities/permissions/capabilities'
import DisplayAllPermissions from '@/components/Permission/DisplayAllPermissions'
import Checkbox from '@/components/UI/Checkbox'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const allowedAsDefault = permissionsAllowedAsDefault()

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('default-permissions', session)
        return permissionOperations.readDefaultPermissions({})
    },
    capabilities: () => ({
        canUpdateDefaultPermissions: { capability: permissionCapabilities.updateDefaultPermissions },
    }),
    metadata: () => ({ title: 'Standardtilganger' }),
    render: ({ data: defaultPermissions, capabilities }) => (
        <>
            <h1 className="text-base-content">Standardtilganger</h1>
            <i>Dette er tilganger alle har på nettsiden, uavhengig av innlogging og gruppetilhørighet.</i>
            {capabilities.canUpdateDefaultPermissions.authorized &&
            <UpdateDefaultPermissionsSubmitter submitText="Lagre" defaultValues={{
                permissions: defaultPermissions.filter(permission => allowedAsDefault.includes(permission)),
            }}>
                <DisplayAllPermissions renderBesidePermission={permission => (allowedAsDefault.includes(permission)
                    ? <UpdateDefaultPermissionsField
                        kind="choices"
                        name="permissions"
                        label={permission}
                        errorRoom={false}
                        options={[{ value: permission, label: null }]}
                    />
                    : <Checkbox
                        disabled
                        defaultChecked={defaultPermissions.includes(permission)}
                        title="Denne tilgangen kan ikke være en standardtilgang"
                    />
                )} />
            </UpdateDefaultPermissionsSubmitter>
            }
        </>
    ),
})

export default page
export { generateMetadata }
