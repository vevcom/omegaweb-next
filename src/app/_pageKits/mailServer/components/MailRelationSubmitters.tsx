'use client'
import { mailCapabilities } from '@/capabilities/mail/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { UserName } from '@/components/User/UserList/UserPicker'

export const CreateAliasMailingListRelationOfAliasSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createAliasMailingListRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailAliasId" label="E-postalias" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateAliasMailingListRelationOfMailingListSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createAliasMailingListRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="mailAliasId" label="E-postalias" options={options} />
    </>,
)

export const CreateMailingListExternalRelationOfExternalSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListExternalRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailAddressExternalId" label="Ekstern adresse" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateMailingListExternalRelationOfMailingListSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListExternalRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="mailAddressExternalId" label="Ekstern e-postadresse" options={options} />
    </>,
)

export const CreateMailingListGroupRelationOfGroupSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListGroupRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="groupId" label="Gruppe" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

export const CreateMailingListGroupRelationOfMailingListSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListGroupRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="select" name="groupId" label="Gruppe" options={options} />
    </>,
)

export const CreateMailingListUserRelationOfUserSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListUserRelation },
    ({ Field }) => ({ options }: PickedEnd) => <>
        <Field kind="hidden" name="userId" label="Bruker" />
        <Field kind="select" name="mailingListId" label="E-postliste" options={options} />
    </>,
)

/** The viewer put on the list, from the list's page. */
export const CreateMailingListUserRelationOfMailingListSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.createMailingListUserRelation },
    ({ Field }) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="userId" label="Bruker" />
    </>,
)

export const DestroyAliasMailingListRelationSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.destroyAliasMailingListRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="mailAliasId" label="E-postalias" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListExternalRelationSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.destroyMailingListExternalRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="mailAddressExternalId" label="Ekstern adresse" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListGroupRelationSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.destroyMailingListGroupRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="groupId" label="Gruppe" />
        <RemoveButton label={label} />
    </>,
)

export const DestroyMailingListUserRelationSubmitter = Form.NewSubmitter(
    { capability: mailCapabilities.destroyMailingListUserRelation },
    ({ Field }) => ({ label }: RemovedEnd) => <>
        <Field kind="hidden" name="mailingListId" label="E-postliste" />
        <Field kind="hidden" name="userId" label="Bruker" />
        <RemoveButton label={label} />
    </>,
)

export const SetMailingListUsersSubmitter = Form.NewSubmitter(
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
        >
            <FontAwesomeIcon icon={faXmark} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>
}
