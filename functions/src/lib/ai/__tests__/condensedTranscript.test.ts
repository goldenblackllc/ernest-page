// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';

const generateWithFallback = vi.hoisted(() => vi.fn(async () => ({ object: {} })));
vi.mock('../models.js', () => ({ generateWithFallback, OPUS_MODEL: 'opus' }));

import { generateCondensedTranscript } from '../condensedTranscript.js';

async function promptFor(options?: { rewrite: boolean }): Promise<string> {
    await generateCondensedTranscript('user: hi', options);
    return (generateWithFallback.mock.calls.at(-1) as unknown as [{ prompt: string }])[0].prompt;
}

describe('generateCondensedTranscript', () => {
    // The person decides what they will do; the character only offers (owner, 2026-12-27)
    it('counts a session as finished when the person chose their actions', async () => {
        for (const prompt of [await promptFor(), await promptFor({ rewrite: false })]) {
            expect(prompt).toContain('(b) The user chose SPECIFIC PHYSICAL ACTIONS to take, their own ideas or ones the Ideal Self offered');
            expect(prompt).not.toMatch(/assign/i);
        }
    });

    it('shows a belief as a thumbnail in its most positive form', async () => {
        const good = (await promptFor()).match(/- insight:[\s\S]*?Good: (.*)/)?.[1];
        expect(good).toContain('"I enjoy my life"');
        expect(good).not.toMatch(/enough|safe|allowed/i);
    });

    it('leaves the rewrite out for a private post', async () => {
        expect(await promptFor()).toContain('STEP 2: REWRITE THE CONVERSATION');
        expect(await promptFor({ rewrite: false })).toContain('STEP 2: NO REWRITE');
    });
});
