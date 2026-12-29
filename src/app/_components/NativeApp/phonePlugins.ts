/** What a page may use of the phone, by the name Capacitor knows the plugin by. */
const importers = {
    App: () => import('@capacitor/app'),
    Browser: () => import('@capacitor/browser'),
    CapacitorBarcodeScanner: () => import('@capacitor/barcode-scanner'),
    Haptics: () => import('@capacitor/haptics'),
    SystemBars: () => import('@capacitor/core'),
}

type Plugins = typeof importers
export type PluginName = keyof Plugins
type PluginModule<Name extends PluginName> = Awaited<ReturnType<Plugins[Name]>>

/**
 * The module of a plugin, or null in a browser and in an app from before it had the plugin.
 *
 * The module and not the plugin in it, which has a method of any name and so also a `then`. A promise of it never settles.
 */
export async function loadPlugin<Name extends PluginName>(name: Name): Promise<PluginModule<Name> | null> {
    if (!isInApp()) return null
    // Only now, since loading it in a browser would make the browser pass for an app.
    const { Capacitor } = await import('@capacitor/core')
    if (!Capacitor.isPluginAvailable(name)) return null
    const plugins: { [Each in PluginName]: () => Promise<PluginModule<Each>> } = importers
    return plugins[name]()
}

export function isInApp(): boolean {
    return 'Capacitor' in window
}
