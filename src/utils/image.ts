import type { AlbumPhotoRes, AlbumRes } from '@/typings/albums';
import type { ImageModel } from '@/typings/images';

const imagePriority = ['480p', '720p', '1080p', 'origin'] as const;
export type ImageQuality = (typeof imagePriority)[number];

export function getTargetImageUrl(
  qualityLevel: ImageQuality,
  imageModel: ImageModel
): string | undefined {
  if (qualityLevel === 'origin') {
    return imageModel.objectPath;
  }
  return imageModel.proxied?.[qualityLevel];
}

export function matchImageUrl(
  imageModel: ImageModel,
  qualityOrder: 'lower' | 'higher',
  preferLevel: ImageQuality
): string {
  let index = imagePriority.indexOf(preferLevel);
  while (index >= 0 && index < imagePriority.length) {
    const url = getTargetImageUrl(imagePriority[index], imageModel);
    if (url) {
      return url;
    }
    index += qualityOrder === 'lower' ? -1 : 1;
  }

  for (const level of imagePriority) {
    const url = getTargetImageUrl(level, imageModel);
    if (url) return url;
  }

  return imageModel.objectPath;
}

export function getAlbumCoverPhoto(album: AlbumRes): AlbumPhotoRes | null {
  if (!album.photos?.length) return null;
  return album.photos.find((photo) => photo.isPost) ?? album.photos[0];
}
