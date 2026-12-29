'use client'
import { CreateTeamPersonSubmitter } from './TeamPersonSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

export default function AddTeamPerson({ departmentId }: { departmentId: number }) {
    const pickText = usePickText()
    const popUpKey = `AddCareersTeamPerson${departmentId}`

    return <Form.Editable submitter={CreateTeamPersonSubmitter}>
        <PopUp
            popUpKey={popUpKey}
            showButtonClass="
                flex flex-col items-center justify-center gap-2 aspect-4/5 w-full border border-dashed border-base-300
                bg-transparent text-base-content/80 cursor-pointer transition-colors
                hover:bg-base-300
            "
            showButtonContent={<>
                <FontAwesomeIcon icon={faPlus} />
                {pickText(texts.addPerson)}
            </>}
        >
            <Form.Form
                submitter={Submitter.bind(CreateTeamPersonSubmitter, { params: { departmentId } })}
                title={texts.newPerson}
                submitText={texts.add}
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            />
        </PopUp>
    </Form.Editable>
}
