import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { logRequest, logSecurity } from '../../logger/logger.config';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Internal server error';

    // Log rate limit violations to security log
    if (status === 429) {
      logSecurity.warn({
        event: 'rate_limit_exceeded',
        ip: request.ip,
        context: { endpoint: request.url, method: request.method },
      });
    }

    // Log all errors
    if (status >= 500) {
      logRequest.error({
        event: 'http_error',
        ip: request.ip,
        method: request.method,
        url: request.url,
        context: {
          status,
          message,
          error:
            exception instanceof Error
              ? { message: exception.message, stack: exception.stack }
              : exception,
        },
      });
    } else if (status >= 400) {
      logRequest.warn({
        event: 'http_client_error',
        ip: request.ip,
        method: request.method,
        url: request.url,
        context: { status, message },
      });
    }

    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
