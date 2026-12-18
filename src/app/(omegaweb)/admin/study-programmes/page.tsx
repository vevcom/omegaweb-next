import UpdateStudyProgrammeForm from './UpdateStudyProgrammeForm'
import StudyProgrammeTableBody from './StudyProgrammeTableBody'
import { CreateStudyProgrammeAllowed, UpdateStudyProgrammeAllowed } from './studyProgrammeSubmitters'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('study-programmes', session)
        return studyProgrammeOperations.readMany({})
    },
    metadata: () => ({ title: 'Studieprogrammer' }),
    render: ({ data: studyprogrammes }) => (
        <PageWrapper
            headerItem={
                <CreateStudyProgrammeAllowed>
                    <AddHeaderItemPopUp popUpKey="CreateStudyProgramme">
                        <UpdateStudyProgrammeForm />
                    </AddHeaderItemPopUp>
                </CreateStudyProgrammeAllowed>
            }
        >
            <table className="ohma-table">
                <thead>
                    <tr>
                        <UpdateStudyProgrammeAllowed><th>Rediger</th></UpdateStudyProgrammeAllowed>
                        <th>Navn</th>
                        <th>Kode</th>
                        <th>Instituttkode</th>
                        <th>Startklasse</th>
                        <th>Lengde på studiet</th>
                        <th>Del av Omega</th>
                    </tr>
                </thead>
                <StudyProgrammeTableBody studyprogrammes={studyprogrammes} />
            </table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
