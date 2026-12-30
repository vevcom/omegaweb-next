import AddNews from './AddNews'
import CurrentNews from './CurrentNews'
import { CreateNewsSubmitter } from './NewsSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { serverPage } from '@/app/ServerPage'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'

const { page, generateMetadata } = serverPage({
    route: newsRoutes.list,
    operation: () => ({}),
    capabilities: () => ({
        create: { capability: newsCapabilities.create },
    }),
    metadata: () => ({ title: 'Nyheter' }),
    render: ({ allowed }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-4">
                    <ArchiveLink href={newsRoutes.archive.href} />
                    <Form.Allowed submitter={CreateNewsSubmitter}>
                        <AddHeaderItemPopUp popUpKey="createNewsPop">
                            <div className="min-w-[20vw]">
                                <WithGroups
                                    when={allowed.create.authorized}
                                    fallback={<Skeleton className="h-[30rem] w-full" />}
                                >
                                    <AddNews />
                                </WithGroups>
                            </div>
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }
        >
            <main className="image-card-list">
                <CurrentNews />
            </main>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
