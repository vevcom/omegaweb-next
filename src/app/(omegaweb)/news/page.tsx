import AddNews from './AddNews'
import CurrentNews from './CurrentNews'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'

const { page, generateMetadata } = serverPage({
    operation: () => ({}),
    capabilities: () => ({
        canCreate: { capability: newsCapabilities.create },
    }),
    metadata: () => ({ title: 'Nyheter' }),
    render: ({ capabilities }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-4">
                    <ArchiveLink href={appHref('/news/archive')} />
                    {
                        capabilities.canCreate.authorized && (
                            <AddHeaderItemPopUp popUpKey="createNewsPop">
                                <AddNews />
                            </AddHeaderItemPopUp>
                        )
                    }
                </div>
            }
        >
            <main className="image-card-list">
                <CurrentNews />
            </main>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
