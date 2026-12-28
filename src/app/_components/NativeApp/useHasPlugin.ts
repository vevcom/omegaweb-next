import { hasPlugin } from './phonePlugins'
import { useEffect, useState } from 'react'
import type { PluginName } from './phonePlugins'

/** Whether the page is in an app that has the plugin. False in a browser, and until the page has asked. */
export function useHasPlugin(name: PluginName): boolean {
    const [isThere, setIsThere] = useState(false)
    useEffect(() => {
        hasPlugin(name).then(setIsThere).catch(() => {})
    }, [name])
    return isThere
}
