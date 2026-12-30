import CreateOmbul from './CreateOmbul'
import OmbulCover from './OmbulCover'
import { CreateOmbulSubmitter } from './OmbulSubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import EmptyText from '@/components/UI/EmptyText'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { ombulServerCapabilities } from '@/capabilities/ombul/serverCapabilities'
import { ombulRoutes } from '@/app/(omegaweb)/ombul/routes'
import { serverPage, withFallback } from '@/app/ServerPage'
import type { ExpandedOmbul } from '@/services/ombul/types'

const { page, generateMetadata } = serverPage({
    route: ombulRoutes.list,
    operation: async () => {
        const [latestOmbul, ombuls] = await Promise.all([
            withFallback(ombulServerCapabilities.readLatest({}), null),
            ombulServerCapabilities.readAll({}),
        ])
        return { latestOmbul, ombuls }
    },
    metadata: () => ({ title: 'Ombul' }),
    render: ({ data }) => {
        const yearsWithOmbul = Object.entries(data.ombuls.reduce((groups, ombul) => {
            const year = ombul.year
            if (!groups[year]) {
                groups[year] = []
            }
            groups[year].push(ombul)
            return groups
        }, {} as Record<number, ExpandedOmbul[]>)).toSorted(
            ([yearOne], [yearTwo]) => parseInt(yearTwo, 10) - parseInt(yearOne, 10)
        )

        return (
            <PageWrapper
                createItem={
                    <Form.Allowed submitter={CreateOmbulSubmitter}>
                        <AddHeaderItemPopUp popUpKey="create ombul">
                            <CreateOmbul latestOmbul={data.latestOmbul} />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                }
            >
                {yearsWithOmbul.length === 0 && <EmptyText>Ingen ombuler ennå.</EmptyText>}
                <div className="mt-4 flex flex-col">
                    {
                        yearsWithOmbul.map(([year, ombulsInYear]) => (
                            <div key={year}>
                                <h1>{year}</h1>
                                <div className="
                                    w-full image-card-list
                                    [&>*]:w-full
                                ">
                                    {
                                        ombulsInYear.map(ombul => (
                                            <OmbulCover key={ombul.id} ombul={ombul} />
                                        ))
                                    }
                                </div>
                            </div>
                        ))
                    }
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
