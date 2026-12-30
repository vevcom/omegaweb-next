import SpecialCollectionPanel from './SpecialCollectionPanel'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { specialImagePanelServerCapabilities } from '@/capabilities/images/specialPanels/serverCapabilities'
import { imageCollectionRoutes } from '@/app/(omegaweb)/image-collections/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: imageCollectionRoutes.special,
    operation: async ({ params: { specialName } }) => {
        const collection = await specialImagePanelServerCapabilities[specialName].readCollection({})
        return { specialName, collection }
    },
    metadata: (data) => ({ title: data.collection.name }),
    render: ({ data }) => (
        <PageWrapper>
            {data.collection.description && (
                <p className="block text-m text-base-content/80 mb-4">{data.collection.description}</p>
            )}
            <main>
                <SpecialCollectionPanel special={data.specialName} />
            </main>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
