import Anthropic from '@anthropic-ai/sdk';
import type { Provider, ReviewRequest, ReviewResponse } from '../types.ts';
/** Другий постачальник за тим самим інтерфейсом. Автор змін — Claude, тож незалежним рецензентом його не ставимо; адаптер потрібен для перевірки доступу й майбутнього виконавця. */
export function anthropic(client: Anthropic = new Anthropic({ maxRetries: 1 })): Provider {
  return {
    name: 'anthropic',
    async listModels() { const out: string[] = []; for await (const m of client.models.list()) out.push(m.id); return out.sort(); },
    async review(model: string, r: ReviewRequest): Promise<ReviewResponse> {
      // Запасну модель навмисно не вмикаємо: у журналі має бути саме та модель, яку затвердив власник.
      const res = await client.messages.stream({
        model, max_tokens: r.maxOutputTokens, system: r.system,
        output_config: { effort: 'high', format: { type: 'json_schema', schema: r.schema } },
        messages: [{ role: 'user', content: [
          ...r.images.flatMap((i) => [
            { type: 'text' as const, text: `Зображення: ${i.name}` },
            { type: 'image' as const, source: { type: 'base64' as const, media_type: i.mime, data: i.base64 } },
          ]),
          { type: 'text', text: r.text },
        ] }],
      }, { timeout: r.timeoutMs }).finalMessage();
      const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      let json: unknown = { error: `Відповідь не завершено: ${res.stop_reason}` };
      if (res.stop_reason === 'end_turn') try { json = JSON.parse(text); } catch { json = { error: 'Відповідь не є JSON' }; }
      const u = res.usage; return { json, model: res.model, inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), outputTokens: u.output_tokens };
    },
  };
}
