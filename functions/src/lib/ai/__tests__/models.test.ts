// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';

const h = vi.hoisted(() => ({ generateObject: vi.fn(), generateText: vi.fn() }));

vi.mock('ai', () => ({ ...h, jsonSchema: (schema: unknown) => schema }));
vi.mock('@ai-sdk/anthropic', () => ({ anthropic: (id: string) => id }));
vi.mock('@ai-sdk/google', () => ({ createGoogleGenerativeAI: () => (id: string) => id }));

import { EFFORT, LIVE_FALLBACK, OPUS_MODEL, generateTextWithFallback, generateWithFallback } from '../models.js';

const schema = z.object({ title: z.string() });
const modelsAsked = (mock: typeof h.generateText) => mock.mock.calls.map(([options]) => options.model);

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('Claude calls', () => {
    it('ask Opus at the one effort level, keeping the caller’s own options', async () => {
        h.generateText.mockResolvedValue({ text: 'Hi', finishReason: 'stop' });
        await generateTextWithFallback({ prompt: 'Hello', providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } });
        expect(h.generateText).toHaveBeenCalledWith(expect.objectContaining({
            model: OPUS_MODEL,
            providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' }, effort: EFFORT } },
        }));
    });

    it('return a finished answer without asking the backup', async () => {
        const answer = { object: { title: 'A walk' }, finishReason: 'stop' };
        h.generateObject.mockResolvedValue(answer);
        await expect(generateWithFallback({ prompt: 'Name it', schema, fallbackModelId: LIVE_FALLBACK })).resolves.toBe(answer);
        expect(modelsAsked(h.generateObject)).toEqual([OPUS_MODEL]);
    });

    it('refuse a structured answer that ended without matching its schema, so the job retries', async () => {
        h.generateObject.mockResolvedValue({ object: { titel: 'A walk' }, finishReason: 'other' });
        await expect(generateWithFallback({ prompt: 'Name it', schema })).rejects.toThrow('did not finish');
        expect(modelsAsked(h.generateObject)).toEqual([OPUS_MODEL]);
    });

    it('ask the backup when a live reply is declined', async () => {
        h.generateText
            .mockResolvedValueOnce({ text: '', finishReason: 'content-filter' })
            .mockResolvedValueOnce({ text: 'I hear you.', finishReason: 'stop' });
        const { text } = await generateTextWithFallback({ prompt: 'Hello', fallbackModelId: LIVE_FALLBACK });
        expect(text).toBe('I hear you.');
        expect(modelsAsked(h.generateText)).toEqual([OPUS_MODEL, LIVE_FALLBACK]);
    });

    it('fail rather than return an empty reply when both models decline', async () => {
        h.generateText.mockResolvedValue({ text: '', finishReason: 'content-filter' });
        await expect(generateTextWithFallback({ prompt: 'Hello', fallbackModelId: LIVE_FALLBACK })).rejects.toThrow('did not finish');
    });
});
