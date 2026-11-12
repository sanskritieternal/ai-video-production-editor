import type { CharacterAgeVariant, AngleMetadata } from '../types';

export function restoreAngleMetadata(metadata: AngleMetadata[] | undefined, urls: string[]): AngleMetadata[] | undefined {
  return metadata?.flatMap((angle, index) => urls[index] ? [{ ...angle, url: urls[index] }] : []);
}

export async function persistImageUrl(url: string): Promise<string> {
  if (!url.startsWith('blob:')) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not save a generated image.');
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('Generated asset did not contain image data.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  return `data:${blob.type};base64,${btoa(binary)}`;
}

export async function persistCharacterAgeVariants(variants: CharacterAgeVariant[]): Promise<CharacterAgeVariant[]> {
  return Promise.all(variants.map(async variant => {
    const imageUrl = variant.imageUrl ? await persistImageUrl(variant.imageUrl) : undefined;
    const versions = await Promise.all((variant.imageVersions || []).map(url =>
      url === variant.imageUrl ? Promise.resolve(imageUrl) : persistImageUrl(url).catch(() => undefined)));
    return {
      ...variant,
      ...(imageUrl ? { imageUrl } : {}),
      imageVersions: [...new Set([...versions.filter((url): url is string => Boolean(url)), ...(imageUrl ? [imageUrl] : [])])],
      isGenerating: false,
    };
  }));
}
