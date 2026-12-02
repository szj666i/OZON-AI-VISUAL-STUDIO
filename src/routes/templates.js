import { addTemplateVersion, createTemplate, getTemplate, listTemplates } from '../services/templates.js';
import { badRequest } from '../lib/errors.js';

export function registerTemplateRoutes(router) {
  router.get('/api/v1/prompt-templates', async (ctx) => ({
    body: { items: await listTemplates(ctx.db) },
  }));

  router.get('/api/v1/prompt-templates/:id', async (ctx) => ({
    body: { template: await getTemplate(ctx.db, Number(ctx.params.id)) },
  }));

  router.post('/api/v1/prompt-templates', async (ctx) => {
    const b = ctx.body || {};
    if (!b.name || !b.text || !b.image_type) throw badRequest('名称、图片类型和模板正文必填');
    const template = await createTemplate(ctx.db, {
      name: b.name, imageType: b.image_type, generationMode: b.generation_mode,
      description: b.description, text: b.text, variables: b.variables || [],
    }, ctx.user.id);
    return { status: 201, body: { template } };
  });

  router.post('/api/v1/prompt-templates/:id/versions', async (ctx) => {
    const b = ctx.body || {};
    if (!b.text) throw badRequest('模板正文必填');
    const template = await addTemplateVersion(ctx.db, Number(ctx.params.id), {
      text: b.text, variables: b.variables || [],
    }, ctx.user.id);
    return { status: 201, body: { template } };
  });
}
