import { existsSync } from 'node:fs';

// Imported first, so that .env is read before any other module looks at process.env.
if (existsSync('.env')) process.loadEnvFile('.env');
