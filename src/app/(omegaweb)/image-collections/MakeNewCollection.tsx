'use client'
import { imageCollectionVisibility } from './imageCollectionVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

const CreateImageCollectionSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.createCollection,
    kinds: imageCollectionVisibility.kinds,
    navigateOnSuccess: (saved, collectionsHref: AppHref, collection) => (
        appHref(`${collectionsHref}/dynamic/${encodeURIComponent(collection.name)}`)
    ),
}, ({ Field }) => <>
    <Field kind="string" name="collectionName" label="Navn" />
    <Field kind="string" name="collectionDescription" label="Beskrivelse" />
    {/* The admin level is collected here rather than after the fact: a collection created with an
      * empty one would be administrable by anyone until it was narrowed. */}
    <div className="flex flex-col gap-[0.5em] min-w-[350px] mt-[1em]">
        <h3>{imageCollectionVisibility.admin.heading}</h3>
        <Field kind="adminVisibility" name="visibilityAdminRequirements" />
    </div>
</>)

export default function MakeNewCollection() {
    const popUpKey = 'MakeNewCollection'

    return (
        <Form.Allowed submitter={CreateImageCollectionSubmitter}>
            <AddHeaderItemPopUp popUpKey={popUpKey}>
                <div className="py-[2em] px-[7em] grid">
                    <Form.Form
                        submitter={CreateImageCollectionSubmitter}
                        closePopUpOnSuccess={popUpKey}
                        refreshOnSuccess
                        navigateWith={appHref('/image-collections')}
                        title="Lag et album"
                        submitText="Lag album"
                    />
                </div>
            </AddHeaderItemPopUp>
        </Form.Allowed>
    )
}
