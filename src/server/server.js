const express = require('express');
const path = require('path');
const { normalizeBasePath } = require('./base-path');
const { openDatabase } = require('./db/database');
const { registerPollRoutes } = require('./routes/polls');

const DIST_ROOT = path.resolve(__dirname, '../../dist');

const createApp = (database, { basePath = process.env.OUIMIIT_BASE_PATH } = {}) => {
    const app = express();
    const base = normalizeBasePath(basePath, 'OUIMIIT_BASE_PATH');
    const mount = base === '/' ? '/' : base.slice(0, -1);
    const router = express.Router();

    if (mount !== '/') {
        app.get(mount, (req, res, next) => {
            if (req.path.endsWith('/')) return next();
            // Resolve relative asset and API URLs beneath the mount, not beside it.
            return res.redirect(308, `${base}${req.url.slice(req.path.length)}`);
        });
    }

    router.use(express.json());
    registerPollRoutes(router, database);
    router.use(express.static(path.join(DIST_ROOT, 'frontend')));
    router.use(express.static(path.join(DIST_ROOT, 'public'), { index: false }));
    app.use(mount, router);
    app.use((error, req, res, next) => {
        if (error.type === 'entity.parse.failed') {
            return res.status(400).json({ error: 'JSON invalide' });
        }
        return next(error);
    });

    return app;
};

const startServer = (options = {}) => {
    const database = options.database ?? openDatabase();
    const app = options.app ?? createApp(database);
    const port = options.port ?? (Number(process.env.PORT) || 3000);
    const logger = options.logger ?? console;
    const processObject = options.processObject ?? process;
    let listenFailed = false;
    let databaseClosed = false;

    const closeDatabase = () => {
        if (databaseClosed) return;
        databaseClosed = true;
        database.close();
    };

    const handleListenError = (error) => {
        if (listenFailed) return;
        listenFailed = true;
        processObject.exitCode = 1;
        logger.error(`Failed to start server on port ${port}:`, error);
        try {
            closeDatabase();
        } catch (closeError) {
            logger.error('Failed to close the database after the listen error:', closeError);
        }
    };

    const server = app.listen(port, (error) => {
        if (error) {
            handleListenError(error);
            return;
        }
        if (!listenFailed) logger.log(`Server running on port ${port}`);
    });
    server.on('error', handleListenError);

    const shutdown = () => {
        server.close(closeDatabase);
    };
    processObject.once('SIGINT', shutdown);
    processObject.once('SIGTERM', shutdown);

    return { app, server, database };
};

if (require.main === module) startServer();

module.exports = { createApp, startServer };
