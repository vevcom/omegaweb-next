'use client'
import useEditMode from '@/hooks/useEditMode'
import type { ReactNode } from 'react'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'

type PropTypes = {
    /** What takes the place of the paragraph in edit mode. */
    editor: ReactNode
    allowed: AllowedCapabilitiesJsObject<'edit'>
    /** The paragraph as it is read. */
    children: ReactNode
}

export default function CmsParagraphEditor({ editor, allowed, children }: PropTypes) {
    const editable = useEditMode({ authResult: allowed.edit })

    return editable ? editor : children
}
