'use client'
import MoveButton from './MoveButton'
import { controlClassName } from './teamControlClassName'
import {
    DestroyTeamDepartmentSubmitter,
    MoveTeamDepartmentSubmitter,
    UpdateTeamDepartmentSubmitter,
} from './TeamDepartmentSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp, faPencil } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    department: { id: number, name: string, personCount: number }
    canMoveUp: boolean
    canMoveDown: boolean
}

export default function TeamDepartmentEditor({ department, canMoveUp, canMoveDown }: PropTypes) {
    const popUpKey = `EditCareersTeamDepartment${department.id}`
    const params = { departmentId: department.id }

    return <Form.Editable submitter={UpdateTeamDepartmentSubmitter}>
        <div className="flex items-center gap-2 mt-4">
            <MoveButton
                submitter={Submitter.bind(MoveTeamDepartmentSubmitter, { params })}
                direction="UP"
                disabled={!canMoveUp}
                label="Flytt avdelingen opp"
                icon={faArrowUp}
            />
            <MoveButton
                submitter={Submitter.bind(MoveTeamDepartmentSubmitter, { params })}
                direction="DOWN"
                disabled={!canMoveDown}
                label="Flytt avdelingen ned"
                icon={faArrowDown}
            />
            <PopUp
                popUpKey={popUpKey}
                showButtonClass={controlClassName}
                showButtonContent={<FontAwesomeIcon icon={faPencil} />}
                ariaLabel={`Rediger ${department.name}`}
            >
                <div className="flex flex-col gap-8 min-w-[min(24rem,80vw)]">
                    <Form.Form
                        submitter={Submitter.bind(UpdateTeamDepartmentSubmitter, { params })}
                        title="Rediger avdeling"
                        submitText="Lagre"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        defaultValues={{ name: department.name }}
                    />
                    <Form.Form
                        submitter={Submitter.bind(DestroyTeamDepartmentSubmitter, { params })}
                        submitText="Slett avdeling"
                        submitColor="error"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        confirmation={
                            department.personCount > 0
                                ? `Dette sletter ${department.name} og de ${department.personCount} personene i den.`
                                : `Vil du slette ${department.name}?`
                        }
                    />
                </div>
            </PopUp>
        </div>
    </Form.Editable>
}
