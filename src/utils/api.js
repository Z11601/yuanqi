const API_BASE_URL = 'http://localhost:8081';

/**
 * Authenticated fetch wrapper.
 * Automatically handles 401 by clearing token and reloading to login page.
 */
export async function authFetch(url, options = {}) {
  const token = localStorage.getItem('token');

  const headers = {
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let fullUrl;
  if (url.startsWith('http')) {
    fullUrl = url;
  } else {
    // 使用相对路径，由Vite代理处理
    const apiPath = url.startsWith('/api') ? url : `/api${url.startsWith('/') ? url : `/${url}`}`;
    fullUrl = apiPath;
  }
  
  console.log('API Request:', {
    url: fullUrl,
    method: options.method || 'GET',
    headers: headers,
    body: options.body
  });
  
  const response = await fetch(fullUrl, { ...options, headers });
  
  console.log('API Response:', {
    status: response.status,
    statusText: response.statusText
  });

  // 不处理登录接口的 401，让登录组件自己处理
  if (response.status === 401 && !url.includes('/auth/login')) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload();
    // Return a never-resolving promise to prevent further processing
    return new Promise(() => {});
  }

  return response;
}

export { API_BASE_URL };