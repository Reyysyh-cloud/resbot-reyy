import net from 'net';

function isPterodactyl() {
  return Boolean(
    process.env.P_SERVER_UUID || process.env.P_SERVER_LOCATION || process.env.SERVER_PORT,
  );
}

function toPort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
}

function resolvePort(dashboardConfig = {}) {
  if (isPterodactyl()) {
    const port = toPort(process.env.SERVER_PORT);
    if (!port) {
      return {
        port: null,
        host: '0.0.0.0',
        panel: true,
        reason: 'server panel tidak punya allocation port (SERVER_PORT kosong)',
      };
    }
    return { port, host: '0.0.0.0', panel: true };
  }

  const port = toPort(process.env.DASHBOARD_PORT) || toPort(dashboardConfig.port) || 3000;
  const host = process.env.DASHBOARD_HOST || dashboardConfig.host || '127.0.0.1';
  return { port, host, panel: false };
}

function isPortFree(port, host) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => tester.close(() => resolve(true)));
    tester.listen(port, host);
  });
}

export { isPterodactyl, resolvePort, isPortFree };
