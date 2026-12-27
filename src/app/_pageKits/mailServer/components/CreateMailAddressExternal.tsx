import { CreateMailAddressExternalSubmitter } from './MailAddressExternalSubmitters'
import { Form } from '@/components/Form/Form'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export default function CreateMailAddressExternal({ config }: { config: MailServerPagesConfig }) {
    return <Form.Form
        submitter={CreateMailAddressExternalSubmitter}
        title="Opprett ny ekstern adresse"
        submitText="Opprett"
        navigateWith={config}
        refreshOnSuccess
    />
}
