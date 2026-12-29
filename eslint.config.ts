import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import tsNextRules from 'eslint-config-next/typescript'
import tsConfigs from 'typescript-eslint'
import checkFile from 'eslint-plugin-check-file'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'
import { getDefaultSelectors } from 'eslint-plugin-better-tailwindcss/api/defaults'
import type { Rule } from 'eslint'

// Next.js app-router special filenames are framework-fixed, so they're excluded from the
// naming-convention rules below instead of flagged as violations.
const nextSpecialFilenames = '!(page|layout|template|default|loading|error|global-error|not-found)'

// Imports no file makes: relative paths out of its folder, and the Next primitives that SiteLink and
// useSiteRouter wrap, which resolve an app path for the domain the visitor is on.
const noRelativeImports = { group: ['../'], message: 'Relative imports are not allowed.' }
const noNextLink = {
    name: 'next/link',
    message: 'Link with SiteLink from @/components/SiteLink/SiteLink, '
        + 'which resolves the href for the domain the visitor is on.',
}
const noNextRouter = {
    name: 'next/navigation',
    importNames: ['useRouter'],
    message: 'Navigate with useSiteRouter from @/hooks/useSiteRouter, '
        + 'which resolves an app path for the domain the visitor is on.',
}
const noNextRedirect = {
    name: 'next/navigation',
    importNames: ['redirect', 'permanentRedirect'],
    message: 'Redirect with siteRedirect from @/app/domainContextOfRequest, '
        + 'which resolves an app path for the domain the request came to.',
}
// Every alias that reaches into src/services, so none of them is a way around the rule.
const noContractOfAnotherService = {
    group: ['@/services/**/contract', '@/careers/**/contract', '@/cms/**/contract'],
    message: 'A contract is imported by its own service, as ./contract, and by its capabilities file. '
        + 'Everything else imports from @/capabilities.',
}
// The sub-contracts, which the contracts that implement them import as well.
const subContracts = [
    '@/services/accountFlows/contract',
    '@/services/chat/spaces/subservice/contract',
    '@/services/groups/subservice/contract',
    '@/services/mail/address/contract',
    '@/services/notifications/channels/subservice/contract',
    '@/services/mail/traversal/contract',
    '@/services/cms/articles/contract',
    '@/cms/articles/contract',
    '@/services/cms/articleSections/contract',
    '@/cms/articleSections/contract',
    '@/services/cms/images/contract',
    '@/cms/images/contract',
    '@/services/images/subservice/contract',
    '@/services/images/subservice/special/contract',
    '@/services/cms/links/contract',
    '@/cms/links/contract',
    '@/services/cms/paragraphs/contract',
    '@/cms/paragraphs/contract',
    '@/services/visibility/contract',
    '@/services/search/contract',
    '@/services/shop/purchase/creation/contract',
]
const noContractOfAnotherServiceButSubContracts = {
    group: [...noContractOfAnotherService.group, ...subContracts.map(subContract => `!${subContract}`)],
    message: `${noContractOfAnotherService.message} A contract imports a sub-contract it implements.`,
}
// The UI of a sub-service declares its forms with Submitter.fromContract, and other code names it by its type alone.
const noSubContractButItsType = {
    group: subContracts,
    allowTypeImports: true,
    message: 'A sub-contract is imported by the contracts that implement it, and by the UI of its sub-service, '
        + 'which declares its forms with Submitter.fromContract.',
}
// A server component's operation is entered with the session of the request by its server capability.
const noOperationInApp = {
    group: [
        '@/services/**/operations',
        '@/careers/**/operations',
        '@/cms/**/operations',
    ],
    allowTypeImports: true,
    message: 'A server component calls an operation through fooServerCapabilities, of the service\'s '
        + 'serverCapabilities.ts under @/capabilities.',
}
const noFormInternals = {
    group: [
        '**/Form/*',
        '!**/Form/Form',
        '!**/Form/FormContext',
        '!**/Form/constants',
        '**/Submitter/*',
        '!**/Submitter/Submitter',
    ],
    message: 'Only Form, FormContext and constants are imported from Form, and only Submitter from Submitter. '
        + 'The store and the rest of the folders are not for whoever declares a form.',
}
// Only an action reads the session of the request, which it hands to the authorizer of the operation it calls.
// ServerPage, RenderCacheServerSession and every server capability read it for a render.
const noSessionInServices = {
    group: [
        '**/session/ServerSession',
        '@/auth/session/ServerSession',
        '**/app/ServerPage',
        '@/app/ServerPage',
        '**/session/RenderCacheServerSession',
        '@/auth/session/RenderCacheServerSession',
        '**/serverCapabilities',
        '@/capabilities/**/serverCapabilities',
        '**/lib/capabilities/ServerCapabilities',
        '@/lib/capabilities/ServerCapabilities',
        '**/lib/capabilities/makeAction',
        '@/lib/capabilities/makeAction',
        '**/_capabilities/**/actions',
        '@/capabilities/**/actions',
    ],
    message: 'An operation is handed what it needs, and the session is its authorizer\'s. '
        + 'An action reads the session of the request, in makeAction of @/lib/capabilities/makeAction.',
}
const noNextAuthSessionInServices = ['next-auth', 'next-auth/next'].map(name => ({
    name,
    importNames: ['getServerSession'],
    message: noSessionInServices.message,
}))
// A sub-service's contract.ts holds its internal sub-contract beside the one owners implement, which no owner takes.
const noInternalSubContract = {
    group: subContracts,
    importNamePattern: 'InternalContract$',
    message: 'An internal sub-contract is imported by its own service alone, as ./contract. '
        + 'Another service calls its operations with internalCall and implements none of its entries.',
}
// What a paging's provider holds is read through Paging alone, whose parts are given the paging.
const noPagingInternals = [
    {
        group: [
            '**/components/Paging/*',
            '**/_components/Paging/*',
            '!**/components/Paging/Paging',
            '!**/_components/Paging/Paging',
        ],
        message: 'Only Paging is imported from Paging, whose parts and hooks are Paging.EndlessScroll and the others.',
    },
    {
        group: ['**/paging/MakePaging', './MakePaging'],
        importNames: ['usePagingData'],
        message: 'Show a paging with the parts of Paging, or read it with Paging.useDetails and Paging.useRefetch. '
            + 'Only the parts read what its provider holds.',
    },
]
// Two files give it, and only #pickText leads to the one that works where it is imported.
const noPickTextByFile = {
    group: ['**/contexts/Language', './Language', '**/contexts/pickTextOfRender', './pickTextOfRender'],
    importNames: ['usePickText'],
    message: 'Import usePickText from #pickText, which is the right one in a server and in a client component.',
}
const restrictedImportsOfPagingParts = [noRelativeImports, noInternalSubContract, noPickTextByFile]
// Every file's, so an override of no-restricted-imports, which replaces the whole rule, spreads them.
const restrictedImportsEverywhere = [...restrictedImportsOfPagingParts, ...noPagingInternals]
// authorizerOfRequest reads a capability's authorizer and checks no types, so only what opens a capability uses it.
const noAuthorizerOfRequest = {
    group: ['@/auth/authorizer/capabilities', '**/authorizer/capabilities', './capabilities'],
    importNames: ['authorizerOfRequest'],
    message: 'Hand a capability whole, as { capability, authorizerData }, to serverPage, runCapability, '
        + 'runCapabilities or a nav item\'s needsCapabilities, or its client capability to useAllowed. '
        + 'Only hooks/capabilities/decidedCapability and the nav decide one with authorizerOfRequest.',
}
// They decide any { authorizer } they are given, so only what opens a capability uses them.
const noBareAuthorizerHooks = {
    group: ['@/hooks/capabilities/decidedCapability', '**/hooks/capabilities/decidedCapability'],
    importNames: ['authorizerDecided', 'useAuthorizerDecided', 'useVerdict'],
    message: 'Hand a capability whole to a submitter, and its client capability to useAllowed or useAction. '
        + 'Only the hooks and Form import authorizerDecided, useAuthorizerDecided and useVerdict.',
}
// The bound value's walk gives the type its caller asks for, so only what makes and opens a bound value imports it.
const noBoundCapability = {
    group: ['@/lib/capabilities/bound', '**/lib/capabilities/bound'],
    message: 'A bound value is made by ClientCapabilities and Submitter, and opened by Form.Form, its gates, '
        + 'useAction and useAllowed alone. Only they, Form, the capability hooks and the paging, for its types, '
        + 'import lib/capabilities/bound.',
}
const noResolvedHrefTagging = {
    group: ['**/sites/href', '@/lib/sites/href'],
    importNames: ['domainContextResolvedHref'],
    message: 'Only DomainContext.resolveHref marks an href as resolved for the domain.',
}

