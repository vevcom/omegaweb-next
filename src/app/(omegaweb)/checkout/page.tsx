import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Button from '@/components/UI/Button'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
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
