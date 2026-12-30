'use client'
import { mailCapabilities } from '@/capabilities/mail/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { UserName } from '@/components/User/UserList/UserPicker'

export const CreateAliasMailingListRelationOfAliasSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createAliasMailingListRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailAliasId" label="E-postalias" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateAliasMailingListRelationOfMailingListSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createAliasMailingListRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="mailAliasId" label="E-postalias" options={options} />
    </>,
)

export const CreateMailingListExternalRelationOfExternalSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListExternalRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailAddressExternalId" label="Ekstern adresse" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateMailingListExternalRelationOfMailingListSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListExternalRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="mailAddressExternalId" label="Ekstern e-postadresse" options={options} />
    </>,
)

export const CreateMailingListGroupRelationOfGroupSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListGroupRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="groupId" label="Gruppe" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateMailingListGroupRelationOfMailingListSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListGroupRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="groupId" label="Gruppe" options={options} />
    </>,
)

export const CreateMailingListUserRelationOfUserSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListUserRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="userId" label="Bruker" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

/** The viewer put on the list, from the list's page. */
export const CreateMailingListUserRelationOfMailingListSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.createMailingListUserRelation },
    ({ Field }) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="userId" label="Bruker" />
    </>,
)

export const DestroyAliasMailingListRelationSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.destroyAliasMailingListRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="mailAliasId" label="E-postalias" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListExternalRelationSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.destroyMailingListExternalRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="mailAddressExternalId" label="Ekstern adresse" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListGroupRelationSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.destroyMailingListGroupRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="groupId" label="Gruppe" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListUserRelationSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.destroyMailingListUserRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="userId" label="Bruker" />
        <RemoveButton label={label} />
    </>,
)

export const SetMailingListUsersSubmitter = Submitter.fromCapability(
    { capability: mailCapabilities.setMailingListUsers },
    ({ Field }) => ({ known }: { known: UserName[] }) => (
        <Field kind="users" name="userIds" label="Direkte på listen" known={known} />
    ),
)

/** The end of the relation to pick, among those not yet connected. */
type PickedEnd = { options: { value: number, label: string }[] }

/** The end the relation is cut from, which the cross names. */
type RemovedEnd = { label: string }

/** The cross of a chip, in the form removing its relation, with the form's error laid over what is below it. */
function RemoveButton({ label }: { label: string }) {
    return <>
        <Form.UnstyledSubmitButton
            className="
                bg-transparent border-none cursor-pointer text-base-content/80 p-1 leading-none
                hover:text-error
            "
            aria-label={`Fjern ${label}`}
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil fjerne koblingen til ${label}? E-post sendes ikke lenger den veien.`,
            }}
        >
            <FontAwesomeIcon icon={faXmark} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>
}
