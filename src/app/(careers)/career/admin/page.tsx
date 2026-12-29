import { texts } from './texts'
import { careerAdminNavDef } from '@/app/(careers)/career/admin/careerAdminNavDef'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => careerAdminNavDef.authorizeAny(session),
    metadata: () => ({ title: texts.administration }),
    render: ({ pickText }) => <p className="text-base-content/80">{pickText(texts.chooseInMenu)}</p>,
})

export default page
export { generateMetadata }
