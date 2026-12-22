/**
 * What the authorizer of a cms image is given before an image is picked, which then decides whether the user may edit
 * the cms image at all. The server gives it the collection of the image linked.
 */
export const noImagePicked = { linkedImageCollection: null }

/** That for each cms image of an article whose authorizers need no other data. */
export const noImagePickedInArticle = { coverImage: noImagePicked, sections: { cmsImage: noImagePicked } }
