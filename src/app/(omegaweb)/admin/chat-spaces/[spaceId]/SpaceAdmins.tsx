'use client'
import { AddManualChatSpaceAdminsSubmitter, RemoveManualChatSpaceAdminsSubmitter } from './ManualChatSpaceSubmitters'
import { usePickText } from '#pickText'
import { texts } from '@/app/(omegaweb)/admin/chat-spaces/texts'
import AddUsersPopUp from '@/components/Chat/SpaceAdmin/AddUsersPopUp'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { PopUpKeyType } from '@/contexts/PopUp'

type Admin = { id: number, firstname: string, lastname: string }

export default function SpaceAdmins({ spaceId, admins }: { spaceId: number, admins: Admin[] }) {
    const pickText = usePickText()

    return (
        <section className="flex flex-col gap-2">
            <h2>{pickText(texts.runBy)}</h2>
            <p className="text-base-content/80">
                {pickText(texts.whatThoseWhoRunItDo)}
            </p>
            <Form.Allowed submitter={AddManualChatSpaceAdminsSubmitter}>
                <AddUsersPopUp popUpKey={pickAdminsPopUpKey(spaceId)} buttonText={texts.chooseWhoRunsIt}>
                    <AddAdmins spaceId={spaceId} />
                </AddUsersPopUp>
            </Form.Allowed>
            {admins.length === 0 && <p className="text-base-content/80 italic">{pickText(texts.nobodyRunsIt)}</p>}
            {admins.map(admin => (
                <div
                    key={admin.id}
                    className="
                        flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
                        [&_form>*:last-child]:mt-0
                    "
                >
                    <span className="grow truncate">{admin.firstname} {admin.lastname}</span>
                    <Form.Form
                        submitter={Submitter.bind(RemoveManualChatSpaceAdminsSubmitter, { params: { spaceId } })}
                        defaultValues={{ userIds: [admin.id] }}
                        className="w-auto!"
                        submitText={texts.remove}
                        submitColor="error"
                        refreshOnSuccess
                    />
                </div>
            ))}
        </section>
    )
}

function AddAdmins({ spaceId }: { spaceId: number }) {
    return <Form.Form
        submitter={Submitter.bind(AddManualChatSpaceAdminsSubmitter, { params: { spaceId } })}
        defaultValues={{ userIds: [] }}
        submitButton={false}
        refreshOnSuccess
        closePopUpOnSuccess={pickAdminsPopUpKey(spaceId)}
    />
}

function pickAdminsPopUpKey(spaceId: number): PopUpKeyType {
    return `Velg hvem som styrer in chat space ${spaceId}`
}
