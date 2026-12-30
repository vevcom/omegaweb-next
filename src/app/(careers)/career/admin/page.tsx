import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { careerAdminRoutes } from '@/app/(careers)/career/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: careerAdminRoutes.frontpage,
    operation: ({ session }) => careerAdminNavDef.authorizeAny(session),
    metadata: () => ({ title: 'Administrasjon' }),
    render: () => <p className="text-base-content/80">Velg hva du vil administrere i menyen</p>,
})

export default page
export { generateMetadata }
