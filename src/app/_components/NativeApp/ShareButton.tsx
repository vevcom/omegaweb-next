'use client'

import { loadPlugin } from './phonePlugins'
import { useHasPlugin } from './useHasPlugin'
import { addressOfPage } from './addressOfPage'
import Button from '@/UI/Button'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShareNodes } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    title: string,
    className?: string,
}

/** In an app, a button that shares the page it is on through the phone. Nothing in a browser, which has its own. */
export default function ShareButton({ title, className }: PropTypes) {
    if (!useHasPlugin('Share')) return null
    return <Button color="neutral" className={className} onClick={() => void share(title)}>
        <FontAwesomeIcon icon={faShareNodes} /> Del
    </Button>
}

async function share(title: string) {
    try {
        const plugin = await loadPlugin('Share')
        await plugin?.Share.share({ title, url: addressOfPage(), dialogTitle: 'Del' })
    } catch {
        // Closing the phone's list of apps without picking one ends here too.
    }
}