const noHostLocalGetters = [
    { property: 'getDate', message: 'Host-local getter - use getUTCDate or an explicitly-zoned formatter.' },
    { property: 'getMonth', message: 'Host-local getter - use getUTCMonth or an explicitly-zoned formatter.' },
    { property: 'getFullYear', message: 'Host-local getter - use getUTCFullYear or a zoned formatter.' },
    { property: 'getHours', message: 'Host-local getter - use getUTCHours or an explicitly-zoned formatter.' },
    { property: 'getMinutes', message: 'Host-local getter - use getUTCMinutes or a zoned formatter.' },
    { property: 'getSeconds', message: 'Host-local getter - use getUTCSeconds or a zoned formatter.' },
    { property: 'getDay', message: 'Host-local getter - use getUTCDay or an explicitly-zoned formatter.' },
]

// An errors.ts is in the code of every page that uses it, so it imports only what is named here, and types.
const importedByErrors = [
    '(@/lib/errors|\\.)/(commonErrors|databaseErrors|defineErrors|error|oldForm)',
    '@/lib/languages',
    '(@|\\.)/(.+/)?texts',
]
const onlyWhatErrorsImport = {
    regex: `^(?!(${importedByErrors.join('|')})$)`,
    allowTypeImports: true,
    message: 'An errors.ts may be used in the browser: it imports defineErrors, texts and types. '
        + 'A pure function it needs is added to importedByErrors in eslint.config.ts.',
}
// What still throws a kind and a text of its own. The list only gets shorter: an area declares its errors and leaves it.
const areasWithErrorsOfTheOldForm = [
    'src/app/(careers)/career/{companies,profile}/**',
    'src/app/(revue)/revue/**',
    'src/app/api/{oidc,v1}/**',
    'src/auth/{session,sso}/**',
    'src/lib/{crypto,jwt}/**',
    'src/lib/reordering.ts',
    'src/services/serviceOperation.ts',
    'src/services/accountFlows/**',
    'src/services/admission/**',
    'src/services/apiKeys/**',
    'src/services/applications/**',
    'src/services/articleCategories/**',
    'src/services/auth/**',
    'src/services/cabin/**',
    'src/services/careers/**',
    'src/services/chat/**',
    'src/services/cms/**',
    'src/services/docs/**',
    'src/services/events/**',
    'src/services/groups/**',
    'src/services/images/**',
    'src/services/ledger/**',
    'src/services/licenses/**',
    'src/services/lockers/**',
    'src/services/mail/**',
    'src/services/manualChat/**',
    'src/services/notifications/**',
    'src/services/omegaOrder/**',
    'src/services/omegaid/**',
    'src/services/revue/**',
    'src/services/shop/**',
    'src/services/store/**',
    'src/services/stripeCustomers/**',
    'src/services/users/**',
    'src/services/versions/**',
    'src/services/visibility/**',
]
// Not restricted syntax, since a file has one list of that, and only here are the areas above left out.
const errorsPlugin = {
    rules: {
        'no-old-form': {
            create: (context: Rule.RuleContext): Rule.RuleListener => ({
                ["NewExpression[callee.name='ServiceError'][arguments.length>1], "
                    + "NewExpression[callee.name='Smorekopp'][arguments.0.type='Literal']"]: (node: Rule.Node) => {
                    context.report({
                        node,
                        message: 'Declare the error with defineErrors in the errors.ts of its service, and throw '
                            + 'new Smorekopp(fooErrors.bar({ ... })). docs/developers/conventions/error-handling.md',
                    })
                },
            }),
        },
    },
}

// What no file may write, in one list since a file has one list of restricted syntax.
const restrictedSyntax = [
    // Date/time fields (day, month, hour, ...) are only ever safe to read or construct through
    // an explicitly-zoned formatter. Reading/constructing them any other way silently depends on
    // the host's local timezone - UTC on the server, the visitor's own zone in the browser -
    // which is how B18 (toLocalDate/getOsloTime) and a string of other DST bugs happened.
    {
        selector: "NewExpression[callee.name='Date'][arguments.length>1]",
        message: 'Never build a Date from individual fields (year, month, day, ...) - they are '
            + 'read in the host\'s local timezone. Use an ISO string, Date.UTC(...), instant '
            + 'arithmetic (Date.now() + ms), or Luxon\'s DateTime with an explicit zone instead.'
    },
    {
        selector: 'CallExpression[callee.property.name=/^toLocale(String|DateString|TimeString)$/]'
            + ":not(:has(Property[key.name='timeZone']))",
        message: 'Pass an explicit timeZone (normally \'Europe/Oslo\') - formatting without one '
            + 'depends on the host\'s local timezone and differs between server and client.'
    },
]
// A form is declared once, as the whole right side of a constant at the top of a module named for what it is, so a
// render never declares a new one. Calls are read as they are written, so Submitter under another name is not seen.
const exportedConst = (name: string) => 'Program > ExportNamedDeclaration > '
    + `VariableDeclaration[kind='const'] > VariableDeclarator[id.name=${name}]`
