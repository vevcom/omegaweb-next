'use client'
import {
    AddManualChatSpaceAdminsField,
    AddManualChatSpaceAdminsSubmitter,
    AddManualChatSpaceAdminsValues,
    RemoveManualChatSpaceAdminsField,
    RemoveManualChatSpaceAdminsSubmitter,
} from './manualChatSpaceSubmitters'
import AddUsersPopUp from '@/components/Chat/SpaceAdmin/AddUsersPopUp'
import { Form } from '@/components/Form/Declared/Form'
import useAuthorizer from '@/hooks/useAuthorizer'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import type { PopUpKeyType } from '@/contexts/PopUp'

type Admin = { id: number, firstname: string, lastname: string }

export default function SpaceAdmins({ spaceId, admins }: { spaceId: number, admins: Admin[] }) {
    const mayPickAdmins = useAuthorizer({ capability: manualChatSpaceCapabilities.addAdmins }).authorized

    return (
        <section className="flex flex-col gap-2">
            <h2>Styres av</h2>
            <p className="text-base-content/80">
                De som styrer chatområdet bestemmer rommene og medlemmene her, og kan fjerne meldinger og feste dem
                i rommene. De er selv med i chatområdet.
            </p>
            {mayPickAdmins && (
                <AddUsersPopUp popUpKey={pickAdminsPopUpKey(spaceId)} buttonText="Velg hvem som styrer">
                    <AddAdmins spaceId={spaceId} />
                </AddUsersPopUp>
            )}
            {admins.length === 0 && <p className="text-base-content/80 italic">Ingen styrer chatområdet ennå.</p>}
            {admins.map(admin => (
                <div
                    key={admin.id}
                    className="
                        flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
                        [&_form>*:last-child]:mt-0
                    "
                >
                    <span className="grow truncate">{admin.firstname} {admin.lastname}</span>
                    <RemoveManualChatSpaceAdminsSubmitter
                        params={{ spaceId }}
                        defaultValues={{ userIds: [admin.id] }}
                        className="w-auto!"
                        submitText="Fjern"
                        submitColor="error"
                        refreshOnSuccess
                    >
                        <RemoveManualChatSpaceAdminsField kind="hidden" name="userIds" label="Styrer" />
                    </RemoveManualChatSpaceAdminsSubmitter>
                </div>
            ))}
        </section>
    )
}

function AddAdmins({ spaceId }: { spaceId: number }) {
    return <AddManualChatSpaceAdminsSubmitter
        params={{ spaceId }}
        defaultValues={{ userIds: [] }}
        submitButton={false}
        refreshOnSuccess
        closePopUpOnSuccess={pickAdminsPopUpKey(spaceId)}
    >
        <AddManualChatSpaceAdminsValues of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton>}
        </AddManualChatSpaceAdminsValues>
        <AddManualChatSpaceAdminsField kind="users" name="userIds" label="Nye som styrer" />
    </AddManualChatSpaceAdminsSubmitter>
}

function pickAdminsPopUpKey(spaceId: number): PopUpKeyType {
    return `Velg hvem som styrer in chat space ${spaceId}`
}
