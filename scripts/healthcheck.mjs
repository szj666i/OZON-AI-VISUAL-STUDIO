const port = Number(process.env.PORT || 8790);
const host = process.env.HOST || '127.0.0.1';
const url = `http://${host}:${port}/api/v1/system/health`;

try {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(`HTTP ${res.status}`);
  console.log(JSON.stringify(data));
  process.exit(0);
} catch (err) {
  console.error(`健康检查失败：${err.message}`);
  process.exit(1);
}
