'use client'
import { CreateDotSubmitter } from './DotSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
    const popUp = (
        <AddHeaderItemPopUp popUpKey={createPopUpKey} scale={18}>
            <Form.Form
                submitter={Submitter.bind(CreateDotSubmitter, {
                    params: { accuserId },
                    authorizerData: { userId: accuserId },
                })}
                defaultValues={{ value: 1, userId }}
                title={texts.giveNewDot}
                submitText={texts.giveDot}
                closePopUpOnSuccess={createPopUpKey}
                refreshOnSuccess
            />
        </AddHeaderItemPopUp>
    )

    return editMode
        ? <Form.Editable submitter={Submitter.bind(CreateDotSubmitter, { authorizerData: { userId: accuserId } })}>
            {popUp}
        </Form.Editable>
        : <Form.Allowed submitter={Submitter.bind(CreateDotSubmitter, { authorizerData: { userId: accuserId } })}>
            {popUp}
        </Form.Allowed>
}
