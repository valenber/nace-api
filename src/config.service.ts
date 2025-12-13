import { Injectable } from '@nestjs/common';
import { config, env } from './config';

@Injectable()
export class ConfigService {
  readonly server = config.server;
  readonly database = config.database;
  readonly redis = config.redis;
  readonly auth = config.auth;
  readonly throttle = config.throttle;
  readonly email = config.email;

  get<K extends keyof typeof env>(key: K): (typeof env)[K] {
    return env[key];
  }
}
