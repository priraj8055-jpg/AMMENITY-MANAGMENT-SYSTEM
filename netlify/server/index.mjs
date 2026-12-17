import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createServer } = require('../../server.js');

const app = createServer();

export default app.server;
