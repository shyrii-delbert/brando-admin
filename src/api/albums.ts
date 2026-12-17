import type {
  AlbumRes,
  GetAlbumDetailRes,
  GetAlbumsQuery,
  GetAlbumsRes,
  PostAlbumsReq,
  PutAlbumsReq,
} from '@/typings/albums';
import type { PostImagesRes } from '@/typings/images';
import type { Response } from '@/typings/response';
import type { User } from '@/typings/user';
import { isSuccessCode, request } from './request';

function assertOk<T>(res: Response<T>, fallbackMsg: string): T {
  if (!isSuccessCode(res.code)) {
    const msg =
      (res.data as { msg?: string } | undefined)?.msg || fallbackMsg;
    throw new Error(msg);
  }
  return res.data;
}

export async function getCurrentUser(): Promise<User | null> {
  const { data } = await request.get<Response<{ user: User | null }>>('/user');
  const payload = assertOk(data, '获取用户信息失败');
  return payload.user ?? null;
}

export async function logout(): Promise<void> {
  await request.post('/auth/logout');
}

export async function getAlbums(query: GetAlbumsQuery): Promise<GetAlbumsRes> {
  const { data } = await request.get<Response<GetAlbumsRes>>('/albums/', {
    params: query,
  });
  return assertOk(data, '加载相簿列表失败');
}

export async function getAlbumDetail(albumId: string): Promise<AlbumRes> {
  const { data } = await request.get<Response<GetAlbumDetailRes>>(
    `/albums/${encodeURIComponent(albumId)}`
  );
  const payload = assertOk(data, '加载相簿详情失败');
  return payload.album;
}

export async function createAlbum(payload: PostAlbumsReq): Promise<void> {
  const { data } = await request.post<Response<unknown>>('/albums/', payload);
  assertOk(data, '创建相簿失败');
}

export async function updateAlbum(
  albumId: string,
  payload: PutAlbumsReq
): Promise<void> {
  const { data } = await request.put<Response<unknown>>(
    `/albums/${encodeURIComponent(albumId)}`,
    payload
  );
  assertOk(data, '保存相簿失败');
}

export async function deleteAlbum(albumId: string): Promise<void> {
  const { data } = await request.delete<Response<unknown>>(
    `/albums/${encodeURIComponent(albumId)}`
  );
  assertOk(data, '删除相簿失败');
}

export async function uploadImage(
  file: File,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);

  const { data } = await request.post<Response<PostImagesRes>>(
    '/images/',
    formData,
    {
      signal,
      onUploadProgress: (evt) => {
        if (!onProgress) return;
        const ratio =
          typeof evt.progress === 'number'
            ? evt.progress
            : evt.total
              ? evt.loaded / evt.total
              : 0;
        onProgress(Math.min(100, Math.max(0, Math.round(ratio * 100))));
      },
    }
  );

  const payload = assertOk(data, '上传图片失败');
  return payload.imageId;
}
