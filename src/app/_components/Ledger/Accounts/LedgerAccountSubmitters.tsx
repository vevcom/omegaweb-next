'use client'
import { Form } from '@/components/Form/Form'
import { onePickedKind } from '@/components/FormKinds/OnePickedKind'
import { Submitter } from '@/components/Submitter/Submitter'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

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
        <Form.SubmitError className="m-0 text-s" />
        <Form.UnstyledSubmitButton
            aria-label={`Fjern ${groupName}`}
            className="
                text-l text-base-content/80 justify-self-end size-[20px] bg-base-100 border-none rounded-full
                cursor-pointer transition-[background] duration-500 flex justify-center items-center
                hover:bg-base-200
            "
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil fjerne ${groupName} fra kontoen? `
                    + 'Medlemmene mister tilgangen gruppen gir dem til kontoen.',
            }}
        >
            <FontAwesomeIcon icon={faXmark} className="text-base-content" />
        </Form.UnstyledSubmitButton>
    </>,
)
