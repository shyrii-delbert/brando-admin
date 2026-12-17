export interface ImageExif {
  manufacturer?: string;
  model?: string;
  dateTime?: string;
  exposureTime?: string;
  fNumber?: string;
  focalLength?: string;
  iso?: string;
  lens?: string;
  ev?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  [key: string]: unknown;
}

export interface ImageLivePhoto {
  videoPath: string;
  mime: 'video/mp4' | 'video/quicktime';
  presentationTimestampUs?: number;
}

export interface ImageModel {
  id: string;
  objectPath: string;
  sha256: string;
  proxied: {
    '480p'?: string;
    '720p'?: string;
    '1080p'?: string;
  };
  livePhoto?: ImageLivePhoto | null;
  exif?: ImageExif | null;
}

export interface PostImagesRes {
  imageId: string;
}
