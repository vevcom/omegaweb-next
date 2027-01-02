# Special things

Special things are rows addressed by a fixed enum value and owned by one service: a special article, special paragraphs, cms images and links, a special image collection, a special notification channel, a special role of those who sign in to other services. The owner gets them from `implementSpecialArticle`, `implementSpecialCmsParagraphs`, `implementSpecialCmsImages`, `implementSpecialCmsLinks`, `implementSpecialCollection`, `implementSpecialOidcRole` and `implementSpecialNotificationChannel`, which also takes the owner's entry implementing `notificationChannelContract.readSpecial`, the authorizer of who may read the channel.

The `special` passed in is the ownership check, so the owner never writes one.

Those of the CMS paragraphs, images and links take the owner's implementation of their sub-contract, on a key of its contract, and its specials: `implementSpecialCmsImages(frontpageContract.cmsImages, { specials })`, where the contract holds `cmsImages: cmsImageContract.implement({ authorizers: { read, update } })`.

## A special image collection

`implementSpecialCollection` takes the owner's implementation of `specialCollectionContract`, the reads of its image panel, with its special, the extensions it takes and its config: `implementSpecialCollection(promoContract.imageCollection, { special, allowedExtensions, config })`, and gives them beside `internal.read`, `uploadImage` and `destroyImage`. Their authorizer is who may look through the collection, and so administrates it when an image of it is linked into a cms image, which `cms/images/auth.ts` reads through `specialImagePanelAuth` in `images/specialPanels/auth.ts`, so the owner keeps that authorizer in its `auth.ts`, as `promoAuth.imageCollection`.

On the frontend `useSpecialImagePanels` in `Image/ImagePanel/` decides each panel for the session and gives its read of a page of images, through the owner's capability. The collections themselves are read on the server, by `readSpecialCollections` in `Image/Collection/`, which gives those the session may look through: the page of the image collections reads them in its operation, and the editor of a cms image in `CmsImageEditorServer`.

## A special article

`implementSpecialArticle` takes the owner's implementation of `articleContract` and its special, `implementSpecialArticle(cabinArticleContract.article, { special: 'CABIN_PAGE' })`, and gives an operation on each key of the sub-contract beside `special` and `internal.read`. The owner hangs it on the key of its implementation and makes its own `read`, an entry of its contract with its authorizer, from `internal.read`, as `cabin/article/operations.ts` does. The revue's frontpage holds its read and its implementation of the article in a group, `mainRevueInfo`.

## A special role

`implementSpecialOidcRole` makes a role that the code declares, the row of `OidcRole` whose `special` is its name. It takes the entries `specialOidcRoleEntries` gives the owner's contract and the declaration of the role. Each role has a `read` of its own, which takes no params. On the site only its groups are chosen. What the declaration says, and who chooses the groups, is under [Special roles](../authentication.md#special-roles).

The read itself brings the description of the row in line with the code, so there is no `internal.generateFromConfig` and nothing for the seeder to do.

## What each returns

The name of a special one is the read's params, and its owner has no implementation params, so an authorizer of a special paragraph, image or link takes no data, except the image update's, which takes the linked image's collection, see [What a sub-resource requires of every owner](sub-operations.md#what-a-sub-resource-requires-of-every-owner).

Each returns `internal.read`, which reads the row without an authorizer and creates it when it is missing, beside the authorized `read` and updates. Where the row has a config, `internal.generateFromConfig` brings it in line with it, for the seeder.
