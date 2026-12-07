import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Connect, type Plugin } from 'vite';

const projectRoot = dirname(fileURLToPath(import.meta.url));
const logFilePath = resolve(projectRoot, 'logs', 'worldgen.log');

function worldgenLogFilePlugin(): Plugin {
  let writeQueue = Promise.resolve();
  const middleware: Connect.NextHandleFunction = (request, response, next) => {
    if (request.method === 'DELETE') {
      writeQueue = writeQueue
        .catch(() => undefined)
        .then(async () => {
          await mkdir(dirname(logFilePath), { recursive: true });
          await writeFile(logFilePath, '', 'utf8');
        });
      void writeQueue
        .then(() => {
          response.statusCode = 204;
          response.end();
        })
        .catch(next);
      return;
    }

    if (request.method !== 'POST') {
      next();
      return;
    }

    const chunks: Buffer[] = [];
    let contentLength = 0;
    let tooLarge = false;
    request.on('data', (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      contentLength += buffer.byteLength;
      if (contentLength > 1_000_000) {
        tooLarge = true;
        return;
      }
      chunks.push(buffer);
    });
    request.on('error', next);
    request.on('end', () => {
      if (tooLarge) {
        response.statusCode = 413;
        response.end('Log batch exceeds the 1 MB limit.');
        return;
      }
      void (async () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const records = JSON.parse(body) as unknown;
        if (!Array.isArray(records)) throw new TypeError('Log payload must be an array.');
        const lines = records
          .filter(
            (record): record is Record<string, unknown> => typeof record === 'object' && record !== null,
          )
          .map((record) => JSON.stringify(record))
          .join('\n');
        if (lines.length > 0) {
          writeQueue = writeQueue
            .catch(() => undefined)
            .then(async () => {
              await mkdir(dirname(logFilePath), { recursive: true });
              await appendFile(logFilePath, `${lines}\n`, 'utf8');
            });
          await writeQueue;
        }
        response.statusCode = 204;
        response.end();
      })().catch((error: unknown) => {
        response.statusCode = 400;
        response.end(error instanceof Error ? error.message : 'Could not write log records.');
      });
    });
  };

  return {
    name: 'worldgen-log-file',
    configureServer(server) {
      server.middlewares.use('/__worldgen/logs', middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/__worldgen/logs', middleware);
    },
  };
}

export default defineConfig({
  plugins: [worldgenLogFilePlugin()],
  server: { port: 5173 },
});
