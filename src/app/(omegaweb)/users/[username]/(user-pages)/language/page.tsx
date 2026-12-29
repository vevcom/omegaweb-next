import LanguageForm from './LanguageForm'
import { texts } from './texts'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { serverPage } from '@/app/ServerPage'
import { texts as switcherTexts } from '@/components/LanguageSwitcher/texts'
import Card from '@/components/UI/Card'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'language', session)
        return { username: profile.user.username }
    },
    render: ({ data, pickText }) => (
        <Card className="text-base-content">
            <h2>{pickText(switcherTexts.language)}</h2>
            <p>{pickText(texts.explanation)}</p>
            <LanguageForm username={data.username} />
        </Card>
    ),
})

export default page
export { generateMetadata }
