import OmegaquoteList from './OmegaquotesQuoteList'
import OmegaquoteQuote from './OmegaquotesQuote'
import CreateOmegaquoteForm from './CreateOmegaquoteForm'
import { OmegaquotePagingProvider } from '@/contexts/paging/OmegaquotesPaging'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { serverPage } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    operation: async () => omegaquoteOperations.readPage({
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
        <PageWrapper headerItem={session.user && <CreateOmegaquoteForm userId={session.user.id} />}>
            <OmegaquotePagingProvider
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
            </OmegaquotePagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
