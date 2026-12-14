import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { sendError } from '../shared/response';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): any => {
  console.error('[Error Handler]:', err);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Lỗi máy chủ nội bộ';

  return sendError(res, message, statusCode, env.NODE_ENV === 'development' ? err.stack : undefined);
};
