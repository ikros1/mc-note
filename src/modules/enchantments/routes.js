import { CATEGORIES, DATA_VERSION } from '../../data/enchantments.js';
import { HttpError, readJson, sendJson } from '../../lib/http.js';

export const enchantmentsModule = {
  id: 'enchantments',
  register({ router, repo }) {
    router.get('/api/enchantments', (req, res) => {
      sendJson(res, 200, {
        items: repo.list(),
        categories: CATEGORIES,
        dataVersion: DATA_VERSION,
      });
    });

    router.get('/api/summary', (req, res) => {
      sendJson(res, 200, repo.summary());
    });

    router.patch('/api/enchantments/:id', async (req, res, { params }) => {
      const payload = await readJson(req);

      if (
        payload === null ||
        typeof payload !== 'object' ||
        Array.isArray(payload) ||
        typeof payload.obtained !== 'boolean'
      ) {
        throw new HttpError(400, '请求体必须包含布尔值 obtained', 'INVALID_PAYLOAD');
      }

      const item = repo.setObtained(params.id, payload.obtained);

      if (!item) {
        throw new HttpError(404, '没有找到该附魔', 'ENCHANTMENT_NOT_FOUND');
      }

      sendJson(res, 200, item);
    });
  },
};
