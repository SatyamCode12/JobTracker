const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { securityHeaders, localhostCors, csrfProtection } = require('./middleware/security');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { buildApiRouter } = require('./routes');

function createApp(ctx) {
  const { envConfig } = ctx;
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(localhostCors(envConfig.port));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: false, limit: '5mb' }));
  app.use(csrfProtection);

  app.use('/api', buildApiRouter(ctx));
  app.use('/api/*', notFoundHandler);

  // Serve built React frontend in production / standalone mode
  const distDir = envConfig.clientDistDir;
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).send(
        '<h1>My Job Manager API is running</h1><p>Build the frontend with <code>npm run build</code> or start Vite dev server.</p>'
      );
    });
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
