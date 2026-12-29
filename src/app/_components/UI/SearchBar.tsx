'use client'
import { texts } from './texts'
import TextInput from '@/UI/TextInput'
import { useSearchQueryParam } from '@/hooks/useSearchQueryParam'
import { searchMaxLength } from '@/services/search/constants'
import type { LanguageText } from '@/lib/languages'

type PropTypes = {
    defaultValue: string
    label?: LanguageText
}

/**
 * Writes the search to the `search` query param, so the page reads it from `searchParams` and filters on the server.
 */
export default function SearchBar({ defaultValue, label = texts.search }: PropTypes) {
    const setSearch = useSearchQueryParam()

    return (
        <span className="flex flex-row flex-nowrap items-center gap-3 w-full p-2 bg-base-100 rounded-round">
            <TextInput
                className="max-w-none! mt-0!"
                name="search"
                maxLength={searchMaxLength}
                type="text"
                onChange={(event) => setSearch(event.target.value)}
                defaultValue={defaultValue}
                label={label}
            />
        </span>
    )
}
