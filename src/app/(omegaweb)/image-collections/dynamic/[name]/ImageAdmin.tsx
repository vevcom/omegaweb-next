'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

const UpdateImageMetaSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.updateImageMeta,
}, ({ Field, Step }) => ({ onUpdated }: { onUpdated: (image: ExpandedImage) => void }) => <>
    <Step afterSave={onUpdated} runsWhenGone />
    <Field kind="string" name="imageName" label="Navn" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
</>)

const DestroyImageSubmitter = Submitter.fromCapability({
    capability: dynamicImageCapabilities.imageCollection.destroyImage,
}, ({ Step }) => ({ onDestroyed }: { onDestroyed: () => void }) => (
    <Step afterSave={onDestroyed} runsWhenGone />
))

type PropTypes = {
    image: ExpandedImage,
    /** The visibility of the album the image is in. */
    doubleLevelVisibility: DoubleLevelVisibilityMatrix,
    onUpdated: (image: ExpandedImage) => void,
    onDestroyed: () => void,
}

/** The pop-up that changes and deletes one image of an album, opened from a button in the corner of its tile. */
export default function ImageAdmin({ image, doubleLevelVisibility, onUpdated, onDestroyed }: PropTypes) {
    const authorizerData = { visibility: doubleLevelVisibility }
    const update = Submitter.bind(UpdateImageMetaSubmitter, { authorizerData })
    const destroy = Submitter.bind(DestroyImageSubmitter, { authorizerData })
    const popUpKey = `image_${image.id}`

    return (
        <Form.Allowed anyOf={[update, destroy]}>
            <SettingsHeaderItemPopUp
                popUpKey={popUpKey}
                ariaLabel={`Rediger ${image.name}`}
                scale={36}
                showButtonClass="absolute z-1 top-1 right-1"
            >
                <div className="flex flex-col gap-4 min-w-[min(360px,80vw)]">
                    <Form.Form
                        submitter={Submitter.bind(update, { params: { imageId: image.id } })}
                        defaultValues={{
                            imageName: image.name,
                            imageAlt: image.alt,
                            imageCredit: image.credit ?? '',
                        }}
                        props={{ onUpdated }}
                        title="Rediger bilde"
                        submitText="Oppdater"
                        closePopUpOnSuccess={popUpKey}
                    />
                    <Form.Form
                        submitter={Submitter.bind(destroy, { params: { imageId: image.id } })}
                        props={{ onDestroyed }}
                        submitText="Slett bilde"
                        submitColor="error"
                        confirmation={{
                            confirm: true,
                            text:
                                `Er du sikker på at du vil slette bildet «${image.name}»? Dette kan ikke angres. ` +
                                'Brukes bildet i en artikkel eller på en side, forsvinner det derfra også.',
                        }}
                    />
                </div>
            </SettingsHeaderItemPopUp>
        </Form.Allowed>
    )
}
