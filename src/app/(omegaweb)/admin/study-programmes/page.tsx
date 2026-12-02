import UpdateStudyProgrammeForm from './UpdateStudyProgrammeForm'
import StudyProgrammeTableBody from './StudyProgrammeTableBody'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('study-programmes', session)
        return studyProgrammeOperations.readMany({})
    },
    capabilities: () => ({
        create: { capability: studyProgrammeCapabilities.create },
        edit: { capability: studyProgrammeCapabilities.update },
    }),
    metadata: () => ({ title: 'Studieprogrammer' }),
    render: ({ data: studyprogrammes, allowed }) => (
        <PageWrapper
            headerItem={
                allowed.create.authorized && (
                    <AddHeaderItemPopUp popUpKey="CreateStudyProgramme">
                        <UpdateStudyProgrammeForm />
                    </AddHeaderItemPopUp>
                )
            }
        >
            <table className="ohma-table">
                <thead>
                    <tr>
                        {allowed.edit.authorized && <th>Rediger</th>}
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
