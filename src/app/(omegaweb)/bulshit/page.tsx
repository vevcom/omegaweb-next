import BulshitList from './BulshitList'
import Bulshit from './Bulshit'
import BulshitForm from './CreateBulshitForm'
import { BulshitPaging } from '@/contexts/paging/BulshitPaging'
import { Paging } from '@/components/Paging/Paging'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { bulshitServerCapabilities } from '@/capabilities/bulshit/serverCapabilities'
import { bulshitRoutes } from '@/app/(omegaweb)/bulshit/routes'
import { serverPage, withFallback } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: bulshitRoutes.page,
    // Someone who may not read the page still gets it, empty - they may be allowed to create.
    operation: async () => withFallback(
        bulshitServerCapabilities.readPage({
            params: {
                paging: {
                    page: {
                        pageSize,
                        page: 0,
                        cursor: null,
                    },
                    details: undefined
                }
            }
        }),
        null,
        ['UNAUTHORIZED', 'UNAUTHENTICATED']
    ),
    metadata: () => ({ title: 'Bulshit' }),
    render: ({ data: bulshits, session }) => (
        <PageWrapper createItem={session.user && <BulshitForm bulshitPosterId={session.user.id} />}>
            {bulshits && (
                <Paging.Provider
                    paging={BulshitPaging}
                    // router.refresh() after a submit hands down a new first page, but the provider
                    // seeds its paging state from serverRenderedData only on mount. Keying on the
                    // first page remounts it, so a new quote cannot push one out of sight.
                    key={bulshits.map(bulshit => bulshit.id).join(',')}
                    startPage={{
                        pageSize,
                        page: 1,
                    }}
                    details={undefined}
                    serverRenderedData={bulshits}
                >
                    <main>
                        <BulshitList
                            serverRendered={bulshits.map(bulshit => <Bulshit key={bulshit.id} quote={bulshit} />)}
                        />
                    </main>
                </Paging.Provider>
            )}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
