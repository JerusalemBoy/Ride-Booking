import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import express, { Router } from 'express';
import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { env } from '@navuka/config';
import { registry } from './route.ts';

extendZodWithOpenApi(z);

export function openApiDocument() {
  const reg = new OpenAPIRegistry();
  reg.registerComponent('securitySchemes', 'bearer', { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' });
  const failure = (description: string) => ({ description, content: { 'application/json': { schema: z.object({ error: z.object({ code: z.string(), message: z.string(), details: z.any().optional() }) }) } } });
  for (const r of registry) {
    const access = r.auth === null ? 'Public.' : r.auth === 'any' ? 'Any signed-in user.' : `Signed-in ${r.auth}${r.permission ? ` with \`${r.permission}\`` : ''}.`;
    reg.registerPath({
      method: r.method, path: `/v1${r.path.replace(/:(\w+)/g, '{$1}')}`, tags: [r.tag], summary: r.summary,
      description: [r.description, access].filter(Boolean).join('\n\n'),
      ...(r.auth === null ? {} : { security: [{ bearer: [] }] }),
      request: {
        ...(r.params ? { params: r.params } : {}), ...(r.query ? { query: r.query } : {}),
        ...(r.body ? { body: { required: true, content: r.upload
          ? { 'multipart/form-data': { schema: (r.body as z.ZodObject).extend({ [r.upload]: z.string().openapi({ format: 'binary' }) }) } }
          : { 'application/json': { schema: r.body } } } } : {}),
      },
      responses: {
        [r.status ?? 200]: { description: 'Success', content: { 'application/json': { schema: z.object({ data: z.any(), meta: z.object({ page: z.number(), per_page: z.number(), total: z.number() }).optional() }) } } },
        ...(r.auth === null ? {} : { 401: failure('Not signed in'), 403: failure('Not allowed') }),
        ...(r.params ? { 404: failure('Not found') } : {}),
        ...(r.method === 'get' ? {} : { 409: failure('Not possible in the current state') }),
        ...(r.body || r.query || r.params ? { 422: failure('Validation failed') } : {}),
        429: failure('Too many requests'),
      },
    });
  }
  return new OpenApiGeneratorV31(reg.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'Navuka API', version: '0.1.0', description: 'Ride booking, matching, tracking, payments and administration. Money is in minor units, such as paise. Success returns `{data, meta?}` and failure returns `{error: {code, message, details?}}`.' },
    servers: [{ url: env.PUBLIC_API_URL }],
  });
}

export function docsRouter(): Router {
  const router = Router();
  const assets = dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json'));
  router.get('/openapi.json', (_req, res) => { res.json(openApiDocument()); });
  router.get('/docs/init.js', (_req, res) => { res.type('js').send("window.ui = SwaggerUIBundle({ url: '/openapi.json', dom_id: '#ui' });"); });
  router.get('/docs', (_req, res) => {
    res.type('html').send('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Navuka API</title><link rel="stylesheet" href="/docs/assets/swagger-ui.css"></head><body><div id="ui"></div><script src="/docs/assets/swagger-ui-bundle.js"></script><script src="/docs/init.js"></script></body></html>');
  });
  router.use('/docs/assets', express.static(assets, { index: false }));
  return router;
}
