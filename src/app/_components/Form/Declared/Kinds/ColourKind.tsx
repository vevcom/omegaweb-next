'use client'
import { defineKind } from './kind'
import ColorInput from '@/components/UI/ColorInput'
import { hexToRgb, rgbToHex } from '@/lib/colors'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { Zpn } from '@/lib/fields/zpn'
import type { z } from 'zod'

type Rgb = z.input<ReturnType<typeof Zpn.rgbColor>>

const rgbColor = Zpn.rgbColor()

// The input always holds a colour, black until one is picked, so an untouched field writes black.
const BLACK: Rgb = { red: 0, green: 0, blue: 0 }

/** A colour, written as its red, green and blue from 0 to 255. */
export const colourKind = defineKind.controlled<{ writes: Rgb, props: Record<never, never> }>(
    BLACK,
    ({ label, field }) => {
        const { red, green, blue } = hasShapeOf(rgbColor, field.value) ? field.value : BLACK
        return (
            <ColorInput
                name={field.name}
                label={label}
                value={rgbToHex([red, green, blue])}
                onChange={event => {
                    const [pickedRed, pickedGreen, pickedBlue] = hexToRgb(event.target.value)
                    field.set({ red: pickedRed, green: pickedGreen, blue: pickedBlue })
                }}
                onBlur={field.leave}
            />
        )
    },
)
