export function setupFetchInterceptor() {
  if ((window as any)._fetchIntercepted) return;
  (window as any)._fetchIntercepted = true;

  const originalFetch = window.fetch;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const token = localStorage.getItem("token");
    const headers = new Headers(init?.headers || {});

    let url = input;
    if (input instanceof Request) {
      url = input.url;
      input.headers.forEach((value, key) => {
        headers.set(key, value);
      });
    }

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const newInit: RequestInit = {
      ...init,
      headers,
    };

    const response = await originalFetch(url, newInit);

    if (response.status === 401) {
      // Don't clear token on login attempts
      if (!url.toString().includes('/api/login')) {
        localStorage.removeItem("token");
        window.dispatchEvent(new Event("auth-unauthorized"));
      }
    }

    return response;
  };
}
