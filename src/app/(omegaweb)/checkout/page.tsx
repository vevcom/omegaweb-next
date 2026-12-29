import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Button from '@/components/UI/Button'
import { checkoutRoutes } from '@/app/(omegaweb)/checkout/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: checkoutRoutes.page,
    operation: () => ({}),
    metadata: () => ({ title: 'Betaling' }),
    render: () => (
        <PageWrapper>
            <p>Her kommer kassen din!</p>
            <Button>Betal</Button>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
