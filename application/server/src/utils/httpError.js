class HttpError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

function badRequest(message, details) {
  return new HttpError(400, message, details);
}

function notFound(message = 'Record not found.') {
  return new HttpError(404, message);
}

function conflict(message, details) {
  return new HttpError(409, message, details);
}

function forbidden(message = 'Forbidden.') {
  return new HttpError(403, message);
}

function payloadTooLarge(message = 'File exceeds the 20 MB maximum size.') {
  return new HttpError(413, message);
}

module.exports = {
  HttpError,
  badRequest,
  notFound,
  conflict,
  forbidden,
  payloadTooLarge,
};
