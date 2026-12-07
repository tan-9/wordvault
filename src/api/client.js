export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

async function request(path, options) {
  const response = await fetch(`${BACKEND_URL}${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = typeof body?.error === "string" && body.error.trim();
    const error = new Error(
      message || `Request failed (HTTP ${response.status}).`,
    );
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function apiGet(path, token) {
  return request(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

export function apiPost(path, body, token) {
  return request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });
}
