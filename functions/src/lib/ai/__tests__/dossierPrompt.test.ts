// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { buildDossierPrompt, DOSSIER_WORD_LIMIT } from '../dossierPrompt.js';

describe('buildDossierPrompt', () => {
    const prompt = buildDossierPrompt('═══ PROFILE ═══\nLives in Carlisle.', 'user: hi', '2026-12-15');

    // A backstory section gave the Mirror the past to explain beliefs with, such as "the boy in Albany" (owner, 2026-12-15)
    it("keeps the person's life as it is now, with no section for the past", () => {
        const template = prompt.slice(prompt.indexOf('REWRITE RULES:'));
        const sections = [...template.matchAll(/^═══ (.+) ═══$/gm)].map(m => m[1]);
        expect(sections).toEqual(['PROFILE', 'KEY PEOPLE', 'WANTS & DESIRES', 'IMPORTANT DATES', 'ROUTINES & HABITS', 'PREFERENCES & TASTES', 'RIGHT NOW']);
        expect(prompt).not.toContain('BACKSTORY');
        expect(prompt).toContain('Use ONLY the seven sections below');
        expect(prompt).toContain('Something finished is dropped. What it left that is still true today stays, written as a present fact in its section');
    });

    it('gives the sections budgets that add up to the word limit', () => {
        const budgets = [...prompt.matchAll(/^- [A-Z &]+: (\d+)$/gm)].map(m => Number(m[1]));
        expect(budgets).toHaveLength(7);
        expect(budgets.reduce((a, b) => a + b, 0)).toBe(DOSSIER_WORD_LIMIT);
    });

    // The Mirror's suggested "I am safe…" was kept as a "Daily statement" (beta, 2026-12-12)
    it('leaves who they decided to be to their identity', () => {
        expect(prompt).toContain('Who they decided to be, including any "I am" statement or affirmation from the session, belongs in their identity, which they write themselves, rather than in the dossier.');
    });
});
