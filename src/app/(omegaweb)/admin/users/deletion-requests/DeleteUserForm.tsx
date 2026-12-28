import { DeleteUserSubmitter } from './DeleteUserSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UserBasic } from '@/services/users/types'

export default function DeleteUserForm({ user }: { user: UserBasic }) {
    return (
        <Form.Form
            submitter={Submitter.bind(DeleteUserSubmitter, { params: { id: user.id } })}
            submitText="Slett for godt"
            submitColor="error"
            refreshOnSuccess
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil slette ${user.firstname} ${user.lastname} (${user.username})? `
                    + 'Det kan ikke gjøres om.',
            }}
        />
    )
}
