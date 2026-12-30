import {
    UpdatePermissionsOfGroupSubmitter,
} from '@/app/(omegaweb)/admin/(permissions)/permissions-of-groups/PermissionsOfGroupSubmitters'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Permission from '@/components/Permission/Permission'
import ButtonLink from '@/components/UI/ButtonLink'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { permissionServerCapabilities } from '@/capabilities/permissions/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.permissionsOfGroups.group,
    operation: async ({ params: { groupId }, session }) => {
        await authorizeAdminPage('permissions-of-groups', session)
        const [group, defaultPermissions] = await Promise.all([
            permissionServerCapabilities.readPermissionsOfGroup({ params: { groupId } }),
            permissionServerCapabilities.readDefaultPermissions({}),
        ])
        return { group, defaultPermissions }
    },
    metadata: ({ group }) => ({ title: `Tilganger for ${group.name}` }),
    render: ({ data: { group, defaultPermissions } }) => (
        <PageWrapper>
            <div className="flex flex-col items-start gap-2">
                <ButtonLink className="font-light m-0!" to={adminRoutes.permissionsOfGroups}>
                    Velg en annen gruppe
                </ButtonLink>
                {group.pensioned ? <i>
                    {group.name} er pensjonert, så tilgangene kan ikke endres før gruppen er
                    gjenopprettet. {group.permissions.length ? 'Dette er tilgangene den har.' : 'Den har ingen tilganger.'}
                </i> : <i>
                    Kryssene er tilgangene {group.name} har fått. Alle aktive medlemmer av gruppen har dem, i tillegg
                    til standardtilgangene.
                </i>}
            </div>
            <Form.Form
                submitter={Submitter.bind(UpdatePermissionsOfGroupSubmitter, {
                    params: { groupId: group.id },
                    authorizerData: { pensioned: group.pensioned },
                })}
                submitText="Lagre"
                refreshOnSuccess
                saveBar
                defaultValues={{ permissions: group.permissions, basedOnPermissions: group.permissions }}
                props={{ defaultPermissions }}
                fallback={
                    <div className="flex flex-col gap-4 mt-4">
                        {group.permissions.map(permission => <Permission key={permission} permission={permission} />)}
                    </div>
                }
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
