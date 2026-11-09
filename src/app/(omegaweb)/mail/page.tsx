import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    // Access is decided by the layout, which every request to /mail passes through.
    operation: () => undefined,
    metadata: () => ({ title: 'Mail' }),
    render: () => (
        <div
            data-inbox-picker
            className="
                flex items-center justify-center h-full min-h-[200px] bg-base-100 rounded-round text-base-content/80
                text-l
            "
        >
            <p>Velg en innboks</p>
        </div>
    ),
})

export default page
export { generateMetadata }
