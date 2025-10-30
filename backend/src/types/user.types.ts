export interface User {
  id: number;
  username: string;
  email: string;
  password_hash: string;
}

export interface UserRegistrationDTO {
  username: string;
  email: string;
  password: string;
}

export interface UserLoginDTO {
  username: string;
  password: string;
}

export interface JWTPayload {
  userId: number;
  username: string;
}
