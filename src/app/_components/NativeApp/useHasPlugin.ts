import { useEffect, useState } from 'react'

/** Whether the page is in an app that has the plugin. False in a browser, and until the page has asked. */
export function useHasPlugin(name: string): boolean {
    const [hasPlugin, setHasPlugin] = useState(false)
    useEffect(() => {
        if (!('Capacitor' in window)) return
        import('@capacitor/core')
            .then(({ Capacitor }) => setHasPlugin(Capacitor.isPluginAvailable(name)))
            .catch(() => {})
    }, [name])
    return hasPlugin
}
