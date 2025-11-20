export interface User {
  id: number;
  username: string;
  password: string;
}

// Hardcoded users for testing
export const users: User[] = [
  {
    id: 1,
    username: 'john',
    password: 'changeme',
  },
  {
    id: 2,
    username: 'maria',
    password: 'guess',
  },
];
