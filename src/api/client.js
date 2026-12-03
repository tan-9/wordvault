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

export function apiGet(path) {
  return request(path);
}

export function apiPost(path, body) {
  return request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