const unexportedConst = (name: string) => `Program > VariableDeclaration[kind='const'] > VariableDeclarator[id.name=${name}]`
const notInitOf = (...places: string[]) => places.map(place => `:not(${place} > CallExpression.init)`).join('')
const declaredFormCall = "CallExpression[callee.object.name='Submitter'][callee.property.name=/^from(Capability|Contract)$/]"
const declaredFormSyntax = [
    {
        selector: declaredFormCall + notInitOf(unexportedConst('/Submitter$/'), exportedConst('/Submitter$/')),
        message: 'Declare a form once, at the top of a \'use client\' file, as the whole right side of a constant '
            + 'named for it: const FooSubmitter = Submitter.fromCapability(config, body), or '
            + 'Submitter.fromContract(config, body) for a form of a sub-service.',
    },
]
// A submitter is mounted by Form.Form, Form.Editable and Form.Allowed alone, which render the parts of its form, and
// a bind that binds nothing gives what it was given. Only Form and its tests read the parts of a form.
const submitterHolder = '/[sS]ubmitters?$/'
const submitterPart = '/^(Mount|Editable|Allowed)$/'
const formInternalsSyntax = [
    {
        selector: "CallExpression[callee.object.name=/^(Submitter|ClientCapabilities)$/][callee.property.name='bind']"
            + ' > ObjectExpression.arguments[properties.length=0]',
        message: 'A bind that binds nothing: hand the submitter or the client capabilities as they are.',
    },
    {
        selector: `MemberExpression[property.name=${submitterPart}]:matches([object.name=${submitterHolder}], `
            + `[object.property.name=${submitterHolder}], [object.object.name=${submitterHolder}], `
            + `[object.object.property.name=${submitterHolder}], `
            + '[object.callee.property.name=/^(under|bind|setCapability)$/]), '
            + `JSXMemberExpression[property.name=${submitterPart}]:matches([object.name=${submitterHolder}], `
            + `[object.property.name=${submitterHolder}], [object.object.name=${submitterHolder}]), `
            + `VariableDeclarator[init.name=${submitterHolder}] > ObjectPattern > Property[key.name=${submitterPart}], `
            + `Property[key.name=${submitterHolder}] > ObjectPattern > Property[key.name=${submitterPart}]`,
        message: 'A submitter is no component: mount it with <Form.Form submitter={...} />, and gate content by its '
            + 'authorizer with <Form.Editable submitter={...}> or <Form.Allowed submitter={...}>.',
    },
]
// A schema cannot be passed from a server component to a client component, so the file that declares a form is a
// client file. Only src is held to it, since the test fixtures are no modules of the app.
const notOfClientFile = "Program:not(:has(> ExpressionStatement:first-child[directive='use client']))"
const submittersInClientFiles = [
    {
        selector: `${notOfClientFile} ${declaredFormCall}`,
        message: 'A file that calls Submitter.fromCapability or Submitter.fromContract starts with \'use client\'.',
    },
]
// A capability is opened by the few things made for it: Submitter.fromCapability, serverPage and serverLayout,
// runCapability, runCapabilities and the nav, which decide its authorizer, and useAction and useAllowed, which take its
// client capability. Everything else hands it to them whole. Only src is held to it, since the tests of those open it
// themselves. A capability stands on its key or in the groups of its contract, which are followed six deep.
const capabilitiesAtAnyDepth = Array.from(
    { length: 6 },
    (_, depth) => `[${'object.'.repeat(depth + 2)}name=/Capabilities$/]`,
)
const noReachingIntoCapability = {
    selector: 'MemberExpression[property.name=/^(authorizer|action|data|params|implementationParams)$/]'
        + `:matches(${capabilitiesAtAnyDepth.join(', ')})`,
    message: 'Hand a capability whole to what opens it, as { capability, authorizerData } to serverPage, '
        + 'runCapability, runCapabilities or a nav item\'s needsCapabilities, to Submitter.fromCapability, '
        + 'or to useAction or useAllowed as ClientCapabilities.under(fooClientCapabilities, key).',
}

