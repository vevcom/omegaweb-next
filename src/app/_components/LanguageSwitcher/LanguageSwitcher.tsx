'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { useLanguage } from '@/contexts/Language'
import useSiteRouter from '@/hooks/useSiteRouter'
import { keepInCookie } from '@/lib/keepInCookie'
import { isLanguage, languageCookie, languageOptions } from '@/lib/languages'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGlobe } from '@fortawesome/free-solid-svg-icons'
import { startTransition, useOptimistic } from 'react'

type PropTypes = {
    className: string,
    /** Whether the word for language stands beside the globe. */
    showLabel?: boolean,
}

/**
 * Chooses the language of the browser, for one who is not signed in as a user. A user's is stored with them and chosen
 * in their settings.
 */
export default function LanguageSwitcher({ className, showLabel = false }: PropTypes) {
    const router = useSiteRouter()
    const label = usePickText()(texts.language)
    const [shownLanguage, showLanguage] = useOptimistic(useLanguage())

    const choose = (value: string) => startTransition(() => {
        if (!isLanguage(value)) return
        showLanguage(value)
        keepInCookie(languageCookie, value)
        router.refresh()
    })

    return (
        <div
            title={label}
            className={`
                relative
                has-focus-visible:ring-3 has-focus-visible:ring-primary/25
                ${className}
            `}
        >
            <FontAwesomeIcon icon={faGlobe} />
            {showLabel && label}
            <select
                aria-label={label}
                value={shownLanguage}
                onChange={event => choose(event.target.value)}
                className="
                    absolute inset-0 size-full opacity-0 cursor-pointer
                    [&_option]:bg-base-200 [&_option]:text-base-content
                "
            >
                {languageOptions.map(option => (
                    <option key={option.value} value={option.value} lang={option.value}>{option.label}</option>
                ))}
            </select>
        </div>
    )
}
