import MakeNewCollection from './MakeNewCollection'
import ImageCollectionList from './ImageCollectionList'
import ToggleShowAdminCollections from './ToggleShowAdminCollections'
import { DynamicImageCollectionPaging } from '@/contexts/paging/DynamicImageCollectionPaging'
import { Paging } from '@/contexts/paging/Paging'
import CollectionCardLink from '@/components/Image/Collection/CollectionCardLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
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
    metadata: () => ({ title: 'Fotogalleri' }),
    render: ({ data }) => (
        <PageWrapper headerItem={<MakeNewCollection />}>
            <Paging.Provider
                paging={Paging.bind(DynamicImageCollectionPaging, {
                    authorizerData: { onlyAdministrated: data.showOnlyCollectionsSessionAdministrates },
                })}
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
                />
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
