import MakeNewCollection, { CreateImageCollectionSubmitter } from './MakeNewCollection'
import ImageCollectionList from './ImageCollectionList'
import ToggleShowAdminCollections from './ToggleShowAdminCollections'
import { DynamicImageCollectionPaging } from '@/contexts/paging/DynamicImageCollectionPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import CollectionCardLink from '@/components/Image/Collection/CollectionCardLink'
import { readSpecialCollections } from '@/components/Image/Collection/readSpecialCollections'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { dynamicImageServerCapabilities } from '@/capabilities/images/dynamic/serverCapabilities'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const pageSize = 12
const makeNewCollectionPopUpKey = 'MakeNewCollection'

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams }: PageOperationArgs) => {
        const showOnlyCollectionsSessionAdministrates =
            QueryParams.onlyAdministratedCollections.decode(searchParams) ?? false
        const details = { showOnlyCollectionsSessionAdministrates }

        const [collections, specialCollections] = await Promise.all([
            dynamicImageServerCapabilities.readCollectionPage({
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
        createCollection: { capability: dynamicImageCapabilities.createCollection },
    }),
    metadata: () => ({ title: 'Fotogalleri' }),
    render: ({ data, allowed }) => (
        <PageWrapper createItem={
            <Form.Allowed submitter={CreateImageCollectionSubmitter}>
                <AddHeaderItemPopUp popUpKey={makeNewCollectionPopUpKey}>
                    <div className="mobile:min-w-[546px]">
                        <WithGroups
                            when={allowed.createCollection.authorized}
                            fallback={<Skeleton className="h-[30rem] w-full" />}
                        >
                            <MakeNewCollection popUpKey={makeNewCollectionPopUpKey} />
                        </WithGroups>
                    </div>
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <Paging.Provider
                paging={PagingContext.bind(DynamicImageCollectionPaging, {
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
                    specialCollections={data.specialCollections}
                />
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
