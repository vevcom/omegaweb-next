import DynamicCollectionPanel from './DynamicCollectionPanel'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ name: string }>) => {
        const collectionName = decodeURIComponent(params.name)

        const collection = await dynamicImageOperations.readCollection({ params: { collectionName } })

        const [doubleLevelVisibility, licenses] = await Promise.all([
            dynamicImageOperations.visibility.readDoubleLevelMatrix({
                implementationParams: { collectionId: collection.id }
            }),
            licenseOperations.readAll({}),
        ])

        return { collection, doubleLevelVisibility, licenses }
    },
    metadata: (data) => ({ title: data.collection.name }),
    // The page chrome lives in DynamicCollectionPanel: the admin controls go in the wrapper's
    // header slot and the image panel they refresh in its body, so both have to be rendered from
    // the same client component.
    render: ({ data }) => (
        <DynamicCollectionPanel
            collection={data.collection}
            doubleLevelVisibility={data.doubleLevelVisibility}
            licenses={data.licenses}
        />
    ),
})

export default page
export { generateMetadata }
