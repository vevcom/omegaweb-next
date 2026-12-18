'use client'

import UpdateStudyProgrammeForm from './UpdateStudyProgrammeForm'
import PopUp from '@/components/PopUp/PopUp'
import { ClassLevelConfig } from '@/services/groups/constants'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import useAuthorizer from '@/hooks/useAuthorizer'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { StudyProgramme } from '@/prisma-generated-pn-types'


export default function StudyProgrammeTableBody({ studyprogrammes }: { studyprogrammes: StudyProgramme[] }) {
    const canEdit = useAuthorizer({ capability: studyProgrammeCapabilities.update }).authorized
    return <tbody>
        {studyprogrammes.map(studyProgramme =>
            <tr key={studyProgramme.id}>
                {canEdit && <td className="text-center"><PopUp
                    showButtonContent={<FontAwesomeIcon icon={faPencil} />}
                    showButtonClass="w-[30px] h-[30px] border-none bg-transparent"
                    popUpKey={`UpdateStudyProgramme${studyProgramme.id}`}
                >
                    <UpdateStudyProgrammeForm studyProgramme={studyProgramme} />
                </PopUp></td>}
                <th>
                    <SiteLink href={appHref(`/admin/study-programmes/${studyProgramme.id}`)}>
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
