import { serve, file } from 'bun';
import { join } from 'node:path';

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;
if (isNaN(PORT) || PORT <= 0 || PORT > 65535) {
  throw new Error(`Invalid PORT: ${process.env.PORT}. Must be a number between 1 and 65535.`);
}
const BUILD_DIR = './dist';

console.log(`Starting server on port ${PORT}...`);

serve({
  port: PORT,
  async fetch(req) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);

    try {
      const url = new URL(req.url);
      let path = url.pathname;

      // Default to index.html
      if (path === '/' || path === '') {
        path = '/index.html';
      }

      // Try finding the file in build dir
      const filePath = join(BUILD_DIR, path);
      const fileRef = file(filePath);

      // If file exists, return it
      if (await fileRef.exists()) {
        return new Response(fileRef);
      }

      // SPA Fallback: If it's not a file request (no extension), serve index.html
      if (!path.includes('.')) {
        return new Response(file(join(BUILD_DIR, 'index.html')));
      }

      return new Response('Not Found', { status: 404 });
    } catch (error) {
      console.error('Server error:', error);
      return new Response('Internal Server Error', { status: 500 });
    }
  }
});
