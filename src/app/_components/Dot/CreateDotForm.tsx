'use client'
import { CreateDotAllowed, CreateDotEditable, CreateDotField, CreateDotSubmitter } from './dotSubmitters'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { useSession } from '@/auth/session/useSession'

const createPopUpKey = 'createDot'

type PropTypes = {
    userId: number,
    /** Shows the button only in edit mode, as on a profile, and otherwise outright. */
    editMode: boolean,
}

/**
 * A pop up with the form for giving a new dot. A dot can only be given in the name of the one giving
 * it, so the session user is the accuser.
 * @param userId - The user the dot is given to.
 */
export default function CreateDotForm({ userId, editMode }: PropTypes) {
    const session = useSession()
    if (session.loading || !session.session.user) return null
    const accuserId = session.session.user.id
    const Shown = editMode ? CreateDotEditable : CreateDotAllowed

    return (
        <Shown authorizerData={{ userId: accuserId }}>
            <AddHeaderItemPopUp popUpKey={createPopUpKey} scale={18}>
                <CreateDotSubmitter
                    params={{ accuserId }}
                    authorizerData={{ userId: accuserId }}
                    defaultValues={{ value: 1, userId }}
                    title="Gi ny prikk"
                    submitText="Gi prikk"
                    closePopUpOnSuccess={createPopUpKey}
                    refreshOnSuccess
                >
                    <CreateDotField kind="number" name="value" label="Antall prikker" />
                    <CreateDotField kind="string" name="reason" label="Grunn" />
                    <CreateDotField kind="hidden" name="userId" label="Bruker" />
                </CreateDotSubmitter>
            </AddHeaderItemPopUp>
        </Shown>
    )
}
