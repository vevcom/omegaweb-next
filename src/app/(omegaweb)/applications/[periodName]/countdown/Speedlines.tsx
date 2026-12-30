import styles from './Speedlines.module.scss'
import type { CSSProperties } from 'react'

const generateLines = () =>
    Array.from({ length: 80 }).map(() => ({
        randomRotate: Math.random() * 360,
        randomDelay: Math.random() * 2,
        randomLength: Math.random() * 100 - 50,
    }))

// Drawn by the server and by the browser each for itself, so the lines are marked as allowed to differ.
const lines = generateLines()

export default function Speedlines() {
    return (
        <div className="absolute w-full h-full overflow-hidden bg-black flex justify-center items-center">
            {lines.map(({ randomRotate, randomDelay, randomLength }, index) =>
                (
                    <svg
                        key={index}
                        className={`
                            ${styles.speedline}
                            absolute w-full h-full stroke-base-100 stroke-[0.25] [stroke-dasharray:20_80] scale-200
                        `}
                        viewBox="0 0 100 100"
                        suppressHydrationWarning
                        style={{
                            '--rotate': `${randomRotate}deg`,
                            '--delay': `${randomDelay}s`,
                        } as CSSProperties}
                    >
                        <line x1="50" y1="50" x2="50" y2={randomLength} suppressHydrationWarning />
                    </svg>
                )
            )}
        </div>
    )
}
