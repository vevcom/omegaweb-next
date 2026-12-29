import { articleRoutes } from '@/app/(omegaweb)/articles/routes'
import { serverPage } from '@/app/ServerPage'

const { page } = serverPage({
    route: articleRoutes.category,
    operation: ({ params }) => params,
    render: ({ data }) => (
        <div className="
            w-full h-full flex items-center justify-center
            [&>p]:border-l [&>p]:border-base-300 [&>p]:ml-2 [&>p]:pl-2
        ">
            <h2>{data.category.toUpperCase()}</h2>
            <p>Velg en artikkel i navigasjonsmenyen</p>
        </div>
    ),
})

export default page
