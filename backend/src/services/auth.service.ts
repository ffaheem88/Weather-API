import prisma from '../config/database';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { UserRegistrationDTO, UserLoginDTO, JWTPayload } from '../types/user.types';

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-in-production';
const JWT_EXPIRATION = '24h';

export const registerUser = async (data: UserRegistrationDTO) => {
  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
  
  return await prisma.user.create({
    data: {
      username: data.username,
      email: data.email,
      password_hash: passwordHash,
    },
  });
};

export const loginUser = async (data: UserLoginDTO) => {
  const user = await prisma.user.findUnique({
    where: { username: data.username },
  });

  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isPasswordValid = await bcrypt.compare(data.password, user.password_hash);
  
  if (!isPasswordValid) {
    throw new Error('Invalid credentials');
  }

  const payload: JWTPayload = {
    userId: user.id,
    username: user.username,
  };

  const token = generateToken(payload);

  return { user: { id: user.id, username: user.username, email: user.email }, token };
};

export const generateToken = (payload: JWTPayload): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRATION });
};

export const verifyToken = (token: string): JWTPayload => {
  return jwt.verify(token, JWT_SECRET) as JWTPayload;
};
