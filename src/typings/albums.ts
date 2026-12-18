import type { ImageModel } from './images';
import type { PhotoModel } from './photos';

export interface AlbumModel {
  id?: string;
  date: string;
  mainArea: string;
  subArea: string;
  unifiedCaption?: boolean;
  captionTitle?: string;
  captionDescription?: string;
}

export interface PhotoParam extends Omit<PhotoModel, 'id'> {
  imageId: string;
}

export interface PostAlbumsReq extends Omit<AlbumModel, 'id'> {
  photos: PhotoParam[];
}

export interface PutAlbumsReq extends Omit<AlbumModel, 'id'> {
  photos: PhotoParam[];
}

export type AlbumPhotoRes = PhotoModel & {
  image: ImageModel;
};

export type AlbumRes = AlbumModel & {
  id: string;
  photos: AlbumPhotoRes[];
};

export interface GetAlbumsQuery {
  query?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
}

export interface GetAlbumsRes {
  albums: AlbumRes[];
  total: number;
}

export interface GetAlbumDetailRes {
  album: AlbumRes;
}
