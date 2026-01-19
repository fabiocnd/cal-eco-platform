const errorMiddleware = require('../error.middleware');
const {
  AppError,
  ValidationError,
  AuthenticationError,
  ForbiddenError,
  NotFoundError,
} = require('../../utils/errors');

// Mock logger to prevent console spam during tests
jest.mock('../../utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

const logger = require('../../utils/logger');

describe('Error Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    // Reset mocks before each test
    jest.clearAllMocks();

    // Mock request object
    req = {
      path: '/api/test',
      method: 'POST',
      ip: '127.0.0.1',
    };

    // Mock response object
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    // Mock next function
    next = jest.fn();
  });

  describe('Custom Error Classes', () => {
    test('handles ValidationError with 400 status', () => {
      const error = new ValidationError('Invalid email format');
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 400,
        message: 'Invalid email format',
      });
      expect(logger.warn).toHaveBeenCalled();
    });

    test('handles ValidationError with details', () => {
      const details = [
        { field: 'email', message: 'Required' },
        { field: 'password', message: 'Too short' },
      ];
      const error = new ValidationError('Validation failed', details);
      
      errorMiddleware(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 400,
        message: 'Validation failed',
        data: details,
      });
    });

    test('handles AuthenticationError with 401 status', () => {
      const error = new AuthenticationError('Invalid credentials');
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 401,
        message: 'Invalid credentials',
      });
    });

    test('handles AuthenticationError with default message', () => {
      const error = new AuthenticationError();
      
      errorMiddleware(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unauthorized',
        })
      );
    });

    test('handles ForbiddenError with 403 status', () => {
      const error = new ForbiddenError('Admin access required');
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 403,
        message: 'Admin access required',
      });
    });

    test('handles NotFoundError with 404 status', () => {
      const error = new NotFoundError('User not found');
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 404,
        message: 'User not found',
      });
    });

    test('handles custom AppError with specific status code', () => {
      const error = new AppError('Service unavailable', 503);
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 503,
        message: 'Service unavailable',
      });
    });
  });

  describe('JWT Errors', () => {
    test('handles JsonWebTokenError with 401 status', () => {
      const error = new Error('jwt malformed');
      error.name = 'JsonWebTokenError';
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 401,
        message: 'Invalid authentication token',
      });
    });

    test('handles TokenExpiredError with 401 status', () => {
      const error = new Error('jwt expired');
      error.name = 'TokenExpiredError';
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 401,
        message: 'Authentication token expired',
      });
    });
  });

  describe('Generic Errors', () => {
    test('handles generic Error with 500 status', () => {
      const error = new Error('Database connection failed');
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(logger.error).toHaveBeenCalled();
    });

    test('handles error with custom status property', () => {
      const error = new Error('Conflict');
      error.status = 409;
      
      errorMiddleware(error, req, res, next);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 409,
          message: 'Conflict',
        })
      );
    });

    test('handles error with data property (backward compatible)', () => {
      const error = new Error('Bad request');
      error.status = 400;
      error.data = { field: 'email' };
      
      errorMiddleware(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 400,
        message: 'Bad request',
        data: { field: 'email' },
      });
    });
  });

  describe('Production Behavior', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    test('masks 500 error messages in production', () => {
      process.env.NODE_ENV = 'production';
      const error = new Error('Database password is wrong');
      
      errorMiddleware(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 500,
        message: 'Internal server error', // masked
      });
    });

    test('does not mask operational errors in production', () => {
      process.env.NODE_ENV = 'production';
      const error = new ValidationError('Invalid input');
      
      errorMiddleware(error, req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        success: false,
        status: 400,
        message: 'Invalid input', // not masked
      });
    });

    test('includes stack trace in development', () => {
      process.env.NODE_ENV = 'development';
      const error = new Error('Test error');
      
      errorMiddleware(error, req, res, next);

      const logCall = logger.error.mock.calls[0][1];
      expect(logCall).toHaveProperty('stack');
    });

    test('excludes stack trace in production', () => {
      process.env.NODE_ENV = 'production';
      const error = new Error('Test error');
      
      errorMiddleware(error, req, res, next);

      const logCall = logger.error.mock.calls[0][1];
      expect(logCall).not.toHaveProperty('stack');
    });
  });

  describe('Logging', () => {
    test('logs error with request context', () => {
      req.user_id = 123;
      const error = new Error('Test error');
      
      errorMiddleware(error, req, res, next);

      expect(logger.error).toHaveBeenCalledWith(
        'Server error',
        expect.objectContaining({
          path: '/api/test',
          method: 'POST',
          ip: '127.0.0.1',
          userId: 123,
        })
      );
    });

    test('logs with address if user_id not available', () => {
      req.address = '0x1234...';
      const error = new Error('Test error');
      
      errorMiddleware(error, req, res, next);

      const logCall = logger.error.mock.calls[0][1];
      expect(logCall.userId).toBe('0x1234...');
    });

    test('logs as anonymous if no user info', () => {
      const error = new Error('Test error');
      
      errorMiddleware(error, req, res, next);

      const logCall = logger.error.mock.calls[0][1];
      expect(logCall.userId).toBe('anonymous');
    });

    test('uses warn for 4xx errors', () => {
      const error = new ValidationError('Bad input');
      
      errorMiddleware(error, req, res, next);

      expect(logger.warn).toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
    });

    test('uses error for 5xx errors', () => {
      const error = new Error('Server failed');
      
      errorMiddleware(error, req, res, next);

      expect(logger.error).toHaveBeenCalled();
      expect(logger.warn).not.toHaveBeenCalled();
    });
  });

  describe('Response Format (Backward Compatibility)', () => {
    test('maintains exact response structure', () => {
      const error = new ValidationError('Test');
      
      errorMiddleware(error, req, res, next);

      const response = res.json.mock.calls[0][0];
      expect(response).toEqual({
        success: false,
        status: expect.any(Number),
        message: expect.any(String),
      });
    });

    test('includes data field when details present', () => {
      const error = new ValidationError('Test', { field: 'email' });
      
      errorMiddleware(error, req, res, next);

      const response = res.json.mock.calls[0][0];
      expect(response).toHaveProperty('data');
      expect(response.data).toEqual({ field: 'email' });
    });

    test('omits data field when no details', () => {
      const error = new NotFoundError('Not found');
      
      errorMiddleware(error, req, res, next);

      const response = res.json.mock.calls[0][0];
      expect(response).not.toHaveProperty('data');
    });
  });
});
