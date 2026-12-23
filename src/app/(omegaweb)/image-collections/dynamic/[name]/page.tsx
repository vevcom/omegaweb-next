import DynamicCollectionPanel from './DynamicCollectionPanel'
import { dynamicImageServerCapabilities } from '@/capabilities/images/dynamic/serverCapabilities'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import GroupsProvider from '@/contexts/Groups'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ name: string }>) => {
        const collectionName = decodeURIComponent(params.name)

        const collection = await dynamicImageServerCapabilities.readCollection({ params: { collectionName } })

        const doubleLevelVisibility = await dynamicImageServerCapabilities.visibility.readDoubleLevelMatrix({
            implementationParams: { collectionId: collection.id }
        })

        // The page says who sees and administrates the album, and offers both to change to those who may.
        const namesGroups = [doubleLevelVisibility.regularLevel, doubleLevelVisibility.adminLevel]
            .some(level => level.requirements.length > 0)
        const authorizerData = { visibility: doubleLevelVisibility }
        const mayChangeVisibility = Object.values(runCapabilities(session, {
            regular: { capability: dynamicImageCapabilities.visibility.updateRegularLevel, authorizerData },
            admin: { capability: dynamicImageCapabilities.visibility.updateAdminLevel, authorizerData },
        })).some(level => level.authorized)
        const groups = namesGroups || mayChangeVisibility
            ? await groupServerCapabilities.readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
            : null

        return { collection, doubleLevelVisibility, groups }
    },
    metadata: (data) => ({ title: data.collection.name }),
    // The page chrome lives in DynamicCollectionPanel: the admin controls go in the wrapper's
    // header slot and the image panel they refresh in its body, so both have to be rendered from
    // the same client component.
    render: ({ data }) => (
        <GroupsProvider groups={data.groups}>
            <DynamicCollectionPanel
                collection={data.collection}
                doubleLevelVisibility={data.doubleLevelVisibility}
            />
        </GroupsProvider>
    ),
})

export default page
export { generateMetadata }
