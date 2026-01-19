/**
 * Base application error class
 * 
 * All operational errors should extend this class.
 * Operational errors are expected errors (validation, auth, not found)
 * as opposed to programming errors (bugs).
 * 
 * @example
 * throw new AppError('Resource not available', 503);
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation error - for invalid input data
 * 
 * @example
 * throw new ValidationError('Email format is invalid');
 * throw new ValidationError('Validation failed', [{ field: 'email', message: 'Required' }]);
 */
class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = null) {
    super(message, 400, details);
    this.name = 'ValidationError';
  }
}

/**
 * Authentication error - for failed authentication
 * 
 * @example
 * throw new AuthenticationError('Invalid credentials');
 * throw new AuthenticationError(); // defaults to 'Unauthorized'
 */
class AuthenticationError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
    this.name = 'AuthenticationError';
  }
}

/**
 * Forbidden error - for unauthorized access to resources
 * 
 * @example
 * throw new ForbiddenError('Admin access required');
 */
class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

/**
 * Not found error - for missing resources
 * 
 * @example
 * throw new NotFoundError('User not found');
 */
class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

module.exports = {
  AppError,
  ValidationError,
  AuthenticationError,
  ForbiddenError,
  NotFoundError,
};
