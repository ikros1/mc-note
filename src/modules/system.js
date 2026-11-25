import { DATA_VERSION } from '../data/enchantments.js';
import { sendJson } from '../lib/http.js';

export const systemModule = {
  id: 'system',
  register({ router, db }) {
    const countStatement = db.prepare('SELECT COUNT(*) AS count FROM enchantments');

    router.get('/api/health', (req, res) => {
      const { count } = countStatement.get();

      sendJson(res, 200, {
        status: 'ok',
        database: 'sqlite',
        enchantments: count,
        dataVersion: DATA_VERSION,
      });
    });
  },
};
