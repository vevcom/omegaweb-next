import LockerIdForm from './LockerIdForm'
import LockerList from './LockerList'
import LockerScanner from './LockerScanner'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { LockerPaging } from '@/contexts/paging/LockerPaging'
import { Paging } from '@/components/Paging/Paging'
import { lockerServerCapabilities } from '@/capabilities/lockers/serverCapabilities'
import { lockerRoutes } from '@/app/(omegaweb)/lockers/routes'
import { serverPage } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: lockerRoutes.list,
    operation: () => lockerServerCapabilities.readPage({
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
            <Paging.Provider
                paging={LockerPaging}
                // Paging.EndlessScroll renders the first page too, from the server's rows and the cursor after them.
                startPage={{
                    pageSize,
                    page: 0
                }}
                details={undefined}
                serverRenderedData={lockers}
            >
                <LockerList />
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
