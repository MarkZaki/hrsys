import axios from 'axios';
import { expect, describe, it } from 'vitest';

// Exercise the same /api proxy path used by the desktop web UI.
const API_BASE = process.env.API_BASE || `${process.env.WEB_BASE || 'http://127.0.0.1:5173'}/api`;

describe('desktop API connection', () => {
  it('reaches the backend health endpoint through the web proxy', async () => {
    const response = await axios.get(`${API_BASE}/health`);
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ status: 'ok' });
  });

  it('requires authentication for employee records', async () => {
    await expect(axios.get(`${API_BASE}/employees`)).rejects.toMatchObject({
      response: { status: 401 },
    });
  });

  it('requires authentication for attendance and payroll rules', async () => {
    await expect(axios.get(`${API_BASE}/rules`)).rejects.toMatchObject({
      response: { status: 401 },
    });
  });
});
