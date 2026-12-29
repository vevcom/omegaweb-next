import { revueAdminNavDef } from '@/app/(revue)/revue/(static-theme)/admin/revueAdminNavDef'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: revueAdminRoutes.frontpage,
    operation: ({ session }) => revueAdminNavDef.authorizeAny(session),
    metadata: () => ({ title: 'Administrasjon' }),
    render: () => <p className="text-base-content/80">Velg hva du vil administrere i menyen</p>,
})

export default page
export { generateMetadata }
