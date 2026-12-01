import { CreateMailAddressExternalField, CreateMailAddressExternalSubmitter } from './mailAddressExternalSubmitters'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export default function CreateMailAddressExternal({ config }: { config: MailServerPagesConfig }) {
    return <CreateMailAddressExternalSubmitter title="Opprett ny ekstern adresse" submitText="Opprett" navigateWith={config}>
        <CreateMailAddressExternalField kind="string" name="address" label="Adresse" />
        <CreateMailAddressExternalField kind="string" name="description" label="Beskrivelse" />
    </CreateMailAddressExternalSubmitter>
}
