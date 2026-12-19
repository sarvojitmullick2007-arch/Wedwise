const API_BASE = '/api';

class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.error?.message || 'An error occurred',
      response.status,
      data.error?.code || 'API_ERROR',
      data.error?.details
    );
  }

  return data;
}

export const api = {
  async get(endpoint) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return handleResponse(response);
  },

  async post(endpoint, body) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    return handleResponse(response);
  },

  async put(endpoint, body) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    return handleResponse(response);
  },

  async patch(endpoint, body) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    return handleResponse(response);
  },

  async delete(endpoint) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return handleResponse(response);
  },
};

export const weddingApi = {
  list: () => api.get('/v1/weddings'),
  get: (weddingId) => api.get(`/v1/weddings/${weddingId}`),
  create: (data) => api.post('/v1/weddings', data),
  update: (weddingId, data) => api.patch(`/v1/weddings/${weddingId}`, data),
  delete: (weddingId) => api.delete(`/v1/weddings/${weddingId}`),
};

export const guestApi = {
  list: (weddingId, params = {}) => {
    const searchParams = new URLSearchParams();
    if (params.search) searchParams.set('search', params.search);
    if (params.rsvpStatus) searchParams.set('rsvpStatus', params.rsvpStatus);
    if (params.groupName) searchParams.set('groupName', params.groupName);
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.pageSize) searchParams.set('pageSize', params.pageSize.toString());
    const query = searchParams.toString();
    return api.get(`/v1/weddings/${weddingId}/guests${query ? `?${query}` : ''}`);
  },
  get: (weddingId, guestId) => api.get(`/v1/weddings/${weddingId}/guests/${guestId}`),
  create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/guests`, data),
  update: (weddingId, guestId, data) => api.patch(`/v1/weddings/${weddingId}/guests/${guestId}`, data),
  delete: (weddingId, guestId) => api.delete(`/v1/weddings/${weddingId}/guests/${guestId}`),
};

export const tableApi = {
  list: (weddingId) => api.get(`/v1/weddings/${weddingId}/tables`),
  get: (weddingId, tableId) => api.get(`/v1/weddings/${weddingId}/tables/${tableId}`),
  create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/tables`, data),
  update: (weddingId, tableId, data) => api.patch(`/v1/weddings/${weddingId}/tables/${tableId}`, data),
  delete: (weddingId, tableId) => api.delete(`/v1/weddings/${weddingId}/tables/${tableId}`),
};

export const dashboardApi = {
  getStats: (weddingId) => api.get(`/v1/weddings/${weddingId}/dashboard/stats`),
};

export const venueLayoutApi = {
  get: (weddingId) => api.get(`/v1/weddings/${weddingId}/venue-layout`),
  upsert: (weddingId, data) => api.put(`/v1/weddings/${weddingId}/venue-layout`, data),
  zones: {
    list: (weddingId) => api.get(`/v1/weddings/${weddingId}/venue-layout/zones`),
    create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/venue-layout/zones`, data),
    update: (weddingId, zoneId, data) => api.patch(`/v1/weddings/${weddingId}/venue-layout/zones/${zoneId}`, data),
    delete: (weddingId, zoneId) => api.delete(`/v1/weddings/${weddingId}/venue-layout/zones/${zoneId}`),
  },
  objects: {
    list: (weddingId) => api.get(`/v1/weddings/${weddingId}/venue-layout/objects`),
    create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/venue-layout/objects`, data),
    update: (weddingId, objectId, data) => api.patch(`/v1/weddings/${weddingId}/venue-layout/objects/${objectId}`, data),
    delete: (weddingId, objectId) => api.delete(`/v1/weddings/${weddingId}/venue-layout/objects/${objectId}`),
  },
  routes: {
    list: (weddingId) => api.get(`/v1/weddings/${weddingId}/venue-layout/accessible-routes`),
    create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/venue-layout/accessible-routes`, data),
    update: (weddingId, routeId, data) => api.patch(`/v1/weddings/${weddingId}/venue-layout/accessible-routes/${routeId}`, data),
    delete: (weddingId, routeId) => api.delete(`/v1/weddings/${weddingId}/venue-layout/accessible-routes/${routeId}`),
  },
  table: {
    place: (weddingId, tableId, data) => api.patch(`/v1/weddings/${weddingId}/venue-layout/tables/${tableId}/layout`, data),
    remove: (weddingId, tableId) => api.delete(`/v1/weddings/${weddingId}/venue-layout/tables/${tableId}/layout`),
  },
  validation: {
    get: (weddingId) => api.get(`/v1/weddings/${weddingId}/venue-layout/validation`),
  },
};

export const healthApi = {
  check: () => api.get('/health'),
};

export const relationshipGroupApi = {
  list: (weddingId) => api.get(`/v1/weddings/${weddingId}/relationship-groups`),
  create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/relationship-groups`, data),
  update: (weddingId, groupId, data) => api.patch(`/v1/weddings/${weddingId}/relationship-groups/${groupId}`, data),
  delete: (weddingId, groupId) => api.delete(`/v1/weddings/${weddingId}/relationship-groups/${groupId}`),
};

export const seatingConstraintApi = {
  list: (weddingId) => api.get(`/v1/weddings/${weddingId}/seating-constraints`),
  create: (weddingId, data) => api.post(`/v1/weddings/${weddingId}/seating-constraints`, data),
  update: (weddingId, constraintId, data) => api.patch(`/v1/weddings/${weddingId}/seating-constraints/${constraintId}`, data),
  delete: (weddingId, constraintId) => api.delete(`/v1/weddings/${weddingId}/seating-constraints/${constraintId}`),
  validate: (weddingId) => api.get(`/v1/weddings/${weddingId}/seating-constraints/validation`),
};

export const seatingOptimizationApi = {
  optimize: (weddingId, data = { includePending: false }) =>
    api.post(`/v1/weddings/${weddingId}/seating/optimize`, data),
  getRun: (weddingId, runId) =>
    api.get(`/v1/weddings/${weddingId}/seating/optimization-runs/${runId}`),
  applyRun: (weddingId, runId) =>
    api.post(`/v1/weddings/${weddingId}/seating/optimization-runs/${runId}/apply`, {}),
};

export const autoSetupApi = {
  analyze: (weddingId, data = {}) =>
    api.post(`/v1/weddings/${weddingId}/auto-setup/analyze`, data),
  generate: (weddingId, data = {}) =>
    api.post(`/v1/weddings/${weddingId}/auto-setup/generate`, data),
  apply: (weddingId, draft) =>
    api.post(`/v1/weddings/${weddingId}/auto-setup/apply`, { draft }),
};

export { ApiError };