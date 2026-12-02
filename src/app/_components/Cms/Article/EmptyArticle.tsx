'use client'
import useEditMode from '@/hooks/useEditMode'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'

type PropTypes = {
    onlyInEditMode: boolean,
    allowed: AllowedCapabilitiesJsObject<'edit'>,
}

export default function EmptyArticle({ onlyInEditMode, allowed }: PropTypes) {
    const editable = useEditMode({ authResult: allowed.edit })

    if (onlyInEditMode && !editable) return null
    return <i className="flex h-[2em]">Denne artikkelen er tom</i>
}
