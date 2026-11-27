#!/usr/bin/env node
/**
 * Para o servidor do Nex-Frame no PC (atalho "Parar Nex-Frame").
 */
import http from 'node:http';

for (let port = 4317; port <= 4325; port += 1) {
  const stopped = await new Promise((resolve) => {
    const request = http.request(
      { host: '127.0.0.1', port, path: '/api/shutdown', method: 'POST', timeout: 900 },
      (response) => {
        response.resume();
        response.on('end', () => resolve(response.statusCode === 200));
      },
    );
    request.on('error', () => resolve(false));
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
    request.end();
  });
  if (stopped) {
    console.log(`Nex-Frame parado (porta ${port}).`);
    process.exit(0);
  }
}

console.log('Nex-Frame nao estava rodando.');
