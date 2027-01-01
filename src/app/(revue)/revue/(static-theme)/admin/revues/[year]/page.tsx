import RevueAdminMetaForms from './RevueAdminMetaForms'
import RevueGroupsInRevueForms from './RevueGroupsInRevueForms'
import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import { releaseText } from '@/app/(revue)/_lib/releaseText'
import { revueAdminNavDef } from '@/app/(revue)/revue/(static-theme)/admin/revueAdminNavDef'
import { settingsOfRevue } from '@/app/(revue)/_lib/settingsOfRevue'
import SiteLink from '@/components/SiteLink/SiteLink'
import { revueServerCapabilities } from '@/capabilities/revue/serverCapabilities'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const sectionClassName = `
    flex flex-col gap-4 p-4 rounded-round bg-base-200
    [&>h2]:m-0 [&>h2]:text-l
`

const { page, generateMetadata } = serverPage({
    route: revueAdminRoutes.revues.revue,
    operation: async ({ params, session }) => {
        await revueAdminNavDef.authorize('revues', session)
        const revue = await revueServerCapabilities.readWithSecrets({ params })
        const [groupsInRevue, groups] = await Promise.all([
            revueGroupServerCapabilities.readManyInRevue({ params: { revueId: revue.id } }),
            revueGroupServerCapabilities.readMany({}),
        ])
        return { revue, groupsInRevue, groups }
    },
    metadata: ({ revue }) => ({ title: `Administrer ${revue.name}` }),
    render: ({ data: { revue, groupsInRevue, groups } }) => (
        <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-2">
                <h1 className="m-0">{revue.name}</h1>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-base-content/80 text-s">
                    <span>{revue.year}</span>
                    {!revue.released && <span>{releaseText(revue)}</span>}
                    <SiteLink to={revueMainLink(revue)}>{revue.released ? 'Revyens side' : 'Revyens teaser'}</SiteLink>
                </div>
            </header>

            <section className={sectionClassName}>
                <h2>Grupper i revyen</h2>
                <RevueGroupsInRevueForms
                    revueId={revue.id}
                    groupsInRevue={groupsInRevue}
                    groupsNotInRevue={groups
                        .filter(group => !groupsInRevue.some(inRevue => inRevue.id === group.id))
                        .flatMap(group => {
                            const own = (group.committee ?? group.revueSubGroup)?.group
                            return own ? [{ id: group.id, name: group.name, type: group.type, order: own.order }] : []
                        })}
                />
            </section>

            <section className={sectionClassName}>
                <RevueAdminMetaForms revue={settingsOfRevue(revue)} />
            </section>
        </div>
    ),
})

export default page
export { generateMetadata }
