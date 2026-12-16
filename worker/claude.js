// One Claude call for the outlook. No automatic retries: failures are handled by the caller
// (cooldown + last good outlook). Never logs or returns the API key or raw upstream errors.

import Anthropic from '@anthropic-ai/sdk';
import { MODEL, SYSTEM_PROMPT } from './outlook.js';

// Thinking counts towards max_tokens on Claude Haiku 5.5 (adaptive thinking is on by default),
// so leave room for it plus the JSON (~600 tokens) at low effort.
const MAX_TOKENS = 4000;
// ctx.waitUntil allows about 30 s after the response, so stay under it.
const TIMEOUT_MS = 25_000;

export class GenerationError extends Error {
  constructor(kind) {
    super(kind);
    this.name = 'GenerationError';
  }
}

export function makeGenerate(apiKey) {
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: TIMEOUT_MS });

  return async function generate(input, schema) {
    let res;
    try {
      res = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema },
        },
        messages: [{ role: 'user', content: JSON.stringify(input) }],
      });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) throw new GenerationError('rate_limited');
      if (err instanceof Anthropic.AuthenticationError) throw new GenerationError('auth');
      if (err instanceof Anthropic.BadRequestError) throw new GenerationError('bad_request');
      if (err instanceof Anthropic.APIConnectionError) throw new GenerationError('connection');
      if (err instanceof Anthropic.APIError) throw new GenerationError(`api_${err.status ?? 'error'}`);
      throw new GenerationError('unknown');
    }

    if (res.stop_reason === 'refusal') throw new GenerationError('refusal');
    if (res.stop_reason === 'max_tokens') throw new GenerationError('max_tokens');
    if (res.stop_reason !== 'end_turn') throw new GenerationError(`stop_${res.stop_reason}`);

    const text = res.content.find((b) => b.type === 'text')?.text;
    if (!text) throw new GenerationError('no_text');
    let output;
    try {
      output = JSON.parse(text);
    } catch {
      throw new GenerationError('bad_json');
    }
    const u = res.usage ?? {};
    return {
      output,
      usage: {
        input_tokens: u.input_tokens ?? null,
        output_tokens: u.output_tokens ?? null,
        cache_read_input_tokens: u.cache_read_input_tokens ?? null,
      },
    };
  };
}
