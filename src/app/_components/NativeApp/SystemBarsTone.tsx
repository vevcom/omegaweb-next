'use client'

import { loadPlugin } from './phonePlugins'
import { useEffect } from 'react'

type PropTypes = {
    tone: 'light' | 'dark',
}

/** In an app, sets the clock and the icons of the phone's bars to be read on the site's theme. */
export default function SystemBarsTone({ tone }: PropTypes) {
    useEffect(() => {
        setTone(tone).catch(() => {
            // The bars keep the tone they have.
        })
    }, [tone])

    return null
}

async function setTone(tone: PropTypes['tone']) {
    const plugin = await loadPlugin('SystemBars')
    if (!plugin) return
    const { SystemBars, SystemBarsStyle } = plugin
    await SystemBars.setStyle({ style: tone === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
}
