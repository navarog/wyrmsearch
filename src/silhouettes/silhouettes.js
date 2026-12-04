import ids from "../assets/silhouettes.json";

// The dragons that have a silhouette: the ids of public/silhouettes/<id>.webp.
// A dragon that is not listed draws no picture and so asks for no file.
// public/silhouettes/README.md says how the shapes were made.
const listed = new Set(ids);

export const silhouetteCount = ids.length;

export function hasSilhouette(cardId) {
  return listed.has(cardId);
}

export function silhouetteUrl(cardId) {
  return `${process.env.PUBLIC_URL}/silhouettes/${cardId}.webp`;
}
