import { createApp } from './app.js';
import { readConfig } from './config.js';

const config = readConfig();
const app = createApp({
  dbPath: config.dbPath,
  publicDir: config.publicDir,
});

const displayHost = config.host === '0.0.0.0' || config.host === '::' ? '127.0.0.1' : config.host;
const url = `http://${displayHost}:${config.port}`;

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) {
    process.exit(1);
  }

  shuttingDown = true;
  console.log(`\n[mc-note] 收到 ${signal}，正在关闭数据库…`);

  const forceExit = setTimeout(() => {
    console.error('[mc-note] 关闭超时，强制退出。');
    process.exit(1);
  }, 5_000);
  forceExit.unref();

  try {
    await app.close();
    clearTimeout(forceExit);
    console.log('[mc-note] 已安全停止。');
    process.exit(0);
  } catch (error) {
    console.error('[mc-note] 关闭失败', error);
    process.exit(1);
  }
}

app.server.once('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[mc-note] 端口 ${config.port} 已被占用，请设置 PORT 后重试。`);
  } else {
    console.error('[mc-note] 服务启动失败', error);
  }

  await app.close().catch(() => {});
  process.exitCode = 1;
});

app.server.listen(config.port, config.host, () => {
  console.log('');
  console.log('  ┌─ 附魔手账 · MC Enchantment Ledger');
  console.log(`  ├─ Web   ${url}`);
  console.log(`  ├─ Data  ${config.dbPath}`);
  console.log(`  └─ Node  ${process.versions.node}`);
  console.log('');
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
