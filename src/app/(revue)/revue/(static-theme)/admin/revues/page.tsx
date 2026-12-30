import RevueRow from './RevueRow'
import CreateRevueForm from '@/app/(revue)/_components/CreateRevueForm'
import { CreateRevueSubmitter } from '@/app/(revue)/_components/RevueSubmitters'
import { revueAdminNavDef } from '@/app/(revue)/revue/(static-theme)/admin/revueAdminNavDef'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import HeaderRow from '@/components/HeaderItems/HeaderRow'
import { Form } from '@/components/Form/Form'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const createPopUpKey = 'CreateRevue'

const { page, generateMetadata } = serverPage({
    route: revueAdminRoutes.revues,
    operation: async ({ session }) => {
        await revueAdminNavDef.authorize('revues', session)
        return {
            revues: await revueServerCapabilities.readMany({}),
            groupsForNewRevue: await revueGroupServerCapabilities.readManyForNewRevue({}),
        }
    },
    metadata: () => ({ title: 'Revyer' }),
    render: ({ data: { revues, groupsForNewRevue } }) => (
        <div className="flex flex-col gap-4">
            <h1 className="m-0">Revyer</h1>
            <HeaderRow createItem={
                <Form.Allowed submitter={CreateRevueSubmitter}>
                    <AddHeaderItemPopUp popUpKey={createPopUpKey}>
                        <CreateRevueForm closePopUpOnSuccess={createPopUpKey} on="admin" groups={groupsForNewRevue} />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            } />
            <p className="m-0 text-base-content/80">
                Den nyeste revyen er den forsiden løfter frem. Navnet til en revy er navnet på artikkelen dens.
            </p>
            {revues.length === 0
                ? <p className="m-0 text-base-content/80">Det er ingen revyer ennå.</p>
                : <ul className="m-0 p-0 list-none border-b border-base-300">
                    {revues.map(revue => <RevueRow
                        key={revue.id}
                        revue={{
                            year: revue.year,
                            name: revue.name,
                            themeBackground: revue.themeBackground,
                            themePrimary: revue.themePrimary,
                            themeSecondary: revue.themeSecondary,
                            themeAccent: revue.themeAccent,
                        }}
                    />)}
                </ul>}
        </div>
    ),
})

export default page
export { generateMetadata }
