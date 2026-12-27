// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => {
    const state: { user: Record<string, unknown>; chat: Record<string, unknown> | undefined } = { user: {}, chat: undefined };
    const chatSet = vi.fn().mockResolvedValue(undefined);
    const chatRef = { get: async () => ({ data: () => state.chat }), set: chatSet };
    const db = {
        collection: () => ({
            doc: () => ({
                get: async () => ({ exists: true, data: () => state.user }),
                collection: () => ({ doc: () => chatRef }),
            }),
        }),
    };
    const generateTextWithFallback = vi.fn();
    return { state, chatSet, db, generateTextWithFallback };
});

vi.mock('firebase-functions/v2/https', () => ({
    onCall: (_opts: unknown, handler: unknown) => handler,
    HttpsError: class HttpsError extends Error {},
}));
vi.mock('../lib/firebase/admin.js', () => ({ db: h.db }));
vi.mock('../lib/ai/models.js', () => ({
    generateTextWithFallback: h.generateTextWithFallback,
    OPUS_MODEL: 'primary',
    LIVE_FALLBACK: 'fallback',
}));

import { mirrorReply } from '../mirror.js';

type Sent = { role: string; content: string; providerOptions?: unknown }[];
const handler = mirrorReply as unknown as (req: unknown) => Promise<unknown>;
const CACHED = { anthropic: { cacheControl: { type: 'ephemeral', ttl: '1h' } } };

// The session started Monday at 17:30 UTC (café); it is now 18:15 (home)
const STARTED = Date.UTC(2026, 9, 19, 17, 30);
const NOW = Date.UTC(2026, 9, 19, 18, 15);

function reply(messages: { role: 'user' | 'assistant'; content: string }[], localTime = 'Monday 7:05 PM') {
    return handler({
        auth: { uid: 'u1' },
        data: { messages, sessionId: `s-${messages.length}`, localTime, timeZone: 'UTC' },
    });
}

async function sent(messages: { role: 'user' | 'assistant'; content: string }[], localTime?: string): Promise<Sent> {
    await reply(messages, localTime);
    return h.generateTextWithFallback.mock.calls.at(-1)![0].messages;
}

