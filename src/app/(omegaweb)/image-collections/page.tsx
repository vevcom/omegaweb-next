import MakeNewCollection from './MakeNewCollection'
import ImageCollectionList from './ImageCollectionList'
import ToggleShowAdminCollections from './ToggleShowAdminCollections'
import { DynamicImageCollectionPagingProvider } from '@/contexts/paging/DynamicImageCollectionPaging'
import CollectionCardLink from '@/components/Image/Collection/CollectionCardLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const pageSize = 12

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams }: PageOperationArgs) => {
        const showOnlyCollectionsSessionAdministrates =
            QueryParams.onlyAdministratedCollections.decode(searchParams) ?? false
        const details = { showOnlyCollectionsSessionAdministrates }

        const collections = await dynamicImageOperations.readCollectionPage({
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
        })

        return { collections, details, showOnlyCollectionsSessionAdministrates }
    },
    capabilities: () => ({
        createCollection: { capability: dynamicImageCapabilities.createCollection },
    }),
    metadata: () => ({ title: 'Fotogalleri' }),
    render: ({ data, allowed }) => (
        <PageWrapper headerItem={allowed.createCollection.authorized && <MakeNewCollection />}>
            <DynamicImageCollectionPagingProvider
                startPage={{
                    pageSize,
                    page: 1,
                }}
                details={data.details}
                authorizerData={{ onlyAdministrated: data.showOnlyCollectionsSessionAdministrates }}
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
                />
            </DynamicImageCollectionPagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
