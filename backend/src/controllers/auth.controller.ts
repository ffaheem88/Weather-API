import { Request, Response } from 'express';
import { registerUser, loginUser } from '../services/auth.service';
import { UserRegistrationDTO, UserLoginDTO } from '../types/user.types';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    // Basic validation
    if (!username || !email || !password) {
      res.status(400).json({ error: 'Username, email, and password are required' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long' });
      return;
    }

    const userData: UserRegistrationDTO = { username, email, password };
    const user = await registerUser(userData);

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error: any) {
    console.error('[Auth] Registration error:', error);
    
    if (error.code === 'P2002') {
      res.status(409).json({ error: 'Username or email already exists' });
      return;
    }
    
    res.status(500).json({ error: 'Registration failed' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    // Basic validation
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const loginData: UserLoginDTO = { username, password };
    const result = await loginUser(loginData);

    res.status(200).json({
      message: 'Login successful',
      token: result.token,
      user: result.user,
    });
  } catch (error: any) {
    console.error('[Auth] Login error:', error);
    
    if (error.message === 'Invalid credentials') {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }
    
    res.status(500).json({ error: 'Login failed' });
  }
};
