import { auth } from './auth.js';

class ClassifyService {
  async classify(text, language) {
    const start = performance.now();

    const result = await auth.fetch('/internal/classify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    });

    const latency = Math.round(performance.now() - start);

    return { ...result, latency };
  }
}

export const classify = new ClassifyService();
