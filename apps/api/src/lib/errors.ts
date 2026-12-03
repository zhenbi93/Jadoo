import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** An error with an HTTP status and an error code from docs/api.md. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export const notFound = (message = 'Not found.') => new HttpError(404, 'NOT_FOUND', message);

export const unknownEndpoint: RequestHandler = (_request, _response, next) => {
  next(notFound('This endpoint does not exist.'));
};

function validationDetails(error: ZodError) {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || '_';
    (details[field] ??= []).push(issue.message);
  }
  return details;
}

const clientErrors: Record<number, { code: string; message: string }> = {
  400: { code: 'VALIDATION_ERROR', message: 'The request is not valid.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'The request body encoding is not supported.' },
};

/** Sends every error in the `{ error: { code, message, details? } }` format. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message, ...(error.details && { details: error.details }) },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Some values are not valid.', details: validationDetails(error) },
    });
    return;
  }

  if (error?.type === 'entity.parse.failed') {
    response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'The request body is not valid JSON.' } });
    return;
  }

  // Other client errors raised by Express or body-parser: a body over the size limit,
  // an unsupported body encoding, or a malformed %-encoding in the URL.
  const status = error?.status ?? error?.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    response.status(status).json({ error: clientErrors[status] ?? clientErrors[400] });
    return;
  }

  console.error(error);
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } });
};
