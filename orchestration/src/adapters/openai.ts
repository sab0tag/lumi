import OpenAI from 'openai';
import type { Provider, ReviewRequest, ReviewResponse } from '../types.ts';
/** Ключ SDK бере з OPENAI_API_KEY. store: false — відповідь не зберігається в OpenAI для подальшого перегляду. */
export function openai(client: OpenAI = new OpenAI({ maxRetries: 1 })): Provider {
  return {
    name: 'openai',
    async listModels() { const out: string[] = []; for await (const m of client.models.list()) out.push(m.id); return out.sort(); },
    async review(model: string, r: ReviewRequest): Promise<ReviewResponse> {
      const res = await client.responses.create({
        model, store: false, instructions: r.system, max_output_tokens: r.maxOutputTokens,
        input: [{ role: 'user', content: [
          { type: 'input_text', text: r.text },
          ...r.images.flatMap((i) => [
            { type: 'input_text' as const, text: `Зображення: ${i.name}` },
            { type: 'input_image' as const, detail: 'high' as const, image_url: `data:${i.mime};base64,${i.base64}` },
          ]),
        ] }],
        text: { format: { type: 'json_schema', name: 'lumi_review', strict: true, schema: r.schema } },
      }, { timeout: r.timeoutMs });
      const usage = { model: res.model, inputTokens: res.usage?.input_tokens ?? 0, outputTokens: res.usage?.output_tokens ?? 0 };
      return { json: res.status === 'completed' ? parse(res.output_text) : { error: `Відповідь не завершено: ${res.status}, ${res.incomplete_details?.reason ?? 'без причини'}` }, ...usage };
    },
  };
}
const parse = (t: string): unknown => { try { return JSON.parse(t); } catch { return { error: 'Відповідь не є JSON' }; } };
