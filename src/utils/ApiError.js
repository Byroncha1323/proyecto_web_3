/**
 * Error operacional controlado para respuestas HTTP consistentes en la API.
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} message
   * @param {string} [code]
   * @param {unknown} [details]
   */
  constructor(statusCode, message, code = 'API_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

module.exports = { ApiError };