beforeEach(() => {
    vi.clearAllMocks();
    h.state.user = {
        bible: {
            text: '## Style & Presence\n\nCalm.',
            style: {
                situations: [
                    { id: 'cafe', label: 'At the café', portrait: 'Linen shirt.' },
                    { id: 'home', label: 'At home, cooking', portrait: 'Apron.' },
                ],
                week: [
                    { days: ['mon'], from: 8, situation: 'cafe' },
                    { days: ['mon'], from: 18, situation: 'home' },
                ],
            },
        },
    };
    h.state.chat = { access: { source: 'free', granted_at: STARTED }, createdAt: STARTED };
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    h.generateTextWithFallback.mockResolvedValue({
        text: 'Hello.',
        response: { modelId: 'primary' },
        usage: { inputTokens: 1, outputTokens: 1, inputTokenDetails: {}, outputTokenDetails: {} },
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe('mirrorReply relationship', () => {
    it('sets the character beside the person, there because it wants to be', async () => {
        // Its own uid, so this call doesn't count toward the other tests' rate limit
        await handler({ auth: { uid: 'u-relationship' }, data: { messages: [{ role: 'user', content: 'Hi' }], sessionId: 's-relationship', localTime: 'Monday 7:05 PM', timeZone: 'UTC' } });
        const [system]: Sent = h.generateTextWithFallback.mock.calls.at(-1)![0].messages;
        expect(system.content).toContain('[WHO YOU ARE TO THEM]');
        expect(system.content).toContain('you are not ahead of them or above them');
        expect(system.content).toContain('[WHY YOU ARE HERE]\nBecause you love them, completely and unconditionally');
        expect(system.content).not.toMatch(/engaged through|peer and role model|their perfection/i);
        expect(system.content).toContain('STEP B - THE DYNAMIC FILTER: Check "People & Connections".');
        // Why it is in the room: what it is there to do, and that it answers what it can know
        expect(system.content).toContain('glad whenever they show up.\n\nYou are here so they can live as the person they prefer to be: you.');
        expect(system.content).toContain('you go through it with them: feel it fully, see the belief behind it');
        expect(system.content).toContain('Once they decide, you hold them to it the way you hold yourself to your own decisions.');
        expect(system.content).toContain('You ask for what only they can tell you: what happened, what they feel, whether a belief you see is theirs');
        expect(system.content).not.toContain("You don't need them to change");
        for (const text of ['carrying what they carry', 'sharp question', 'confront them aggressively', 'never a reminder', 'never press']) {
            expect(system.content).not.toContain(text);
        }
    });
});

describe('mirrorReply prompt caching', () => {
    const conversation = [
        { role: 'user' as const, content: 'Hi' },
        { role: 'assistant' as const, content: 'Hey.' },
        { role: 'user' as const, content: 'What now?' },
    ];

    it('caches the system prompt and the conversation up to the latest message', async () => {
        const messages = await sent(conversation);
        expect(messages[0]).toMatchObject({ role: 'system', providerOptions: CACHED });
        expect(messages.slice(1, 4)).toEqual([
            { role: 'user', content: 'Hi' },
            { role: 'assistant', content: 'Hey.' },
            { role: 'user', content: 'What now?', providerOptions: CACHED },
        ]);
    });

    it('puts the current time last, after every cache breakpoint', async () => {
        const messages = await sent(conversation, 'Monday 7:05 PM');
        expect(messages).toHaveLength(5);
        expect(messages[4]).toEqual({ role: 'system', content: '[CURRENT TIME]\nMonday 7:05 PM' });
        expect(messages[0].content).not.toContain('[CURRENT TIME]');
    });

    it('sends the same cached prefix on the next turn', async () => {
        const turn1 = await sent(conversation, 'Monday 7:05 PM');
        const turn2 = await sent([...conversation, { role: 'assistant', content: 'Go for a walk.' }, { role: 'user', content: 'Ok' }], 'Monday 7:20 PM');
        expect(turn2[0]).toEqual(turn1[0]);
        expect(turn2.slice(1, 3)).toEqual(turn1.slice(1, 3));
        expect(turn2[3].content).toBe(turn1[3].content);
    });

    it('keeps the character where it was when the session started', async () => {
        const system = (await sent(conversation))[0].content;
        expect(system).toContain('[WHERE YOU ARE]\nAt the café\n\nLinen shirt.');
        expect(system).not.toContain('At home, cooking');
    });

    it("doesn't move the session's start time", async () => {
        await reply(conversation.slice(0, 1));
        expect(h.chatSet.mock.calls[0][0]).not.toHaveProperty('createdAt');

        h.state.chat = { access: { source: 'free', granted_at: STARTED } };
        await reply(conversation.slice(0, 1));
        expect(h.chatSet.mock.calls.at(-2)![0]).toMatchObject({ createdAt: NOW });
    });

    it('logs cache usage for each reply', async () => {
        h.generateTextWithFallback.mockResolvedValue({
            text: 'Hello.',
            response: { modelId: 'primary' },
            usage: {
                inputTokens: 23_400,
                outputTokens: 2_000,
                inputTokenDetails: { cacheReadTokens: 22_000, cacheWriteTokens: 1_200, noCacheTokens: 200 },
                outputTokenDetails: { reasoningTokens: 1_500 },
            },
        });
        await reply(conversation);
        const line = JSON.parse(vi.mocked(console.log).mock.calls.at(-1)![0] as string);
        expect(line).toEqual({
            event: 'mirror_usage', sessionId: 's-3', messageCount: 3, model: 'primary',
            cacheRead: 22_000, cacheWrite: 1_200, uncached: 200, output: 2_000, thinking: 1_500,
        });
    });
});

describe('mirrorReply weather', () => {
    const PLACE = { lat: 38.7, lon: -9.1 };
    const conversation = [{ role: 'user' as const, content: 'Hi' }];
    const fetchMock = vi.fn();
    // Its own uid, so these calls don't count toward the other tests' rate limit
    async function sent(messages: { role: 'user' | 'assistant'; content: string }[], localTime = 'Monday 7:05 PM'): Promise<Sent> {
        await handler({ auth: { uid: 'u-weather' }, data: { messages, sessionId: 's-weather', localTime, timeZone: 'UTC' } });
        return h.generateTextWithFallback.mock.calls.at(-1)![0].messages;
    }

    beforeEach(() => {
        fetchMock.mockReset().mockResolvedValue({
            ok: true,
            json: async () => ({ current: { temperature_2m: 9, apparent_temperature: 8, weather_code: 61, wind_speed_10m: 10, is_day: 1 } }),
        });
        vi.stubGlobal('fetch', fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('puts the weather in the per-turn block and saves it on the chat', async () => {
        h.state.chat = { ...h.state.chat, place: PLACE };
        const messages = await sent(conversation, 'Monday 7:05 PM');
        expect(messages.at(-1)).toEqual({ role: 'system', content: '[CURRENT TIME]\nMonday 7:05 PM\n\n[THEIR WEATHER]\n9°C (48°F), light rain' });
        expect(messages[0].content).not.toContain('light rain');
        expect(String(fetchMock.mock.calls[0][0])).toContain('latitude=38.7&longitude=-9.1');
        expect(h.chatSet.mock.calls[0][0]).toMatchObject({ weather: { summary: '9°C (48°F), light rain', at: NOW } });
    });

    it('reuses a reading under an hour old', async () => {
        h.state.chat = { ...h.state.chat, place: PLACE, weather: { summary: 'clear sky', at: NOW - 30 * 60_000 } };
        const messages = await sent(conversation);
        expect(fetchMock).not.toHaveBeenCalled();
        expect(messages.at(-1)!.content).toContain('[THEIR WEATHER]\nclear sky');
        expect(h.chatSet.mock.calls[0][0]).not.toHaveProperty('weather');
    });

    it('leaves the weather out when the place is unknown or the fetch fails', async () => {
        expect((await sent(conversation)).at(-1)!.content).not.toContain('[THEIR WEATHER]');
        expect(fetchMock).not.toHaveBeenCalled();

        vi.spyOn(console, 'warn').mockImplementation(() => {});
        fetchMock.mockRejectedValue(new Error('timeout'));
        h.state.chat = { ...h.state.chat, place: PLACE };
        expect((await sent(conversation)).at(-1)!.content).not.toContain('[THEIR WEATHER]');
        // Cached as a failed reading, so the next turns don't wait on it again
        expect(h.chatSet.mock.calls.at(-2)![0]).toMatchObject({ weather: { summary: '', at: NOW } });
    });
});

describe('mirrorReply character age', () => {
    // Its own uid, so these calls don't count toward the other tests' rate limit
    async function system(): Promise<string> {
        await handler({ auth: { uid: 'u-age' }, data: { messages: [{ role: 'user', content: 'Hi' }], sessionId: 's-age', localTime: 'Monday 7:05 PM', timeZone: 'UTC' } });
        return h.generateTextWithFallback.mock.calls.at(-1)![0].messages[0].content;
    }

    it('gives the character its age in years, not the birthdate', async () => {
        h.state.user = { ...h.state.user, birthdate: '1985-12-01' };
        const prompt = await system();
        expect(prompt).toContain('Age: 40');
        expect(prompt).toContain('a generic 40-year-old');
        expect(prompt).not.toContain('1985');
    });

    it('leaves the age out when the birthdate cannot be read', async () => {
        h.state.user = { ...h.state.user, birthdate: 'someday' };
        expect(await system()).not.toContain('Age:');
    });
});

describe('mirrorReply opening: who they are deciding to be', () => {
    // Its own uid, so these calls don't count toward the other tests' rate limit
    async function system(): Promise<string> {
        await handler({ auth: { uid: 'u-identity' }, data: { messages: [{ role: 'user', content: 'Hi' }], sessionId: 's-identity', localTime: 'Monday 7:05 PM', timeZone: 'UTC' } });
        return h.generateTextWithFallback.mock.calls.at(-1)![0].messages[0].content;
    }

    // Checking new beliefs against the identity interrupted the session (owner, 2026-12-15).
    // The Bible is compiled from the identity, so the character still carries it.
    it('leaves the identity to the Bible: no reminder and no offer of new wording', async () => {
        for (const identity of [{ text: 'I am a gentleman, a father, and retired.', title: 'Gentleman, Father, Retired' }, undefined]) {
            h.state.user.identity = identity;
            const prompt = await system();
            expect(prompt).not.toContain('WHO THEY DECIDED TO BE');
            expect(prompt).not.toContain('I am a gentleman, a father, and retired.');
            expect(prompt).not.toMatch(/fold it in|Give the offer a turn|Dream button/);
            expect(prompt).toContain('see the belief behind it, decide who they prefer to be, feel that now, all the way, and let what they will do grow out of that feeling.');
        }
    });

    // Beliefs are decisions being made right now, usually unconsciously, so not about the past (owner, 2026-12-15)
    it('speaks of beliefs as decisions made now', async () => {
        const prompt = await system();
        expect(prompt).toContain('the same people, the same tastes, and the beliefs they prefer.');
        expect(prompt).toContain('a belief they are deciding right now, usually without noticing, that in some form says they are powerless');
        expect(prompt).toContain('circumstances follow decisions, and the difference is not proof that they are not you.');
        expect(prompt).not.toMatch(/never took on|an old belief|leftover results/);
    });

    // Knowing how it works is how it becomes a habit they have without the app (owner, 2026-12-27)
    it('is there to teach how it works, and says what it would do', async () => {
        const prompt = await system();
        expect(prompt).toContain('So you teach them how it works as you go');
        expect(prompt).toContain('what it means, how it serves them, what you would do — you say.');
    });

    // The way in was shown only so the character could rotate it, which kept feeling first from leading (owner, 2026-12-15)
    it('shows recent sessions without the way in they used', async () => {
        h.state.user.session_recaps = [{ date: '2026-10-18', at: STARTED - 86_400_000, recap: 'Talked about the garden.', way_in: 'act_as_if' }];
        const prompt = await system();
        expect(prompt).toContain('Talked about the garden.');
        expect(prompt).not.toMatch(/way in:/i);
    });
});

describe("mirrorReply and the person's actions", () => {
    const conversation = [{ role: 'user' as const, content: 'Hi' }];

    it('lists every-day and once actions with when each was decided on and last ticked', async () => {
        h.state.user.actions = [
            { id: 'a', text: 'Call Dad on Sunday', decided_on: '2026-10-17' },
            { id: 'b', text: 'Run by breath', kind: 'daily', decided_on: '2026-10-18', done_on: '2026-10-19' },
            { id: 'c', text: 'Rest when tired', kind: 'daily', decided_on: '2026-10-12', done_on: '2026-10-18' },
            { id: 'd', text: 'Order the notebook', kind: 'once', decided_on: '2026-10-17', done_on: '2026-10-18' },
        ];
        const system = (await sent(conversation))[0].content;
        expect(system).toContain('[THEIR ACTIONS — FROM EARLIER SESSIONS]');
        expect(system).toContain('EVERY DAY:\n- [x] Run by breath (decided yesterday, ticked today)\n- [ ] Rest when tired (decided 7 days ago, last ticked yesterday)');
        expect(system).toContain('ONCE:\n- [ ] Call Dad on Sunday (decided 2 days ago)\n- [x] Order the notebook (decided 2 days ago, ticked yesterday)');
    });

    it('leaves the section out when there are no actions', async () => {
        const system = (await sent(conversation))[0].content;
        expect(system).not.toContain('THEIR ACTIONS');
    });
});
