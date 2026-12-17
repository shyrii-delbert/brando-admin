import { User } from '$typings/user';
import { ApiUrl, baseUrl } from '$utils/env';
import { Api } from '$utils/request';
import { useEffect, useState } from 'react';

export const useUserInfo = () => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await Api.user.get();
        const userInfo = res.data;
        if (!userInfo.data.user) {
          throw new Error("Can't get user info");
        }
        setUser(userInfo.data.user);
      } catch (e) {
        console.error(e);
        const redirectTo = window.location.pathname + window.location.search;
        window.location.href = `${baseUrl}${ApiUrl.auth.login}?redirect_to=${encodeURIComponent(redirectTo)}`;
      }
    })();
  }, []);

  return user;
};
