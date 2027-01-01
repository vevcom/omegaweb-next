# CMS

The project includes a custom CMS for content management:
- CMS components in `src/app/_components/Cms/`
- CMS services in `src/services/cms/`
- Articles, sections, paragraphs, images, and links as composable content parts
- Edit mode for authorized users

## What content is made of

A cms image, a paragraph and a link are the parts, and each stands alone or in a section:

- **A section** (`ArticleSection`) has at most one of each part. In an article, removing its last part removes the section too. A
  section a service has outside any article stays, however empty.
- **An article** (`Article`) has a cover image and sections in the order of their `order`, whose numbers may have gaps.
- What owns an article decides who sees it: a news article (`src/services/news/`) has a visibility of its own, and an article in
  a category that of the category (`src/services/articleCategories/`). A committee, a job ad and a revue own one each too.
- A part or an article of a fixed place on the site, such as the frontpage, is a [special one](services/special-things.md).

## Paragraphs

**A paragraph is markdown, and the server makes its html.** Its update takes `markdown`, stores it in `contentMd`, and stores in `contentHtml` what `markdownToSafeHtml` makes of it, which drops raw html.

Before anything parses it, its schema refuses markdown over `paragraphMarkdownLimits` (`cms/paragraphs/constants.ts`, checked by `costlyMarkdownIssue` in `src/lib/markdown/markdownCost.ts`): its length, its lines, the lines of one block and how deep a line with a list or quote marker nests, where the parser's time grows faster than the markdown. These lower what a save can cost and do not bound it: markdown within them can still take more than a minute to render, and a bound needs a time budget, which is not built yet. A markdown whose html would be longer than `maxContentHtmlLength` is refused too, measured on the parsed markdown before its html is made, since a link definition used many times repeats its address and title, and again on the html stored, in which each image is replaced by a notice that images are not supported. The editor shows why a save was refused.

Every user may write their own bio, so its owner gives the entry of its update a data schema of its own, `userBioDataSchema` (`src/services/users/schemas.ts`), which refuses one over `bioMaxLength`. The form checks the schema of the owner's entry, and the operation the paragraph's, so the owner's `beforeRun` checks it there, before the markdown is rendered. These limits are held at a save alone: a paragraph stored before one was lowered is shown and opened in its editor as it is, and its next save is refused until it is short enough.

The markdown is CommonMark with GitHub's strikethrough of two tildes, which the server renders with `{ strikethrough: true }`. The rich text editor (`RichTextInput` in `_components/UI/`, tiptap) starts from `contentMd` and says what is typed as markdown, made by `src/lib/markdown/editorMarkdown.ts`, which escapes text so that what is typed is stored as typed.

Markdown has no empty paragraph, so a blank line typed in the editor is not stored, and is gone after a reload, from the editor and from the page. The page shows no blank at the ends of a line, so one typed there is not stored either, but a no-break space is, and a blank at the ends of bold, italic or struck text is stored outside it. A paragraph imported as html has no `contentMd`: the editor starts from its sanitized `contentHtml` (`paragraphEditorContent`), and it is markdown from its first save. That html is why `CmsParagraph` sanitizes `contentHtml` again when it shows it.

**The editor gets no feature markdown cannot say**, such as underline, colours or tables, since the markdown is what is stored. A feature that markdown can say is added to both directions of `editorMarkdown.ts` and to the syntax the server renders.

## The editor of a paragraph

**The editor of a paragraph in edit mode** is `ParagraphEditor` from `Cms/CmsParagraph/DeclaredParagraphEditor.tsx`, a declared form that saves itself, mounted with `editMode` and the paragraph as it is read as its `fallback`, which `CmsParagraph` renders. Given `standing`, and then no paragraph to read, it stands outside edit mode too, for a page whose purpose is editing, and shows nothing to one the authorizer refuses, as the bio's on the user's settings page.

