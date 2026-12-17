export const appEnvironments = ['dev', 'staging', 'prod'] as const;

export type AppEnvironment = (typeof appEnvironments)[number];

type AppConfig = {
  API_END_POINT: string;
};

const appConfigMap: Record<AppEnvironment, AppConfig> = {
  dev: {
    API_END_POINT: 'https://brando-dev-api.delbertbeta.life',
  },
  staging: {
    API_END_POINT: '',
  },
  prod: {
    API_END_POINT: '',
  },
};

export const defaultAppEnvironment: AppEnvironment = 'prod';

export const getAppConfig = (appEnv: string = defaultAppEnvironment): AppConfig => {
  if (appEnv in appConfigMap) {
    return appConfigMap[appEnv as AppEnvironment];
  }

  throw new Error(
    `Unsupported APP_ENV "${appEnv}". Expected one of: ${appEnvironments.join(', ')}`,
  );
};
