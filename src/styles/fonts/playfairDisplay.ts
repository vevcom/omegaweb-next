import localFont from 'next/font/local'

/** Each file is loaded once something is written in it, since many pages show none of them at first. */
export const PlayfairDisplay = localFont({
    src: [
        { path: './PlayfairDisplay-300.woff2', weight: '300', style: 'normal' },
        { path: './PlayfairDisplay-300-italic.woff2', weight: '300', style: 'italic' },
        { path: './PlayfairDisplay-500.woff2', weight: '500', style: 'normal' },
        { path: './PlayfairDisplay-500-italic.woff2', weight: '500', style: 'italic' },
        { path: './PlayfairDisplay-700.woff2', weight: '700', style: 'normal' },
        { path: './PlayfairDisplay-700-italic.woff2', weight: '700', style: 'italic' },
    ],
    display: 'swap',
    preload: false,
    adjustFontFallback: false,
    variable: '--playfair-display',
})
