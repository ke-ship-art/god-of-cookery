import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.COOKERY_PORT ?? 4173);
const url = `http://127.0.0.1:${port}/`;

async function probeGame() {
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(750) });
    const html = response.ok ? await response.text() : '';
    return html.includes('中华食神 · 舌尖商业帝国') && html.includes('src/app.mjs') ? 'ready' : 'occupied';
  } catch {
    return 'offline';
  }
}

async function launch() {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    throw new Error('需要 Node.js 22 或更新版本。');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('请设置有效的本地端口。');
  }

  const status = await probeGame();
  if (status === 'ready') return;
  const occupied = `端口 ${port} 已被其他服务占用。请关闭占用端口的程序后重试。`;
  if (status === 'occupied') throw new Error(occupied);

  const server = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
    env: { ...process.env, COOKERY_PORT: String(port) },
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('spawn', resolve);
  });
  server.unref();

  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const next = await probeGame();
    if (next === 'ready') return;
    if (next === 'occupied') throw new Error(occupied);
    await wait(150);
  }
  throw new Error(`游戏服务未能在端口 ${port} 启动。请检查端口是否被占用。`);
}

try {
  await launch();
} catch (error) {
  console.error('《中华食神》启动失败。'+error.message);
  process.exitCode = 1;
}
