import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3000;

const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`🏦 Banking Transactions API listening on http://localhost:${PORT}`);
  console.log('   POST   /transactions');
  console.log('   GET    /transactions[?accountId=&type=&from=&to=]');
  console.log('   GET    /transactions/:id');
  console.log('   GET    /accounts/:accountId/balance');
  console.log('   GET    /accounts/:accountId/summary');
  console.log('   GET    /health');
});

// Shut down cleanly so `npm start` in a terminal exits on Ctrl-C without
// leaving the port bound.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`\nReceived ${signal}, shutting down.`);
    server.close(() => process.exit(0));
  });
}
