# Images

An uploaded image is a row of the model `Image`, in one `ImageCollection`, with its files in [the store](store.md). The
service is `src/services/images/`.

An image is not a cms image. A `CmsImage` is a frame on a page that points to an image and can be pointed to another in
edit mode, see [CMS](cms.md).

## Showing an image

**Show an image with `Image` from `src/app/_components/Image/Image.tsx`, never with an `<img>` and an address of your
own.** Which file to show depends on the size, on what is made so far and on the type, and `Image` knows it:

```tsx
<Image image={image} width={200} />
```

- `image` is an `ExpandedImage`: read it with `include: expandedImageIncluder` from
  `src/services/images/subservice/constants.ts`, which brings its files along.
- `width` is the width it is shown at, in pixels. It decides which file is loaded.
- `sizes` is given when CSS shows the image wider than `width`, so that the browser loads a file that is sharp enough.
- The credit and the license of the image are drawn on it. `hideCredit` and `hideCopyRight` leave them out.

A component that needs the address alone, as `CommitteeLogo` does, takes it from `imageLib.sourceForResolution` in
`src/services/images/subservice/lib.ts`.

## What happens to an upload

1. The upload is checked: its type by what the file holds and not by its name, and that a photo can be read.
2. The original is stored, and the row is made with a small blurred picture, `placeholderDataUrl`, inside it. The upload
   is then done.
3. The `images` worker makes the smaller files, all AVIF, and lists them in `ProcessedImageFiles`. Until then `Image`
   shows the blurred picture.
4. The worker then makes one JPEG of the picture, listed in the same row, for the programs that take no AVIF, such as many
   that show a preview of a shared link. `imageLib.jpegOf` in `src/services/images/subservice/lib.ts` gives it for
   the picture of a shared link, see "What a link to a page is shared with" under
   [Pages](../frontend/calling-services.md#pages-serverpage).

The sizes are `imageSizes` in `src/services/images/subservice/constants.ts`. An image is never made larger, so a small one lacks
the large sizes, and only `TINY` is always there. The nearest size is shown in place of one that is missing.

The JPEG is made whatever the size of the original, as `jpegVariant` in the same file says. It is turned as the EXIF of a photo
says, which the AVIFs are not, a transparent picture is laid on a background, and it carries no metadata, so it does not
tell where a photo was taken.

**The worker looks for images that have no smaller files, and for those that lack only the JPEG**, and takes the first kind first,
so an upload does not wait for the JPEGs of older images. A size may be missing on purpose, so no other file is looked for. An
image that lacks only the JPEG gets that alone, and its AVIFs stay as they are.

An SVG is shown as it was uploaded at every size, so it has no smaller files and no blurred picture.

An image that fails is tried again a few times, and the last error is kept in its `processingError`. **An image that stays
blurred is one the worker has not made files of**: see that the `worker` container runs, and its log. See
[Background workers](workers.md).

How large a file, an upload and a picture may be, and how many images one upload may hold, is in the same `constants.ts`. When
you raise the limit of an upload, keep it below `maxRequestBodySize` in `next.config.ts`, or the request is cut off on its way.

## Collections

Who may do what with an image is decided by its collection. There are two kinds:

- **Dynamic collections** are made by users, and shown on `/image-collections`. `src/services/images/dynamic/` owns them. The regular
  level of the collection's [visibility](visibility.md) sees it, and its admin level edits it. `IMAGE_ADMIN` does both in
  every collection, and `IMAGE_CREATE` lets a user make one.
- **Special collections** belong to a service, such as the profile images to the users. There is one for each value of the
  enum `SpecialCollection`, and the service that owns it decides who may do what, by its own authorizers and not by a
  visibility.

A service that needs images of its own makes a special collection with `implementSpecialCollection`, as
`src/services/promo/promoImageCollection.ts` does, see [Special things](services/special-things.md#a-special-image-collection).
A new one also needs its value in the enum `SpecialCollection` in `src/prisma/schema/image.prisma`, with its
[migration](../database/migrations.md). Each is also listed in `specialPanels/auth.ts` and `specialPanels/operations.ts`, which
the compiler holds to the enum.

A cms image whose owner has a special collection may be held to it, as the photo of a product is: its page gives `CmsImage` an
`ownCollection`, the special and the form that uploads into it. The editor then offers that collection alone to those who may
look through it, and the upload to all who may edit the cms image, see
`src/app/(omegaweb)/shop/products/ProductImage.tsx`. This decides what the editor offers, not what the server takes, and an image
the cms image already has from another collection is shown as before.

**An image may be put in a cms image only by one who administrates its collection**, which
`src/services/cms/images/auth.ts` checks beside the right to edit the cms image.

## Uploading

The form of an upload takes its fields from `ImageUploadFields` in `src/app/_components/Image/`, so they have the names the
operation takes: `imageFile`, `imageAlt`, `imageName`, `imageCredit` and `imageLicenseId`. The alternative text is required.

Many images are uploaded at once with `uploadManyImages`, which saves all of them or none. All is checked before the first
file is stored, so a refused upload leaves nothing in the store. The message names the file it is about: one of the wrong
type, one that cannot be read, or one whose name is too short or too long to be the name of the image. The form sends the
images [in parts](../frontend/forms/saving.md#inparts), each part one such upload.

A collection says which types it takes with `allowedExtensions`, where it is made, such as
`src/services/groups/committees/committeeLogoCollection.ts`.

Deleting an image deletes the row alone, and the store removes its files later. A collection with an image in use as a flair,
a promo, the cover of an ombul or the logo of a committee is not deleted.

## Standard images

The images the site itself needs, such as the logo and the default profile image, are the values of the enum `StandardImage`.
Show one with `StandardImageServer` from `src/app/_components/Image/`, which is a server component. There is none for a client
component.

Their files are in `standard_store/`, and nobody edits them on the site: the seed brings them in line with the code on every
deploy, see [What a deploy runs](../database/migrations.md#what-a-deploy-runs).

To add one:

1. Put the file in `standard_store/` and add it to `standardStoreFiles` in `src/lib/standardStore/files.ts`, with its credit,
   its license and where it comes from.
2. Add the value to the enum in `src/prisma/schema/image.prisma`, with its [migration](../database/migrations.md).
3. Add its name and alternative text to `standardImageConfig` in `src/services/images/standard/constants.ts`, which
   does not compile without it.
