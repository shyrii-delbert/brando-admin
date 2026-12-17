import type { ApiKeyItem, CreateApiKeyReq } from '@/typings/api-keys';
import type { Response } from '@/typings/response';
import { isSuccessCode, request } from './request';

function assertOk<T>(res: Response<T>, fallbackMsg: string): T {
  if (!isSuccessCode(res.code)) {
    const msg =
      (res.data as { msg?: string } | undefined)?.msg || fallbackMsg;
    throw new Error(msg);
  }
  return res.data;
}

export async function getApiKeys(): Promise<ApiKeyItem[]> {
  const { data } = await request.get<Response<{ api_keys: ApiKeyItem[] }>>(
    '/api-keys'
  );
  const payload = assertOk(data, '加载 API 密钥失败');
  return payload.api_keys ?? [];
}

export async function createApiKey(
  payload: CreateApiKeyReq
): Promise<ApiKeyItem> {
  const { data } = await request.post<Response<{ api_key: ApiKeyItem }>>(
    '/api-keys',
    payload
  );
  const body = assertOk(data, '创建 API 密钥失败');
  return body.api_key;
}

export async function revokeApiKey(id: string): Promise<void> {
  const { data } = await request.delete<Response<unknown>>(
    `/api-keys/${encodeURIComponent(id)}`
  );
  assertOk(data, '吊销 API 密钥失败');
}
