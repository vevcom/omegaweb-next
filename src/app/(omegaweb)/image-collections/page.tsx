import MakeNewCollection from './MakeNewCollection'
import ImageCollectionList from './ImageCollectionList'
import ToggleShowAdminCollections from './ToggleShowAdminCollections'
import { DynamicImageCollectionPagingProvider } from '@/contexts/paging/DynamicImageCollectionPaging'
import CollectionCardLink from '@/components/Image/Collection/CollectionCardLink'
import { readSpecialCollections } from '@/components/Image/Collection/readSpecialCollections'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { dynamicImageAuth } from '@/services/images/dynamic/auth'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { PageSizeDynamicImageCollection } from '@/contexts/paging/DynamicImageCollectionPaging'

const pageSize: PageSizeDynamicImageCollection = 12
const makeNewCollectionPopUpKey = 'MakeNewCollection'

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams }: PageOperationArgs) => {
        const showOnlyCollectionsSessionAdministrates =
            QueryParams.onlyAdministratedCollections.decode(searchParams) ?? false
        const details = { showOnlyCollectionsSessionAdministrates }

        const [collections, specialCollections] = await Promise.all([
            dynamicImageOperations.readCollectionPage({
                params: {
                    paging: {
                        page: {
                            pageSize,
                            page: 0,
                            cursor: null,
                        },
                        details,
                    },
                },
            }),
            readSpecialCollections(),
        ])

        return { collections, specialCollections, details, showOnlyCollectionsSessionAdministrates }
    },
    capabilities: () => ({
        canCreateCollection: dynamicImageAuth.createCollection,
    }),
    metadata: () => ({ title: 'Fotogalleri' }),
    render: ({ data, capabilities }) => (
        <PageWrapper headerItem={capabilities.canCreateCollection.authorized && (
            <AddHeaderItemPopUp popUpKey={makeNewCollectionPopUpKey}>
                <WithGroups fallback={<Skeleton className="h-[30rem] w-[40rem] max-w-full" />}>
                    <MakeNewCollection popUpKey={makeNewCollectionPopUpKey} />
                </WithGroups>
            </AddHeaderItemPopUp>
        )}>
            <DynamicImageCollectionPagingProvider
                startPage={{
                    pageSize,
                    page: 1,
                }}
                details={data.details}
                serverRenderedData={data.collections}
            >
                <ImageCollectionList
                    toggle={
                        <ToggleShowAdminCollections
                            showOnlyCollectionsSessionAdministrates={data.showOnlyCollectionsSessionAdministrates}
                        />
                    }
                    serverRendered={data.collections.map(collection => (
                        <CollectionCardLink key={collection.id} collection={collection} />
                    ))}
                    specialCollections={data.specialCollections}
                />
            </DynamicImageCollectionPagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
