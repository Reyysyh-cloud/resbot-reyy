import axios from 'axios';
import { API_BASE_URL } from './apiClient.js';

const ENDPOINTS = {
  'YouTube': `${API_BASE_URL}/api/ytmp4?url=test`,
  'Remini': `${API_BASE_URL}/api/remini?url=test`,
};

export async function checkStatus() {
  const results = {};
  for (const [name, url] of Object.entries(ENDPOINTS)) {
    try {
      const start = Date.now();
      await axios.get(url, { timeout: 5000 });
      results[name] = { status: '✅ UP', latency: `${Date.now() - start}ms` };
    } catch (e) {
      results[name] = { status: '❌ DOWN', latency: '-' };
    }
  }
  return results;
}
