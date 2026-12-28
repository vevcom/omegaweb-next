/** What a page may use of the phone, by the name Capacitor knows the plugin by. */
const importers = {
    App: () => import('@capacitor/app'),
    Browser: () => import('@capacitor/browser'),
    CapacitorBarcodeScanner: () => import('@capacitor/barcode-scanner'),
    CapacitorCalendar: () => import('@ebarooni/capacitor-calendar'),
    Haptics: () => import('@capacitor/haptics'),
    PushNotifications: () => import('@capacitor/push-notifications'),
    Share: () => import('@capacitor/share'),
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
    if (!await hasPlugin(name)) return null
    const plugins: { [Each in PluginName]: () => Promise<PluginModule<Each>> } = importers
    return plugins[name]()
}

export async function hasPlugin(name: PluginName): Promise<boolean> {
    if (!isInApp()) return false
    // Only now, since loading it in a browser would make the browser pass for an app.
    const { Capacitor } = await import('@capacitor/core')
    return Capacitor.isPluginAvailable(name)
}

export function isInApp(): boolean {
    return 'Capacitor' in window
}
