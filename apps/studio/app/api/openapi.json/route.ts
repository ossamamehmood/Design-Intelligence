/** OpenAPI description of DI's HTTP API, for GPT actions and other tools that import OpenAPI. */
import { FORMATS, SITE } from '@/lib/remote';

export const dynamic = 'force-static';

export function GET() {
  const fmt = { type: 'string', enum: FORMATS.map((f) => f.id), description: 'What kind of design. Default: landing.' };
  return Response.json(
    {
      openapi: '3.1.0',
      info: { title: 'DESIGN INTELLIGENCE (DI)', version: '2.1.0', description: 'Design finished, on-brand visuals from a brief, on free AI models. Also available as a remote MCP server at /api/mcp.' },
      servers: [{ url: SITE }],
      paths: {
        '/api/v1/design': {
          post: {
            operationId: 'design',
            summary: 'Design something from a brief, or change a design',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      brief: { type: 'string', description: "What to design, in the user's own words." },
                      format: fmt,
                      brand_color: { type: 'string', description: '#RRGGBB' },
                      theme: { type: 'string', enum: ['auto', 'light', 'dark'] },
                      reference: { type: 'string', description: 'https:// link to a site to design in the style of' },
                      html: { type: 'string', description: 'To change a design: its HTML' },
                      instruction: { type: 'string', description: 'To change a design: what to change' },
                    },
                  },
                },
              },
            },
            responses: {
              '200': {
                description: 'The finished design',
                content: { 'application/json': { schema: { type: 'object', properties: { html: { type: 'string' }, format: { type: 'string' }, width: { type: 'integer' }, height: { type: ['integer', 'null'] }, model: { type: 'string' }, quality: { type: ['integer', 'null'] }, seconds: { type: 'integer' }, direction: { type: ['string', 'null'] }, studio_url: { type: 'string' } } } } },
              },
              '400': { description: 'Bad request' },
              '429': { description: "Today's free allowance is used up" },
              '503': { description: 'The free models are busy; try again in a minute' },
            },
          },
        },
      },
    },
    { headers: { 'access-control-allow-origin': '*' } }
  );
}
