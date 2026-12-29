'use client'

import UpdateStudyProgrammeForm from './UpdateStudyProgrammeForm'
import { UpdateStudyProgrammeSubmitter } from './StudyProgrammeSubmitters'
import { Form } from '@/components/Form/Form'
import PopUp from '@/components/PopUp/PopUp'
import { ClassLevelConfig } from '@/services/groups/constants'
import SiteLink from '@/components/SiteLink/SiteLink'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { StudyProgramme } from '@/prisma-generated-pn-types'


export default function StudyProgrammeTableBody({ studyprogrammes }: { studyprogrammes: StudyProgramme[] }) {
    return <tbody>
        {studyprogrammes.map(studyProgramme =>
            <tr key={studyProgramme.id}>
                <Form.Allowed submitter={UpdateStudyProgrammeSubmitter}>
                    <td className="text-center"><PopUp
                        showButtonContent={<>
                            <FontAwesomeIcon icon={faPencil} />
                            <span className="sr-only">Rediger {studyProgramme.name}</span>
                        </>}
                        showButtonClass="relative w-[30px] h-[30px] border-none bg-transparent"
                        popUpKey={`UpdateStudyProgramme${studyProgramme.id}`}
                    >
                        <UpdateStudyProgrammeForm studyProgramme={studyProgramme} />
                    </PopUp></td>
                </Form.Allowed>
                <th>
                    <SiteLink to={adminRoutes.studyProgrammes.studyProgramme(studyProgramme)}>
                        {studyProgramme.name}
                    </SiteLink>
                </th>
                <td>{studyProgramme.code}</td>
                <td>{studyProgramme.instituteCode ?? ''}</td>
                <td>{studyProgramme.classLevel ? ClassLevelConfig[studyProgramme.classLevel].name : ''}</td>
                <td>{studyProgramme.yearsLength ?? ''}</td>
                <td>{studyProgramme.partOfOmega ? 'Ja' : 'Nei'}</td>
            </tr>
        )}
    </tbody>
}