// A service's capabilities reach a server page as fooClientCapabilities, the export of its own 'use client' file
// clientCapabilities.ts, which on the server is a function: a key read off it is undefined, and one read off that
// throws. The namespace ClientCapabilities is no such export.
const clientCapabilities = '/^[a-z]\\w*ClientCapabilities$/'
const plainCapabilities = '/(?<!Client|Server)Capabilit(y|ies)$/'
const rootedInPlainCapabilities = `:matches(${[
    `Identifier[name=${plainCapabilities}]`,
    ...Array.from(
        { length: 6 },
        (_, depth) => `MemberExpression[${'object.'.repeat(depth + 1)}name=${plainCapabilities}]`,
    ),
].join(', ')})`
const clientCapabilitiesSyntax = [
    {
        selector: [
            `VariableDeclaration > VariableDeclarator[id.name=${clientCapabilities}]`,
            `ExportSpecifier[exported.name=${clientCapabilities}]`,
        ].map(exported => `${notOfClientFile} > ExportNamedDeclaration > ${exported}`).join(', '),
        message: 'A service\'s fooClientCapabilities is exported from a file whose first statement is \'use client\', '
            + 'which makes it a reference a server component can hand on.',
    },
    {
        selector: [
            `MemberExpression[object.name=${clientCapabilities}]`,
            `VariableDeclarator[init.name=${clientCapabilities}]`,
            `AssignmentExpression[right.name=${clientCapabilities}]`,
            `SpreadElement[argument.name=${clientCapabilities}]`,
            `JSXSpreadAttribute[argument.name=${clientCapabilities}]`,
            `ImportSpecifier[imported.name=${clientCapabilities}]:not([local.name=${clientCapabilities}])`,
            `ExportSpecifier[local.name=${clientCapabilities}]:not([exported.name=${clientCapabilities}])`,
        ].map(held => `${notOfClientFile} ${held}`).join(', '),
        message: 'Outside a client file, fooClientCapabilities is a reference that holds nothing: hand it whole and '
            + 'under its own name to ClientCapabilities.under(fooClientCapabilities, key), to ClientCapabilities.bind '
            + 'or to a client component, and read no key off it.',
    },
    {
        selector: [
            'CallExpression[callee.object.name=/^(ClientCapabilities|Submitter)$/]'
                + `[callee.property.name=/^(bind|under|setCapability)$/] > ${rootedInPlainCapabilities}.arguments`,
            `JSXAttribute > JSXExpressionContainer.value > ${rootedInPlainCapabilities}.expression`,
        ].map(handed => `${notOfClientFile} ${handed}`).join(', '),
        message: 'Outside a client file, fooCapabilities is the server\'s own object, which holds schemas and cannot '
            + 'cross to a client component, so the page fails when it renders. Hand fooClientCapabilities, of the '
            + 'service\'s clientCapabilities.ts, stepped down to the part with ClientCapabilities.under.',
    },
]
// A service's client capabilities are made once, in its 'use client' file clientCapabilities.ts beside its
// capabilities.ts, as the whole right side of an exported constant named for the service, from its whole capabilities.
const clientCapabilitiesFrom = "CallExpression[callee.object.name='ClientCapabilities'][callee.property.name='from']"
const wholeCapabilities = '/^[a-z]\\w*(?<!Client|Server)Capabilities$/'
const clientCapabilitiesFromSyntax = {
    outsideItsFile: {
        selector: clientCapabilitiesFrom,
        message: 'ClientCapabilities.from is called once for a service, in its clientCapabilities.ts beside its '
            + 'capabilities.ts: export const fooClientCapabilities = ClientCapabilities.from(fooCapabilities).',
    },
    inItsFile: {
        selector: [
            clientCapabilitiesFrom + notInitOf(exportedConst(clientCapabilities)),
            `${clientCapabilitiesFrom}:not([arguments.0.type='Identifier'][arguments.0.name=${wholeCapabilities}])`,
            `ExportNamedDeclaration:has(${clientCapabilitiesFrom}) ~ ExportNamedDeclaration ${clientCapabilitiesFrom}`,
            `VariableDeclarator:has(${clientCapabilitiesFrom}) ~ VariableDeclarator ${clientCapabilitiesFrom}`,
            `${notOfClientFile} ${clientCapabilitiesFrom}`,
        ].join(', '),
        message: 'A clientCapabilities.ts starts with \'use client\' and calls ClientCapabilities.from once, on the '
            + 'service\'s whole capabilities: '
            + 'export const fooClientCapabilities = ClientCapabilities.from(fooCapabilities).',
    },
}

// Visible <input> elements go through a component in @/components/UI rather than being written raw, so they get
// consistent styling and behavior. Only src/app outside the UI folder, which implements them, is held to it.
const noRawInput = {
    selector: "JSXOpeningElement[name.name='input']"
        + ":not(:has(JSXAttribute[name.name='type'] Literal[value='hidden']))",
    message: 'Use an input component from @/components/UI (TextInput, Checkbox, NumberInput, '
        + 'etc.) instead of a raw <input>. type="hidden" inputs are exempt.',
}

// A server capability runs its operation, which no browser can. Its types alone may be imported anywhere.
const noServerCapabilitiesInClientFile = {
    selector: "Program:has(> ExpressionStatement:first-child[directive='use client']) > "
        + "ImportDeclaration[importKind!='type'][source.value=/[sS]erverCapabilities$/]",
    message: 'A client file has no server capabilities. Use the service\'s fooClientCapabilities, of the '
        + 'clientCapabilities.ts beside them, with useAction, useAllowed or a submitter.',
}

// The session of a render is read once, by RenderCacheServerSession. A route is no render and may read its own.
const noSessionOfRequestInRender = {
    selector: "ImportDeclaration[importKind!='type'][source.value=/\\bServerSession$/] > "
        + ":matches(ImportSpecifier[importKind!='type'], ImportNamespaceSpecifier), "
        + "ImportDeclaration[importKind!='type'][source.value=/^next-auth(.next)?$/] > "
        + "ImportSpecifier[importKind!='type'][imported.name='getServerSession']",
    message: 'A render reads the session once, for all that ask in it: call the same on RenderCacheServerSession, of '
        + '@/auth/session/RenderCacheServerSession.',
}

const noBoundValueByHand = {
    selector: "ObjectExpression:has(> Property:matches([key.name='at'], [key.value='at']))"
        + ":matches(:has(> Property:matches([key.name='of'], [key.value='of'])), :has(> SpreadElement)), "
        + 'ObjectExpression > SpreadElement > CallExpression[callee.object.name=/^(Submitter|ClientCapabilities)$/]'
        + '[callee.property.name=/^(bind|under|setCapability|from)$/]',
    message: 'Bind with Submitter.bind(submitter, values) or ClientCapabilities.bind(clientCapabilities, values), step '
        + 'down with ClientCapabilities.under(clientCapabilities, key), and give a sub-service\'s form its capability '
        + 'with Submitter.setCapability(form, capability). A bound value written or re-aimed by hand is checked by '
        + 'nothing.',
}

