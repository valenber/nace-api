import { Injectable } from '@nestjs/common';
import { User, users } from './user.entity';

@Injectable()
export class UserService {
  findOne(username: string): User | undefined {
    return users.find((user) => user.username === username);
  }
}
