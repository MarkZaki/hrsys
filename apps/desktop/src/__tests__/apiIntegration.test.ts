import axios from 'axios';
import { expect, describe, it, beforeAll } from 'vitest';

// Direct backend URL (outside Vite proxy)
const API_BASE = process.env.API_BASE || 'http://localhost:3000/api/v1';

let token: string | null = null;

describe('Backend integration via desktop Axios wrapper', () => {
  // Register a fresh user (ignore if already exists)
  beforeAll(async () => {
    try {
      await axios.post(`${API_BASE}/auth/register`, {
        username: 'desktop_test_user',
        password: 'TestPass123!',
      });
    } catch (e: any) {
      // If user already exists, ignore 409 conflict
      if (e?.response?.status !== 409) throw e;
    }
  });

  it('logs in and receives a JWT', async () => {
    const res = await axios.post<{ token: string }>(
      `${API_BASE}/auth/login`,
      { username: 'desktop_test_user', password: 'TestPass123!' }
    );
    token = res.data.token;
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
  });

  it('calls a protected endpoint using the token', async () => {
    if (!token) throw new Error('Token not set');
    const res = await axios.get(`${API_BASE}/branches`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data)).toBe(true);
  });
});
