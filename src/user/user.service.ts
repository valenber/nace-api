import { Injectable } from '@nestjs/common';
import { User, users } from './user.entity';

@Injectable()
export class UserService {
  async findOne(username: string): Promise<User | undefined> {
    return users.find((user) => user.username === username);
  }
}
