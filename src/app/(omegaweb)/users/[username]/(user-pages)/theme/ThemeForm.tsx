import { texts } from './texts'
import { UpdateThemeSubmitter } from './ThemeSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Theme } from '@/lib/theme'

type PropTypes = {
    username: string,
    activeTheme: Theme,
}

/**
 * One form per theme, each carrying its theme in a hidden field. Choosing one stores it and
 * refreshes the page, and the root layout then renders the new theme - there is no client-side
 * repainting to keep in step with the server.
 */
export default function ThemeForm({ username, activeTheme }: PropTypes) {
    return (
        <div className="flex flex-col gap-2">
            {Object.values(Theme).map(theme => (
                <Form.Form
                    submitter={Submitter.bind(UpdateThemeSubmitter, {
                        params: { username },
                        authorizerData: { userField: { username } },
                    })}
                    key={theme}
                    props={{ theme }}
                    defaultValues={{ theme }}
                    className={`
                        w-full bg-base-100 rounded-round border-2 p-4 transition-[border-color,box-shadow] duration-300
                        ease-[ease] overflow-hidden flex flex-col gap-4
                        ${theme === activeTheme ? 'border-primary' : 'border-transparent'}
                    `}
                    refreshOnSuccess
                    submitText={texts.chooseTheme}
                />
            ))}
        </div>
    )
}
