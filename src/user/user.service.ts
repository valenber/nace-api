import { Injectable } from '@nestjs/common';
import { User } from './user.entity';

@Injectable()
export class UserService {
  // TODO: This will be replaced with database query after DatabaseModule is set up
  findOne(_email: string): Promise<User | undefined> {
    // Temporary: will be replaced with Drizzle query
    return Promise.resolve(undefined);
  }
}
