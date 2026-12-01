'use client'
import {
    DestroyTeamDepartmentSubmitter,
    MoveTeamDepartmentField,
    MoveTeamDepartmentSubmitter,
    UpdateTeamDepartmentField,
    UpdateTeamDepartmentSubmitter,
} from './teamDepartmentSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import useEditMode from '@/hooks/useEditMode'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp, faPencil } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    department: { id: number, name: string, personCount: number }
    canMoveUp: boolean
    canMoveDown: boolean
}

const controlClassName = buttonClassName({ variant: 'icon', color: 'neutral', className: 'bg-base-300! rounded-full!' })

export default function TeamDepartmentEditor({ department, canMoveUp, canMoveDown }: PropTypes) {
    const editable = useEditMode({ capability: careersTeamCapabilities.updateDepartment })
    const popUpKey = `EditCareersTeamDepartment${department.id}`
    const params = { departmentId: department.id }

    if (!editable) return null
    return (
        <div className="flex items-center gap-2 mt-4">
            <MoveButton
                departmentId={department.id}
                direction="UP"
                disabled={!canMoveUp}
                label="Flytt avdelingen opp"
                icon={faArrowUp}
            />
            <MoveButton
                departmentId={department.id}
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
                    <UpdateTeamDepartmentSubmitter
                        params={params}
                        title="Rediger avdeling"
                        submitText="Lagre"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        defaultValues={{ name: department.name }}
                    >
                        <UpdateTeamDepartmentField kind="string" name="name" label="Navn" />
                    </UpdateTeamDepartmentSubmitter>
                    <DestroyTeamDepartmentSubmitter
                        params={params}
                        submitText="Slett avdeling"
                        submitColor="error"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        confirmation={{
                            confirm: true,
                            text: department.personCount > 0
                                ? `Dette sletter ${department.name} og de ${department.personCount} personene i den.`
                                : `Vil du slette ${department.name}?`,
                        }}
                    />
                </div>
            </PopUp>
        </div>
    )
}

/**
 * A move is a form whose one value, the direction, is given and not shown. Its error is shown under
 * the row, over what is below it, so the row keeps its height.
 */
function MoveButton({ departmentId, direction, disabled, label, icon }: {
    departmentId: number,
    direction: 'UP' | 'DOWN',
    disabled: boolean,
    label: string,
    icon: IconDefinition,
}) {
    return (
        <MoveTeamDepartmentSubmitter
            params={{ departmentId }}
            defaultValues={{ direction }}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="flex flex-col w-auto!"
        >
            <MoveTeamDepartmentField kind="hidden" name="direction" label="Retning" />
            <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
                <FontAwesomeIcon icon={icon} />
            </Form.UnstyledSubmitButton>
            <Form.SubmitError errorRoom={false} />
        </MoveTeamDepartmentSubmitter>
    )
}
