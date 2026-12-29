import AddNews from './AddNews'
import CurrentNews from './CurrentNews'
import { CreateNewsSubmitter } from './NewsSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'

const { page, generateMetadata } = serverPage({
    operation: () => ({}),
    capabilities: () => ({
        create: { capability: newsCapabilities.create },
    }),
    metadata: () => ({ title: 'Nyheter' }),
    render: ({ allowed }) => (
        <PageWrapper
            createItem={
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
            }
            archiveHref={appHref('/news/archive')}
        >
            <main className="image-card-list">
                <CurrentNews />
            </main>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
