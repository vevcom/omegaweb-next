import UpdateStudyProgrammeForm from './UpdateStudyProgrammeForm'
import StudyProgrammeTableBody from './StudyProgrammeTableBody'
import { CreateStudyProgrammeSubmitter, UpdateStudyProgrammeSubmitter } from './StudyProgrammeSubmitters'
import { Form } from '@/components/Form/Form'
import { studyProgrammeServerCapabilities } from '@/capabilities/groups/studyProgrammes/serverCapabilities'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import Table from '@/components/Table/Table'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.studyProgrammes,
    operation: async ({ session }) => {
        await authorizeAdminPage('study-programmes', session)
        return studyProgrammeServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'Studieprogrammer' }),
    render: ({ data: studyprogrammes }) => (
        <PageWrapper
            createItem={
                <Form.Allowed submitter={CreateStudyProgrammeSubmitter}>
                    <AddHeaderItemPopUp popUpKey="CreateStudyProgramme">
                        <UpdateStudyProgrammeForm />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <Table>
                <thead>
                    <tr>
                        <Form.Allowed submitter={UpdateStudyProgrammeSubmitter}><th>Rediger</th></Form.Allowed>
                        <th>Navn</th>
                        <th>Kode</th>
                        <th>Instituttkode</th>
                        <th>Startklasse</th>
                        <th>Lengde på studiet</th>
                        <th>Del av Omega</th>
                    </tr>
                </thead>
                <StudyProgrammeTableBody studyprogrammes={studyprogrammes} />
            </Table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
