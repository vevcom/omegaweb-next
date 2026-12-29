'use client'
import { imageCollectionVisibility } from './imageCollectionVisibility'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { appHref } from '@/lib/sites/href'
import type { PopUpKeyType } from '@/contexts/PopUp'

export const CreateImageCollectionSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.createCollection,
    kinds: imageCollectionVisibility.kinds,
    navigateOnSuccess: (saved, navigateWith, collection) => (
        appHref(`/image-collections/dynamic/${encodeURIComponent(collection.name)}`)
    ),
}, ({ Field }) => <>
    <Field kind="string" name="collectionName" label="Navn" />
    <Field kind="string" name="collectionDescription" label="Beskrivelse" />
    {/* The admin level is collected here rather than after the fact: a collection created with an
      * empty one would be administrable by anyone until it was narrowed. */}
    <div className="
        flex flex-col gap-[0.5em] mt-[1em]
        mobile:min-w-[350px]
    ">
        <h3>{imageCollectionVisibility.admin.heading}</h3>
        <Field kind="adminVisibility" name="visibilityAdminRequirements" />
    </div>
</>)

export default function MakeNewCollection({ popUpKey }: { popUpKey: PopUpKeyType }) {
    return (
        <div className="
            grid
            mobile:py-[2em] mobile:px-[7em]
        ">
            <Form.Form
                submitter={CreateImageCollectionSubmitter}
                closePopUpOnSuccess={popUpKey}
                refreshOnSuccess
                title="Lag et album"
                submitText="Lag album"
            />
        </div>
    )
}