const eslintConfig = defineConfig([
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            parser: tsConfigs.parser,
            parserOptions: {
                projectService: true,
            },
        },
        plugins: {
            '@typescript-eslint': tsConfigs.plugin,
            'better-tailwindcss': betterTailwindcss,
        },
        settings: {
            'import/resolver': {
                typescript: {
                    project: './tsconfig.json',
                },
            },
            'better-tailwindcss': {
                entryPoint: 'src/styles/tailwind.css',
                // Besides className attributes, class strings live in props and constants whose
                // names end in class or className, such as showButtonClass and wrapperClassName,
                // as plain strings, as object values and as what a class-name function returns.
                selectors: [
                    ...getDefaultSelectors(),
                    { kind: 'attribute', name: '^\\w*[cC]lass(?:Name)?$' },
                    { kind: 'variable', name: '^\\w*[cC]lass(?:Name)?(?:e?s)?$' },
                    { kind: 'variable', name: '^\\w*[cC]lass(?:Name)?(?:e?s)?$', match: [{ type: 'objectValues' }] },
                ],
            },
        },
        extends: [
            tsConfigs.configs.recommendedTypeChecked,
            tsConfigs.configs.stylisticTypeChecked,
            nextVitals,
            tsNextRules,
        ],
        rules: {
            indent: [
                'error',
                4,
                {
                    SwitchCase: 1,
                    VariableDeclarator: 1
                }
            ],
            // require function expressions to have a name
            'func-names': 'warn',
            // enforce newline at the end of file, with no multiple empty lines
            'eol-last': 'error',
            // disallow padding inside computed properties, ie. obj[ "fjie"] not allowed
            'computed-property-spacing': [
                'error',
                'never'
            ],
            // allow the use of namespaces
            '@typescript-eslint/no-namespace': 'off',
            // allow any value in template literals
            '@typescript-eslint/restrict-template-expressions': 'off',
            // allow empty functions, e.g. no-op callbacks
            '@typescript-eslint/no-empty-function': 'off',
            // allow destructuring methods, e.g. `const { refresh } = useRouter()`
            '@typescript-eslint/unbound-method': 'off',
            // allow async functions as JSX event handlers, React ignores what they return
            '@typescript-eslint/no-misused-promises': [
                'error',
                {
                    checksVoidReturn: {
                        attributes: false
                    }
                }
            ],
            // only prefer ?? where it is equivalent to ||, falsy fallbacks of primitives are often intended
            '@typescript-eslint/prefer-nullish-coalescing': [
                'error',
                {
                    ignoreTernaryTests: true,
                    ignorePrimitives: {
                        string: true,
                        number: true,
                        boolean: true,
                        bigint: true
                    }
                }
            ],
            // require caught errors in .catch callbacks to be typed unknown
            '@typescript-eslint/use-unknown-in-catch-callback-variable': 'error',
            // suggest using arrow functions as callbacks
            'prefer-arrow-callback': 'error',
            // suggest using template literals instead of string concatenation
            'prefer-template': 'error',
            // disallow modifying variables that are declared using const
            'no-const-assign': 'error',
            // disallow symbol constructor
            'no-new-symbol': 'error',
            // disallow to use this/super before super() calling in constructors.
            'no-this-before-super': 'error',
            // require let or const instead of var
            'no-var': 'error',
            // disallow unnecessary constructor
            'no-useless-constructor': 'error',
            // require method and property shorthand syntax for object literals
            // ie write obj = { x }, not obj = {x: x}
            'object-shorthand': [
                'error',
                'always'
            ],
            // disallow deletion of variables
            'no-delete-var': 'error',
            // disallow labels that share a name with a variable
            'no-label-var': 'error',
            // disallow self assignment
            'no-self-assign': 'error',
            // disallow shadowing of names such as arguments
            'no-shadow-restricted-names': 'error',
            // disallow declaration of variables already declared in the outer scope
            'no-shadow': 'error',
            // disallow use of undeclared variables unless mentioned in a /*global */ block
            'no-undef': 'error',
            // disallow use of variables before they are defined
            '@typescript-eslint/no-use-before-define': [
                'error',
                {
                    functions: false,
                    classes: false,
                    variables: true,
                    typedefs: false
                }
            ],
            // enforces no braces where they can be omitted
            'arrow-body-style': [
                'error',
                'as-needed'
            ],
            // require space before/after arrow function"s arrow
            'arrow-spacing': [
                'error',
                {
                    before: true,
                    after: true
                }
            ],
            // verify super() callings in constructors
            'constructor-super': 'error',
            // disallow modifying variables of class declarations
            'no-class-assign': 'error',
            // disallow arrow functions where they could be confused with comparisons
            'no-confusing-arrow': [
                'error',
                {
                    allowParens: true
                }
            ],
            // Require or disallow spaces before/after unary operators
            'space-unary-ops': [
                'error',
                {
                    words: true,
                    nonwords: false
                }
            ],
            quotes: [
                'error',
                'single',
                'avoid-escape'
            ],
            'jsx-quotes': ['error', 'prefer-double'],
            // require camel case names
            camelcase: [
                'error',
                {
                    properties: 'never'
                }
            ],
            // enforce spacing before and after comma
            'comma-spacing': [
                'error',
                {
                    before: false,
                    after: true
                }
            ],
            // enforce one true comma style
            'comma-style': [
                'error',
                'last'
            ],
            'key-spacing': [
                'error',
                {
                    beforeColon: false,
                    afterColon: true
                }
            ],
            // require a space before & after certain keywords
            'keyword-spacing': [
                'error',
                {
                    before: true,
                    after: true,
                    overrides: {
                        return: { after: true },
                        throw: { after: true },
                        case: { after: true }
                    }
                }
            ],
            // disallow mixed "LF" and "CRLF" as linebreaks
            'linebreak-style': [
                'error',
                'unix'
            ],
            // specify the maximum depth callbacks can be nested
            'max-nested-callbacks': [
                'error',
                4
            ],
            // disallow the omission of parentheses when invoking a constructor with no arguments
            'new-parens': 'error',
            // enforces new line after each method call in the chain to make it
            // more readable and easy to maintain
            'newline-per-chained-call': [
                'error',
                {
                    ignoreChainWithDepth: 4
                }
            ],
            // disallow use of the Array constructor
            'no-array-constructor': 'error',
            // disallow use of the continue statement
            // "no-continue": "warn",
            // disallow if as the only statement in an else block
            'no-lonely-if': 'error',
            // disallow mixed spaces and tabs for indentation
            'no-mixed-spaces-and-tabs': 'error',
            // disallow multiple empty lines and only one newline at the end
            'no-multiple-empty-lines': [
                'error',
                {
                    max: 2,
                    maxEOF: 1
                }
            ],
            // disallow nested ternary expressions
            'no-nested-ternary': 'error',
            // disallow use of the Object constructor
            'no-new-object': 'error',
            // disallow trailing whitespace at the end of lines
            'no-trailing-spaces': 'error',
            // disallow the use of Boolean literals in conditional expressions
            // also, prefer `a || b` over `a ? a : b`
            'no-unneeded-ternary': [
                'error',
                {
                    defaultAssignment: true
                }
            ],
            // disallow whitespace before properties
            'no-whitespace-before-property': 'error',
            // require padding inside curly braces
            'object-curly-spacing': [
                'error',
                'always'
            ],
            // require a newline around variable declaration
            'one-var-declaration-per-line': [
                'error',
                'always'
            ],
            // enforce padding within blocks
            'padded-blocks': [
                'error',
                'never'
            ],
            // require quotes around object literal property names
            'quote-props': [
                'warn',
                'as-needed',
                {
                    keywords: false,
                    unnecessary: true,
                    numbers: false
                }
            ],
            // specify whether double or single quotes should be used
            // require or disallow use of semicolons instead of ASI
            semi: [
                'error',
                'never'
            ],
            // require or disallow space before blocks
            'space-before-blocks': 'error',
            // require or disallow space before function opening parenthesis
            'space-before-function-paren': [
                'error',
                {
                    anonymous: 'always',
                    named: 'never'
                }
            ],
            // require or disallow spaces inside parentheses
            'space-in-parens': [
                'error',
                'never'
            ],
            // require spaces around operators
            'space-infix-ops': 'error',
            // enforces return statements in callbacks of array"s methods
            'array-callback-return': 'error',
            // require return statements to either always or never specify values
            'consistent-return': 'error',
            // specify curly brace conventions for all control statements
            curly: [
                'error',
                'multi-line'
            ],
            // require default case in switch statements
            'default-case': 'error',
            // encourages use of dot notation whenever possible
            'dot-notation': 'error',
            // require the use of === and !==
            eqeqeq: 'error',
            // make sure for-in loops have an if statement
            'guard-for-in': 'error',
            // disallow the use of alert, confirm, and prompt
            'no-alert': 'warn',
            // disallow use of arguments.caller or arguments.callee
            'no-caller': 'error',
            // disallow lexical declarations in case/default clauses
            'no-case-declarations': 'error',
            // disallow else after a return in an if
            'no-else-return': 'error',
            // disallow Unnecessary Labels
            'no-extra-label': 'error',
            // disallow comparisons to null without a type-checking operator
            'no-eq-null': 'error',
            // disallow use of eval()
            'no-eval': 'error',
            // disallow adding to native types
            'no-extend-native': 'error',
            // disallow unnecessary function binding
            'no-extra-bind': 'error',
            // disallow fallthrough of case statements
            'no-fallthrough': 'error',
            // disallow the use of leading or trailing decimal points in numeric literals
            'no-floating-decimal': 'error',
            // disallow use of eval()-like methods
            'no-implied-eval': 'error',
            // disallow this keywords outside of classes or class-like objects
            'no-iterator': 'error',
            // disallow use of labels for anything other then loops and switches
            'no-labels': [
                'error',
                {
                    allowLoop: false,
                    allowSwitch: false
                }
            ],
            // disallow unnecessary nested blocks
            'no-lone-blocks': 'error',
            // disallow creation of functions within loops
            'no-loop-func': 'error',
            // disallow use of multiple spaces
            'no-multi-spaces': 'error',
            // disallow use of multiline strings
            'no-multi-str': 'error',
            // disallow reassignments of native objects
            'no-native-reassign': 'error',
            // disallow use of new operator when not part of the assignment or comparison
            'no-new': 'error',
            // disallow use of new operator for Function object
            'no-new-func': 'error',
            // disallows creating new instances of String,Number, and Boolean
            'no-new-wrappers': 'error',
            // disallow use of (old style) octal literals
            'no-octal': 'error',
            // disallow use of octal escape sequences in string literals, such as
            // var foo = "Copyright \251";
            'no-octal-escape': 'error',
            // disallow reassignment of function parameters
            // disallow parameter object manipulation
            'no-param-reassign': [
                'warn',
                {
                    props: false
                }
            ],
            // disallow usage of __proto__ property
            'no-proto': 'error',
            // disallow use of assignment in return statement
            'no-return-assign': 'error',
            // disallow use of `javascript:` urls.
            'no-script-url': 'error',
            // disallow comparisons where both sides are exactly the same
            'no-self-compare': 'error',
            // disallow use of comma operator
            'no-sequences': 'error',
            // disallow usage of expressions in statement position
            'no-unused-expressions': 'error',
            '@typescript-eslint/no-unused-vars': 'error',
            // disallow unused labels
            'no-unused-labels': 'error',
            // disallow usage of configurable warning terms in comments: e.g. todo
            'no-warning-comments': [
                'warn',
                {
                    terms: ['todo', 'fixme', 'xxx'],
                    location: 'start'
                }
            ],
            // disallow use of the with statement
            'no-with': 'error',
            // require use of the second argument for parseInt()
            radix: 'error',
            // require immediate function invocation to be wrapped in parentheses
            'wrap-iife': [
                'error',
                'outside'
            ],
            // require or disallow Yoda conditions
            yoda: 'error',
            // disallow assignment in conditional expressions
            'no-cond-assign': [
                'error',
                'always'
            ],
            // disallow use of constant expressions in conditions
            'no-constant-condition': 'warn',
            // disallow control characters in regular expressions
            'no-control-regex': 'error',
            // disallow use of debugger
            'no-debugger': 'warn',
            // disallow duplicate arguments in functions
            'no-dupe-args': 'error',
            // disallow duplicate keys when creating object literals
            'no-dupe-keys': 'error',
            // disallow a duplicate case label.
            'no-duplicate-case': 'error',
            // disallow the use of empty character classes in regular expressions
            'no-empty-character-class': 'error',
            // disallow empty statements
            'no-empty': 'error',
            // disallow assigning to the exception in a catch block
            'no-ex-assign': 'error',
            // disallow double-negation boolean casts in a boolean context
            'no-extra-boolean-cast': 'error',
            // disallow unnecessary parentheses
            'no-extra-parens': [
                'error',
                'functions'
            ],
            // disallow unnecessary semicolons
            'no-extra-semi': 'error',
            // disallow overwriting functions written as function declarations
            'no-func-assign': 'error',
            // disallow function or variable declarations in nested blocks
            'no-inner-declarations': 'error',
            // disallow invalid regular expression strings in the RegExp constructor
            'no-invalid-regexp': 'error',
            // disallow irregular whitespace outside of strings and comments
            'no-irregular-whitespace': 'error',
            // disallow negation of the left operand of an in expression
            'no-negated-in-lhs': 'error',
            // disallow the use of object properties of the global object (Math and JSON) as functions
            'no-obj-calls': 'error',
            // disallow multiple spaces in a regular expression literal
            'no-regex-spaces': 'error',
            // disallow sparse arrays
            'no-sparse-arrays': 'error',
            // disallow unreachable statements after a return, throw, continue, or break statement
            'no-unreachable': 'error',
            // disallow comparisons with the value NaN
            'use-isnan': 'error',
            // ensure that the results of typeof are compared against a valid string
            'valid-typeof': 'error',
            // Avoid code that looks like two expressions but is actually one
            'no-unexpected-multiline': 'error',
            // specify the maximum depth that blocks can be nested
            'max-depth': [
                'error',
                4
            ],
            // limits the number of parameters that can be used in the function declaration.
            'max-params': [
                'error',
                5
            ],
            // disallow use of bitwise operators
            'no-bitwise': 'warn',
            // enforce return after a callback
            'callback-return': 'error',
            // enforces error handling in callbacks (node environment)
            'handle-callback-err': 'error',
            // disallow mixing regular variable and require declarations
            'no-mixed-requires': [
                'error',
                {
                    grouping: true,
                    allowCall: true
                }
            ],
            // disallow use of new operator with the require function
            'no-new-require': 'error',
            // disallow string concatenation with __dirname and __filename
            'no-path-concat': 'error',
            // disallow process.exit()
            'no-process-exit': 'error',
            // disallow use of synchronous methods (off by default)
            'no-sync': 'error',
            // enforce spacing inside array brackets
            'array-bracket-spacing': [
                'error',
                'never'
            ],
            // enforce one true brace style
            'brace-style': [
                'error',
                '1tbs',
                {
                    allowSingleLine: true
                }
            ],
            // enforce max length of lines
            'max-len': [
                'error',
                {
                    code: 125
                }
            ],
            // Long Tailwind class strings are wrapped into multi-line template literals, one group of
            // variants per line, instead of exceeding max-len. The width leaves room for the quote and
            // bracket that close the attribute, which the plugin does not count.
            'better-tailwindcss/enforce-consistent-line-wrapping': [
                'error',
                {
                    printWidth: 122,
                    indent: 4,
                }
            ],
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
            // import statement order
            'import/order': [
                'warn',
                {
                    groups: [
                        'index',
                        'sibling',
                        'parent',
                        'internal',
                        'external',
                        'builtin',
                        'object',
                        'type'
                    ]
                }
            ],
            '@typescript-eslint/consistent-type-imports': [
                'error',
                {
                    prefer: 'type-imports'
                }
            ],
            //SOME ODD OPTIONS:
            // suggest using the spread operator instead of .apply()
            'prefer-spread': 'error',
            // suggest using Reflect methods where applicable
            'prefer-reflect': 'error',
            // use rest parameters instead of arguments
            'prefer-rest-params': 'error',
            // enforce usage of spacing in template strings
            'template-curly-spacing': 'error',
            // disable next js warning for using <img>
            '@next/next/no-img-element': 'off',
            'id-length': [
                'error',
                {
                    exceptions: ['i', 'j', 'k', 'a', 'b', 'x', 'y', 'e', '_'],
                    min: 2
                }
            ],
            // we use types in stead of interfaces
            '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
        }
    },
    {
        // The app layer calls no operation itself, but in what offers them: the capabilities and the routes.
        files: ['src/app/**/*.{ts,tsx}'],
        ignores: [
            'src/app/_capabilities/**',
            'src/app/api/**',
            'src/app/.well-known/**',
            'src/app/(omegaweb)/docs/**/route.ts',
        ],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noOperationInApp,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The UI of a sub-service declares its forms of its sub-contract with Submitter.fromContract.
        files: ['src/app/_components/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noOperationInApp,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The parts of Paging read what a paging's provider holds.
        files: ['src/app/_components/Paging/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsOfPagingParts,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noOperationInApp,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The form's own folder makes and opens a bound value, and reads what a submitter is.
        files: ['src/app/_components/Form/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noOperationInApp,
                        noAuthorizerOfRequest,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // ClientCapabilities and Submitter make a bound value, and Submitter is made of the form's own parts.
        files: ['src/lib/capabilities/ClientCapabilities.ts', 'src/app/_components/Submitter/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noOperationInApp,
                        noSubContractButItsType,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The capability hooks open a bound value, and a paging says in its types what is still to bind.
        files: ['src/hooks/capabilities/**/*.{ts,tsx}', 'src/contexts/paging/MakePaging.tsx'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        files: ['src/services/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                        noSessionInServices,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect, ...noNextAuthSessionInServices],
                },
            ],
        }
    },
    {
        // A contract imports the sub-contracts it implements.
        files: ['src/services/**/contract.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                        noSessionInServices,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect, ...noNextAuthSessionInServices],
                },
            ],
        }
    },
    {
        // The one place outside its service a contract is imported: its capabilities file.
        files: ['src/app/_capabilities/**/capabilities.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The service tests implement a sub-contract as an owner does.
        files: ['tests/services/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noFormInternals,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The one place outside its folder the declared form's store is imported: its tests, which
        // implement a sub-contract as an owner does.
        files: ['tests/components/form/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noAuthorizerOfRequest,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // What decides a capability's authorizer with authorizerOfRequest: the hooks of the form and the nav.
        files: ['src/hooks/capabilities/decidedCapability.ts', 'src/lib/navDef/navDef.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        ...restrictedImportsEverywhere,
                        noResolvedHrefTagging,
                        noContractOfAnotherServiceButSubContracts,
                        noSubContractButItsType,
                        noFormInternals,
                        noBareAuthorizerHooks,
                        noBoundCapability,
                    ],
                    paths: [noNextLink, noNextRouter, noNextRedirect],
                },
            ],
        }
    },
    {
        // The two places next/link is used: SiteLink wraps it, and its bar reads the link's status.
        files: [
            'src/app/_components/SiteLink/SiteLink.tsx',
            'src/app/_components/SiteLink/FollowedLinkBar.tsx',
        ],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [...restrictedImportsEverywhere, noOperationInApp], paths: [noNextRouter, noNextRedirect] },
            ],
        }
    },
    {
        // The one place useRouter is used: useSiteRouter wraps it.
        files: ['src/hooks/useSiteRouter.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [...restrictedImportsEverywhere], paths: [noNextLink, noNextRedirect] },
            ],
        }
    },
    {
        // The one place an href is marked as resolved for the domain.
        files: ['src/lib/sites/context.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [...restrictedImportsEverywhere], paths: [noNextLink, noNextRouter, noNextRedirect] },
            ],
        }
    },
    {
        // The one place redirect is used: siteRedirect wraps it.
        files: ['src/app/domainContextOfRequest.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                { patterns: [...restrictedImportsEverywhere, noOperationInApp], paths: [noNextLink, noNextRouter] },
            ],
        }
    },
    {
        files: ['src/**/errors.ts', 'src/lib/errors/**/*.ts'],
        rules: {
            // The rule of the plugin and not the core's, which would replace the bans that hold for every file.
            '@typescript-eslint/no-restricted-imports': ['error', { patterns: [onlyWhatErrorsImport] }],
        }
    },
    {
        files: ['src/**/*.{ts,tsx}'],
        ignores: areasWithErrorsOfTheOldForm,
        plugins: { errors: errorsPlugin },
        rules: { 'errors/no-old-form': 'error' },
    },
    {
        // Lets check-file's filename rules run on non-JS files, which ESLint otherwise skips
        files: ['src/app/**/*.module.scss', 'src/prisma/schema/**/*.prisma'],
        plugins: { 'check-file': checkFile },
        processor: 'check-file/eslint-processor-check-file',
    },
    {
        // File and folder naming conventions, by area of the codebase.
        plugins: { 'check-file': checkFile },
        files: [
            'src/app/**/*',
            'src/services/**/*',
            'src/hooks/**/*',
            'src/contexts/**/*',
            'src/lib/**/*',
            'tests/**/*',
            'src/prisma/schema/**/*',
        ],
        rules: {
            'check-file/filename-naming-convention': [
                'error',
                // TODO: drop the ConfigVars and Validation exclusions below
                // once those files are renamed or removed.
                {
                    [`src/app/**/${nextSpecialFilenames}.tsx`]: 'PASCAL_CASE',
                    'src/app/**/!(route|manifest|sitemap|robots|ConfigVars).ts': 'CAMEL_CASE',
                    [`src/app/**/${nextSpecialFilenames}.module.scss`]: 'PASCAL_CASE',
                    'src/services/**/!(ConfigVars|Validation).ts': 'CAMEL_CASE',
                    'src/hooks/**/*.ts': 'CAMEL_CASE',
                    'src/contexts/**/*.tsx': 'PASCAL_CASE',
                    'src/lib/**/!(ClientCapabilities|ServerCapabilities|ConfigVars|ow-server-only).{ts,tsx}': 'CAMEL_CASE',
                    'tests/**/*.test.ts': 'CAMEL_CASE',
                    'src/prisma/schema/**/*.prisma': 'CAMEL_CASE',
                },
                { ignoreMiddleExtensions: true },
            ],
            'check-file/folder-naming-convention': [
                'error',
                {
                    'src/app/_components/**/': 'PASCAL_CASE',
                    'src/app/_pageKits/**/': 'CAMEL_CASE',
                    // Mirrors src/services, so its folders are named as the services are.
                    'src/app/_capabilities/**/': 'CAMEL_CASE',
                    // .well-known is the folder RFC 8615 names, for the OpenID Connect discovery document.
                    'src/app/!(_components|_pageKits|_capabilities|.well-known)/**/': 'NEXT_JS_APP_ROUTER_CASE',
                    'src/services/**/': 'CAMEL_CASE',
                    'src/contexts/**/': 'CAMEL_CASE',
                    'src/lib/**/': 'CAMEL_CASE',
                },
            ],
        },
    },
    {
        files: ['**/*.{ts,tsx}'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
            ],
        },
    },
    {
        files: ['src/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
                noReachingIntoCapability,
                ...clientCapabilitiesSyntax,
                clientCapabilitiesFromSyntax.outsideItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
                noBoundValueByHand,
            ],
        },
    },
    {
        files: ['src/app/**/*.{ts,tsx}'],
        ignores: ['src/app/api/**', 'src/app/.well-known/**'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
                noReachingIntoCapability,
                ...clientCapabilitiesSyntax,
                clientCapabilitiesFromSyntax.outsideItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
                noBoundValueByHand,
                noSessionOfRequestInRender,
            ],
        },
    },
    {
        files: ['src/app/**/*.tsx'],
        ignores: ['src/app/_components/UI/**'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
                noReachingIntoCapability,
                ...clientCapabilitiesSyntax,
                clientCapabilitiesFromSyntax.outsideItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
                noBoundValueByHand,
                noSessionOfRequestInRender,
                noRawInput,
            ],
        },
    },
    {
        files: ['src/app/_capabilities/**/clientCapabilities.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
                noReachingIntoCapability,
                ...clientCapabilitiesSyntax,
                clientCapabilitiesFromSyntax.inItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
                noBoundValueByHand,
            ],
        },
    },
    {
        // It holds the bound value's type and its walk.
        files: ['src/lib/capabilities/bound.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                ...formInternalsSyntax,
                noReachingIntoCapability,
                ...clientCapabilitiesSyntax,
                clientCapabilitiesFromSyntax.outsideItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
            ],
        },
    },
    {
        // The form's own folder, and its tests, which make what the folder makes to show it works.
        files: ['tests/components/form/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-syntax': ['error', ...restrictedSyntax, ...declaredFormSyntax],
        },
    },
    {
        files: ['src/app/_components/Form/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                ...declaredFormSyntax,
                noReachingIntoCapability,
                clientCapabilitiesFromSyntax.outsideItsFile,
                ...submittersInClientFiles,
                noServerCapabilitiesInClientFile,
                noSessionOfRequestInRender,
                noRawInput,
            ],
        },
    },
    {
        // The service/lib layer must only ever reason about real instants, never host-local
        // calendar/clock fields - see the rule above for why. displayDefaultInputValue.ts is the one
        // sanctioned exception: HTML date/datetime-local inputs are inherently browser-local.
        files: ['src/services/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}'],
        ignores: ['src/lib/dates/displayDefaultInputValue.ts'],
        rules: {
            'no-restricted-properties': [
                'error',
                ...noHostLocalGetters,
            ]
        }
    },
    {
        // A service asks the caches in force, and whoever calls it, or starts the process, decides whether there is one.
        files: ['src/services/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-properties': [
                'error',
                ...noHostLocalGetters,
                {
                    property: 'forRender',
                    message: 'A service knows of no render. Ask the local cache in force, with LocalCache.inForce().',
                },
                {
                    property: 'beginForProcess',
                    message: 'The process begins its shared cache when it starts, in instrumentation.ts.',
                },
            ]
        }
    },
    {
        // The body of a declared form with values of its own is `members => (props: Props) => ...`, whose inner
        // function the rule takes for a component with no name, and a body may be written in any client file.
        files: ['**/*.tsx'],
        rules: {
            'react/display-name': 'off',
        },
    },
    {
        // Module augmentation (e.g. next-auth) relies on interface declaration merging
        files: ['**/*.d.ts'],
        rules: {
            '@typescript-eslint/consistent-type-definitions': 'off',
        },
    },
    globalIgnores([
        '.next/**',
        'out/**',
        'build/**',
        'next-env.d.ts',
        'docs/**',
        'generated/**',
        '.design-sync/**',
        'ds-bundle/**',
    ]),
])

export default eslintConfig
