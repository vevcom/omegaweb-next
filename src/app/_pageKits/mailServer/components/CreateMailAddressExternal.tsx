import { CreateMailAddressExternalSubmitter } from './MailAddressExternalSubmitters'
import { Form } from '@/components/Form/Form'
import type { MailServerPages } from '@/pageKits/mailServer/config'

export default function CreateMailAddressExternal({ pages }: { pages: MailServerPages }) {
    return <Form.Form
        submitter={CreateMailAddressExternalSubmitter}
        title="Opprett ny ekstern adresse"
        submitText="Opprett"
        navigateWith={pages}
        refreshOnSuccess
    />
}
