import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class AdminGuardMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const adminToken = req.headers['x-admin-token'];

    // Basic placeholder for security, to ensure the board isn't public in production.
    if (adminToken === 'super-secret-admin-token' || process.env.NODE_ENV !== 'production') {
      next();
    } else {
      res.status(403).json({ message: 'Forbidden: Invalid Admin Token' });
    }
  }
}
