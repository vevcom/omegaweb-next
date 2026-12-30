import OmegaquoteList from './OmegaquotesQuoteList'
import OmegaquoteQuote from './OmegaquotesQuote'
import CreateOmegaquoteForm from './CreateOmegaquoteForm'
import { OmegaquotePaging } from '@/contexts/paging/OmegaquotesPaging'
import { Paging } from '@/components/Paging/Paging'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { omegaquoteServerCapabilities } from '@/capabilities/omegaquotes/serverCapabilities'
import { omegaquoteRoutes } from '@/app/(omegaweb)/omegaquotes/routes'
import { serverPage } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: omegaquoteRoutes.page,
    operation: async () => omegaquoteServerCapabilities.readPage({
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
    metadata: () => ({ title: 'Omegaquotes' }),
    render: ({ data: quotes, session }) => (
        <PageWrapper createItem={session.user && <CreateOmegaquoteForm userId={session.user.id} />}>
            <Paging.Provider
                paging={OmegaquotePaging}
                startPage={{
                    pageSize,
                    page: 1,
                }}
                details={undefined}
                serverRenderedData={quotes}
            >
                <main>
                    <OmegaquoteList
                        serverRendered={quotes.map(quote => <OmegaquoteQuote key={quote.id} quote={quote}/>)}
                    />
                </main>
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
