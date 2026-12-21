'use client'
import { revueThemeOf } from '@/app/(revue)/_lib/revueTheme'
import { Form } from '@/components/Form/Form'
import { contrastRatio, readableContrast } from '@/lib/colors'
import { scopedThemeProps } from '@/lib/theme'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'

const paletteFields: { name: keyof RevuePalette, label: string }[] = [
    { name: 'themeBackground', label: 'Bakgrunn' },
    { name: 'themePrimary', label: 'Primærfarge' },
    { name: 'themeSecondary', label: 'Sekundærfarge' },
    { name: 'themeAccent', label: 'Aksentfarge' },
]

const ratioFormat = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

type PaletteNames = readonly ['themeBackground', 'themePrimary', 'themeSecondary', 'themeAccent']
type PickedColours = readonly [Picked, Picked, Picked, Picked]
type Picked = string | undefined

// Written out, since the members of the form that creates a revue and of the one that changes it are no one type.
type PaletteMembers = {
    Field: (props: { kind: 'hexColour', name: keyof RevuePalette, label: string }) => ReactNode,
    Values: (props: { of: PaletteNames, children: (picked: PickedColours) => ReactNode }) => ReactNode,
}

/**
 * The four colours of a revue in a form, with a preview of the theme they give as they are picked, which
 * shows a colour of `palette` until its field holds one.
 */
export function RevuePaletteFields({ members: { Field, Values }, palette }: {
    members: PaletteMembers,
    palette: RevuePalette,
}) {
    return <>
        <Form.Section legend="Farger" columns={2}>
            {paletteFields.map(({ name, label }) => <Field key={name} kind="hexColour" name={name} label={label} />)}
        </Form.Section>
        <Form.Text>
            <Values of={['themeBackground', 'themePrimary', 'themeSecondary', 'themeAccent']}>
                {([themeBackground, themePrimary, themeSecondary, themeAccent]) => <RevueThemePreview palette={{
                    themeBackground: themeBackground ?? palette.themeBackground,
                    themePrimary: themePrimary ?? palette.themePrimary,
                    themeSecondary: themeSecondary ?? palette.themeSecondary,
                    themeAccent: themeAccent ?? palette.themeAccent,
                }} />}
            </Values>
        </Form.Text>
    </>
}

/**
 * A small page painted with the theme of the palette, and how well the text, the primary and the accent
 * of that theme read on its background, which whoever picks it is warned of and not stopped by.
 */
function RevueThemePreview({ palette }: { palette: RevuePalette }) {
    const theme = revueThemeOf(palette)
    const background = theme['--color-base-100']

    return (
        <div className="flex flex-col gap-2 mb-4">
            <p className="m-0 text-s text-base-content/80">Forhåndsvisning</p>
            <div
                {...scopedThemeProps(theme)}
                className="flex flex-col gap-3 p-4 rounded-round border border-base-300 bg-base-100 text-base-content"
            >
                <p className="m-0 font-secondary text-xl font-bold">Revyens overskrift</p>
                <p className="m-0">
                    Slik ser teksten ut på revyens sider, med <span className="text-primary">en lenke</span> i den.
                </p>
                <div className="flex flex-col gap-1 p-3 rounded-inner bg-base-200">
                    <span className="font-semibold">Et kort</span>
                    <span className="text-accent">Med aksentfargen</span>
                </div>
                <span className="btn-primary m-0 self-start">Knapp</span>
            </div>
            <div aria-live="polite" className="flex flex-col gap-2">
                <ContrastOnBackground label="Teksten" color={theme['--color-base-content']} background={background} />
                <ContrastOnBackground label="Primærfargen" color={theme['--color-primary']} background={background} />
                <ContrastOnBackground label="Aksentfargen" color={theme['--color-accent']} background={background} />
            </div>
        </div>
    )
}

function ContrastOnBackground({ label, color, background }: { label: string, color: string, background: string }) {
    const ratio = contrastRatio(color, background)
    const readable = ratio >= readableContrast

    return (
        <p className="m-0 text-s">
            {label} mot bakgrunnen: <span className="font-semibold tabular-nums">{ratioFormat.format(ratio)}:1</span>
            {!readable && <span className="block mt-1">
                <FontAwesomeIcon icon={faTriangleExclamation} className="mr-2 text-warning" />
                Under {ratioFormat.format(readableContrast)}:1, så tekst i denne fargen på bakgrunnen er vanskelig å lese.
            </span>}
        </p>
    )
}