An owner gives `CmsParagraph` its client capability of the paragraph, bound with its implementation params and the authorizer data it needs, `<CmsParagraph cmsParagraph={paragraph} capability={ClientCapabilities.bind(ClientCapabilities.under(fooClientCapabilities, 'updateParagraph'), { ... })} />`, or with nothing bound when it takes neither, and nothing else, as `(careers)/career/about/page.tsx` gives `ClientCapabilities.under(careersTeamClientCapabilities, 'updateDepartmentParagraph')`. `SpecialCmsParagraph` reads the paragraph itself and takes no action: its owner gives it its client capability the same way, as `Section.tsx` does with the frontpage's `cmsParagraphs`.

## The editors of an image and a link

**The editors of a cms image and a link** are forms of the sub-contracts too, declared in `Cms/CmsImage/CmsImageSubmitter.tsx` and `Cms/CmsLink/CmsLinkEditor.tsx`, each shown in a pop-up opened from the pencil overlay drawn over the image or the link in edit mode. The link's is its form mounted with `editMode="overlay"`. The image's form stands deep in the picker of the pop-up, beside the collections it is picked from, so the picker is the image's `Form.Editable` with `overlay`, around which the picker is laid out. The special collections are read on the server: `CmsImage` mounts the picker through `CmsImageEditorServer`, which reads those the session may look through once in a render, behind a `Suspense`, and a page that mounts the picker itself mounts that too, as the revue's page for a year.

An owner gives `CmsImage` or `CmsLink` no action and no `allowed`, only its client capability of the entry, bound where its authorizer needs data, and gives `SpecialCmsImage` and `SpecialCmsLink`, which take no action, the same. See `(omegaweb)/(frontpage)/Section.tsx`.

An owner whose link leads out of the site alone gives its implementation of the link's update `externalOnly` from `cms/links/externalOnly.ts` as its `beforeRun`, as the job ads do for the apply link of an ad. The editor then shows what it refuses at the address.

An owner that acts on a press of its link, as the job ads count those of the apply link, implements `cmsLinkFollowContract` beside the update. Its `follow` does nothing itself, so what the owner does is the `afterRun` of its implementation. The owner gives `CmsLink` its client capability of it too, as the prop `follow`: it is called on a click and a middle click, and the link is followed without waiting for it.

## The editor of an article

**The editor of an article** is given the owner's client capabilities of every entry of the article's sub-contract, its sections' too, `ClientCapabilities.under(fooClientCapabilities, 'article')`, and its forms are declared in `Cms/Article/ArticleSubmitters.tsx`. The owner's page gives `Article` them bound, with the implementation params once, when the implementation takes them, and the authorizer data grouped as the capabilities are, the image authorizers' among them, which `articleAuthorizerData` beside it gives from what the owner's authorizer needs, as `articleAuthorizerData({ visibility })`, or `noImagePickedInArticle` alone where no authorizer needs other data, and no actions.

`Article` and `ArticleSection` are server components, which hand each part its client capability with `ClientCapabilities.under`, and the client component that shows a form sets it, as `Submitter.setCapability(UpdateArticleSubmitter, capability)` in `ArticleName.tsx`. Neither takes `allowed`: each part is shown in edit mode to those the authorizer of its entry lets in, by its form mounted with `editMode`, or by its `Form.Editable` where more than one form is shown, as the toolbar of a section is.

Every part of the article that saves is a form of its entry: the name, edited in place, each button of a section's toolbar, adding a section or a part, and removing a part, which asks on its button first. The order of the sections is an `order` field of a form that saves itself and puts the stored order back when a drag is refused, and it holds the sections with their forms.

An owner of a section outside any article gives `ArticleSection` its client capabilities of the section's sub-contract bound the same way, with `articleSectionAuthorizerData`, as the interest groups' `ClientCapabilities.under(interestGroupClientCapabilities, 'articleSection')`, whose forms are declared in `Cms/ArticleSection/ArticleSectionSubmitters.tsx`, and the article's capabilities hold the same under `sections`. Neither `Article` nor `ArticleSection` takes an action.
