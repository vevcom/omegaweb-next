'use client'
import LanguageSwitcher from '@/components/LanguageSwitcher/LanguageSwitcher'
import { useSession } from '@/auth/session/useSession'

/** The choice of language on the auth pages of a site whose own navigation has none. */
export default function VisitorLanguageSwitcher() {
    const session = useSession()
    if (session.loading || session.session.user) return null
    return (
        <LanguageSwitcher
            showLabel
            className="
                flex items-center justify-center gap-2 mt-4 text-s text-base-content/80
                hover:text-base-content
            "
        />
    )
}
