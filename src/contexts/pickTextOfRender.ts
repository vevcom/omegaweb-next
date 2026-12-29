import '@ow-server-only'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { textPicker } from '@/lib/languages'
import { use } from 'react'
import type { PickText } from '@/lib/languages'

/** What `#pickText` is in a server component, which has no context to read, so it asks the session of the render. */
export function usePickText(): PickText {
    return textPicker(use(RenderCacheServerSession.fromNextAuth()).uiPreferences.language)
}
