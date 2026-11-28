import CmsImageEditor from './CmsImageEditor'
import { readSpecialCollections } from '@/components/Image/Collection/readSpecialCollections'
import { withPageSession } from '@/app/ServerPage'
import { Suspense, cache } from 'react'
import type { ComponentProps } from 'react'

type PropTypes = Pick<ComponentProps<typeof CmsImageEditor>, 'cmsImage' | 'capability'>

/** Read once in a render, however many cms images the page has. */
const specialCollectionsOfRender = cache(() => withPageSession(readSpecialCollections))

/**
 * The editor of a cms image, with the special collections it picks from. It reads them behind a boundary
 * of its own, so the image and the page are sent without waiting for it. They are those the session may
 * look through, since who may edit the image is decided by the editor's submitter in the browser.
 */
export default function CmsImageEditorServer(props: PropTypes) {
    return (
        <Suspense fallback={null}>
            <CmsImageEditorWithCollections {...props} />
        </Suspense>
    )
}

async function CmsImageEditorWithCollections({ cmsImage, capability }: PropTypes) {
    return (
        <CmsImageEditor
            cmsImage={cmsImage}
            capability={capability}
            specialCollections={await specialCollectionsOfRender()}
        />
    )
}
