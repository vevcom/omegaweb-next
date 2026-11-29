import DynamicCollectionPanel from './DynamicCollectionPanel'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import GroupsProvider from '@/contexts/Groups'
import PopUpProvider from '@/contexts/PopUp'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ name: string }>) => {
        const collectionName = decodeURIComponent(params.name)

        const collection = await dynamicImageOperations.readCollection({ params: { collectionName } })

        // Readable only by those who administrate the collection - a visitor without that access
        // simply gets no admin controls.
        const doubleLevelVisibility = await withFallback(
            dynamicImageOperations.visibility.readDoubleLevelMatrix({
                params: { collectionId: collection.id }
            }),
            null
        )

        const groups = doubleLevelVisibility
            ? await readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
            : null

        return { collection, doubleLevelVisibility, groups }
    },
    metadata: (data) => ({ title: data.collection.name }),
    // The page chrome lives in DynamicCollectionPanel: the admin controls go in the wrapper's
    // header slot and the image panel they refresh in its body, so both have to be rendered from
    // the same client component.
    render: ({ data }) => (
        <GroupsProvider groups={data.groups}>
            <PopUpProvider>
                <DynamicCollectionPanel
                    collection={data.collection}
                    doubleLevelVisibility={data.doubleLevelVisibility}
                />
            </PopUpProvider>
        </GroupsProvider>
    ),
})

export default page
export { generateMetadata }
