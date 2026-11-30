import LockerIdForm from './LockerIdForm'
import LockerList from './LockerList'
import LockerScanner from './LockerScanner'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { LockerPagingProvider } from '@/contexts/paging/LockerPaging'
import { lockerOperations } from '@/services/lockers/operations'
import { serverPage } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    operation: () => lockerOperations.readPage({
        params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
    }),
    metadata: () => ({ title: 'Skap' }),
    render: ({ data: lockers }) => (
        <PageWrapper headerItem={
            <div className="flex justify-between items-end flex-wrap w-full gap-2">
                <LockerIdForm />
                <LockerScanner />
            </div>
        }>
            <LockerPagingProvider
                // EndlessScroll renders the first page too, from the server's rows and the cursor after them.
                startPage={{
                    pageSize,
                    page: 0
                }}
                details={undefined}
                serverRenderedData={lockers}
            >
                <LockerList />
            </LockerPagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
