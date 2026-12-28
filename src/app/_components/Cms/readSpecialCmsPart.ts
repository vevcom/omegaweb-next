import '@ow-server-only'
import { serviceErrorOf } from '@/app/ServerPage'
import { RenderCacheServerSession } from '@/auth/session/RenderCacheServerSession'
import { textPicker } from '@/lib/languages'

type SpecialCmsPartRead<Part> = { success: true, part: Part } | { success: false, message: string }

/**
 * Reads a special cms part for the server component that shows it, with the owning service's server
 * capability of the read. A service error comes back as its message, in the language of the one who
 * reads, so the component can show it in place of the part without taking the page down.
 */
export async function readSpecialCmsPart<Part>(read: () => Promise<Part>): Promise<SpecialCmsPartRead<Part>> {
    try {
        return { success: true, part: await read() }
    } catch (error) {
        const serviceError = serviceErrorOf(error)
        const { uiPreferences } = await RenderCacheServerSession.fromNextAuth()
        const pickText = textPicker(uiPreferences.language)
        return { success: false, message: pickText(serviceError.errors[0]?.message ?? serviceError.errorCode) }
    }
}
