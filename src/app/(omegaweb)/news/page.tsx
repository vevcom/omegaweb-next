import AddNews from './AddNews'
import CurrentNews from './CurrentNews'
import { CreateNewsAllowed } from './newsSubmitters'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'

const { page, generateMetadata } = serverPage({
    operation: () => ({}),
    metadata: () => ({ title: 'Nyheter' }),
    render: () => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-4">
                    <ArchiveLink href={appHref('/news/archive')} />
                    <CreateNewsAllowed>
                        <AddHeaderItemPopUp popUpKey="createNewsPop">
                            <AddNews />
                        </AddHeaderItemPopUp>
                    </CreateNewsAllowed>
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
