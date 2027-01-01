import type { RevuePalette } from './revueTheme'

/** What a revue's settings form is filled from. */
export type RevueSettingsValues = {
    id: number,
    year: number,
    name: string,
    releaseTime: Date | null,
    themeSecret: boolean,
} & RevuePalette

/** The settings alone, out of a revue with its article, so that only they are sent to the form. */
export function settingsOfRevue({
    id, year, name, releaseTime, themeSecret, themeBackground, themePrimary, themeSecondary, themeAccent,
}: RevueSettingsValues): RevueSettingsValues {
    return { id, year, name, releaseTime, themeSecret, themeBackground, themePrimary, themeSecondary, themeAccent }
}
