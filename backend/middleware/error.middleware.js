const logger = require('../utils/logger');
const { AppError } = require('../utils/errors');

/**
 * Central error handling middleware
 * 
 * Handles all errors consistently with:
 * - Structured logging for observability
 * - Production-safe error messages
 * - Proper HTTP status codes
 * - Backward-compatible response format
 * 
 * Must be registered as the last middleware in app.js
 */
function errorMiddleware(error, req, res, next) {
  // Default to 500 for unknown errors
  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';
  let details = error.details || error.data || null;

  // Handle known error types
  if (error.isOperational) {
    // AppError and subclasses - use as-is
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (error.name === 'JsonWebTokenError') {
    // JWT verification failed
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (error.name === 'TokenExpiredError') {
    // JWT expired
    statusCode = 401;
    message = 'Authentication token expired';
  } else if (error.name === 'ValidationError' && error.errors) {
    // Mongoose/Sequelize validation errors (if ORM is added later)
    statusCode = 400;
    message = 'Validation failed';
    details = error.errors;
  } else if (Array.isArray(error.array)) {
    // express-validator errors
    statusCode = 400;
    message = 'Validation failed';
    details = error.array();
  }

  // Log error with context
  const logData = {
    message: error.message,
    statusCode,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userId: req.user_id || req.address || 'anonymous',
  };

  // Include stack trace only in development
  if (process.env.NODE_ENV !== 'production') {
    logData.stack = error.stack;
  }

  // Log based on severity
  if (statusCode >= 500) {
    logger.error('Server error', logData);
  } else if (statusCode >= 400) {
    logger.warn('Client error', logData);
  }

  // Mask internal error messages in production
  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
    details = null;
  }

  // Send consistent response format (backward compatible)
  const response = {
    success: false,
    status: statusCode,
    message,
    ...(details && { data: details }),
  };

  res.status(statusCode).json(response);
}

module.exports = errorMiddleware;
