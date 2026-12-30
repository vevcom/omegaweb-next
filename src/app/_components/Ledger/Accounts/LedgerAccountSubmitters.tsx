'use client'
import { Form } from '@/components/Form/Form'
import { onePickedKind } from '@/components/FormKinds/OnePickedKind'
import { Submitter } from '@/components/Submitter/Submitter'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'

const updateLedgerAccountConfig = { capability: ledgerAccountCapabilities.update }

const updateLedgerAccountAsAdminConfig = {
    capability: ledgerAccountCapabilities.updateAsAdmin,
    kinds: { ...Form.kinds, onePicked: onePickedKind },
}

export const CreateLedgerAccountSubmitter = Submitter.fromCapability({
    capability: ledgerAccountCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="payoutAccountNumber" label="Utbetalingskontonummer" />
</>)

export const UpdateLedgerAccountSubmitter = Submitter.fromCapability(updateLedgerAccountConfig, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="payoutAccountNumber" label="Utbetalingskontonummer" />
</>)

export const FreezeLedgerAccountSubmitter = Submitter.fromCapability(
    updateLedgerAccountConfig,
    ({ Field }) => <Field kind="hidden" name="frozen" label="Fryst" />,
)

export const UnfreezeLedgerAccountSubmitter = Submitter.fromCapability(
    updateLedgerAccountAsAdminConfig,
    ({ Field }) => <Field kind="hidden" name="frozen" label="Fryst" />,
)

export const AddGroupToLedgerAccountSubmitter = Submitter.fromCapability(
    updateLedgerAccountAsAdminConfig,
    ({ Field }) => ({ options }: { options: { value: number, label: string }[] }) => <Field
        kind="onePicked"
        name="addGroupIds"
        label="Gruppe"
        options={options}
    />,
)

export const RemoveGroupFromLedgerAccountSubmitter = Submitter.fromCapability(
    updateLedgerAccountAsAdminConfig,
    ({ Field }) => ({ groupName }: { groupName: string }) => <>
        <Field kind="hidden" name="removeGroupIds" label="Gruppe" />
        <Form.SubmitButton.Icon.Unlink
            label={`Fjern ${groupName} fra kontoen`}
            confirmation={
                `Er du sikker på at du vil fjerne ${groupName} fra kontoen? `
                + 'Medlemmene mister tilgangen gruppen gir dem til kontoen.'
            }
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)
