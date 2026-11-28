import CmsImageEditor from './CmsImageEditor'
import { readSpecialCollections } from '@/components/Image/Collection/readSpecialCollections'
import { withPageSession } from '@/app/ServerPage'
import { capabilitiesToJsObject } from '@/auth/authorizer/capabilities'
import { Suspense } from 'react'
import type { ComponentProps } from 'react'
import type { Capabilities } from '@/auth/authorizer/capabilities'

type PropTypes = Pick<ComponentProps<typeof CmsImageEditor>, 'cmsImage' | 'updateCmsImageAction'> & {
    capabilities: Capabilities<'canEdit'>,
}

/**
 * The editor of a cms image, for a visitor who may edit it. It reads the special collections behind a
 * boundary of its own, so the image and the page are sent without waiting for it.
 */
export default function CmsImageEditorServer(props: PropTypes) {
    if (!props.capabilities.canEdit.authorized) return null
    return (
        <Suspense fallback={null}>
            <CmsImageEditorWithCollections {...props} />
        </Suspense>
    )
}

async function CmsImageEditorWithCollections({ cmsImage, updateCmsImageAction, capabilities }: PropTypes) {
    const specialCollections = await withPageSession(() => readSpecialCollections())
    return (
        <CmsImageEditor
            cmsImage={cmsImage}
            updateCmsImageAction={updateCmsImageAction}
            capabilities={capabilitiesToJsObject(capabilities)}
            specialCollections={specialCollections}
        />
    )
}
