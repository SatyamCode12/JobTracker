const CSRF_HEADER = { 'X-JobManager-Request': '1' };

class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, options = {}) {
  const { method = 'GET', body, params, isFormData = false } = options;
  const url = `/api${path}${buildQuery(params)}`;

  const headers = {
    ...(method !== 'GET' && method !== 'HEAD' ? CSRF_HEADER : {}),
  };

  let finalBody;
  if (body !== undefined) {
    if (isFormData) {
      finalBody = body;
    } else {
      headers['Content-Type'] = 'application/json';
      finalBody = JSON.stringify(body);
    }
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: finalBody });
  } catch {
    throw new ApiError('Unable to reach the local server. Please ensure it is running.', 0);
  }

  if (!res.ok) {
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    throw new ApiError(
      payload?.error || `Request failed (${res.status})`,
      res.status,
      payload?.details
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res.text();
}

export const api = {
  // Dashboard
  getDashboard: (params) => request('/dashboard', { params }),

  // Applications
  listApplications: (params) => request('/applications', { params }),
  getApplication: (id) => request(`/applications/${id}`),
  getApplicationDropdown: () => request('/applications/dropdown'),
  checkDuplicates: (params) => request('/applications/duplicates', { params }),
  createApplication: (body) => request('/applications', { method: 'POST', body }),
  updateApplication: (id, body) => request(`/applications/${id}`, { method: 'PUT', body }),
  changeApplicationStage: (id, stage) =>
    request(`/applications/${id}/stage`, { method: 'PATCH', body: { stage } }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
  uploadAttachment: (id, formData) =>
    request(`/applications/${id}/attachments`, { method: 'POST', body: formData, isFormData: true }),
  removeAttachment: (id, attachmentId) =>
    request(`/applications/${id}/attachments/${attachmentId}`, { method: 'DELETE' }),

  // Job types
  listJobTypes: () => request('/job-types'),
  createJobType: (name) => request('/job-types', { method: 'POST', body: { name } }),
  renameJobType: (id, name) => request(`/job-types/${id}`, { method: 'PUT', body: { name } }),
  deleteJobType: (id) => request(`/job-types/${id}`, { method: 'DELETE' }),

  // Wishlist
  listWishlist: (params) => request('/wishlist', { params }),
  createWishlist: (body) => request('/wishlist', { method: 'POST', body }),
  updateWishlist: (id, body) => request(`/wishlist/${id}`, { method: 'PUT', body }),
  deleteWishlist: (id) => request(`/wishlist/${id}`, { method: 'DELETE' }),

  // Resumes
  listResumes: (params) => request('/resumes', { params }),
  getResume: (id) => request(`/resumes/${id}`),
  uploadResume: (formData) => request('/resumes', { method: 'POST', body: formData, isFormData: true }),
  updateResume: (id, body) => request(`/resumes/${id}`, { method: 'PUT', body }),
  deleteResume: (id) => request(`/resumes/${id}`, { method: 'DELETE' }),

  // Follow-ups & calendar
  listFollowUps: (params) => request('/follow-ups', { params }),
  suggestFollowUpDate: (baseDate) => request('/follow-ups/suggest-date', { params: { baseDate } }),
  getCalendarMonth: (year, month) => request('/follow-ups/calendar', { params: { year, month } }),
  createFollowUp: (body) => request('/follow-ups', { method: 'POST', body }),
  updateFollowUp: (id, body) => request(`/follow-ups/${id}`, { method: 'PUT', body }),
  completeFollowUp: (id, notes) =>
    request(`/follow-ups/${id}/complete`, { method: 'POST', body: notes !== undefined ? { notes } : {} }),
  rescheduleFollowUp: (id, scheduledDate, notes) =>
    request(`/follow-ups/${id}/reschedule`, { method: 'POST', body: { scheduledDate, notes } }),
  deleteFollowUp: (id) => request(`/follow-ups/${id}`, { method: 'DELETE' }),

  // Offers
  listOffers: (params) => request('/offers', { params }),
  createOffer: (formData) => request('/offers', { method: 'POST', body: formData, isFormData: true }),
  updateOffer: (id, formData) => request(`/offers/${id}`, { method: 'PUT', body: formData, isFormData: true }),
  deleteOffer: (id) => request(`/offers/${id}`, { method: 'DELETE' }),

  // Rejections
  listRejections: (params) => request('/rejections', { params }),
  createRejection: (body) => request('/rejections', { method: 'POST', body }),
  updateRejection: (id, body) => request(`/rejections/${id}`, { method: 'PUT', body }),
  deleteRejection: (id) => request(`/rejections/${id}`, { method: 'DELETE' }),

  // Communications
  createCommunication: (formData) =>
    request('/communications', { method: 'POST', body: formData, isFormData: true }),
  deleteCommunication: (id) => request(`/communications/${id}`, { method: 'DELETE' }),

  // Notifications
  listNotifications: (params) => request('/notifications', { params }),
  runNotificationCheck: (forceSummary = false) =>
    request('/notifications/check', { method: 'POST', body: { forceSummary } }),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'POST' }),

  // Trash
  listTrash: () => request('/trash'),
  restoreTrashItem: (id) => request(`/trash/${id}/restore`, { method: 'POST' }),
  permanentlyDeleteTrashItem: (id) => request(`/trash/${id}`, { method: 'DELETE' }),

  // Settings & System
  getSettings: () => request('/settings'),
  updateSettings: (body) => request('/settings', { method: 'PUT', body }),
  checkIntegrity: () => request('/system/integrity'),

  // Backups & Exports
  listBackups: () => request('/backups'),
  createBackup: (body) => request('/backups', { method: 'POST', body: body || {} }),

  // Direct URLs for opening/downloading local files and exports
  fileOpenUrl: (fileId) => `/api/files/${fileId}/open`,
  fileDownloadUrl: (fileId) => `/api/files/${fileId}/download`,
  backupDownloadUrl: (filename) => `/api/backups/${encodeURIComponent(filename)}/download`,
  jsonExportUrl: () => '/api/exports/json',
  csvExportUrl: (collection) => `/api/exports/csv/${encodeURIComponent(collection)}`,
  filesExportUrl: () => '/api/exports/files',
};

export { ApiError };
