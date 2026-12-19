import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { christmasQuestions, finishQuiz, readQuiz } from './christmas-quiz';
import { utcDay } from './robot-simulator';

const first = utcDay(Date.UTC(2026, 11, 1));
const key = 'quiz.test';

beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => saved.get(name) ?? null,
    setItem: (name: string, value: string) => saved.set(name, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Optional Christmas quiz', () => {
  it('runs only from 1 to 25 December UTC inclusive, with no repeated question on adjacent days', () => {
    expect(christmasQuestions(first - 1)).toEqual([]);
    let previous: string[] = [];
    for (let i = 0; i < 25; i++) {
      const questions = christmasQuestions(first + i);
      const prompts = questions.map(q => q.prompt);
      expect(prompts.length).toBeGreaterThanOrEqual(5);
      expect(prompts.length).toBeLessThanOrEqual(10);
      expect(new Set(prompts).size).toBe(prompts.length);
      expect(prompts.some(prompt => previous.includes(prompt))).toBe(false);
      expect(questions.every(q => new Set(q.options).size === 3 && q.options[q.answer])).toBe(true);
      expect(christmasQuestions(first + i)).toEqual(questions);
      previous = prompts;
    }
    expect(christmasQuestions(first + 25)).toEqual([]);
    expect(christmasQuestions(utcDay(Date.UTC(2027, 0, 1)))).toEqual([]);
  });

  it.each([[0, 100], [0.9999999, 300]])('draws a bounded daily participation score once for random=%f', (draw, points) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(draw);
    const answers = christmasQuestions(first).map(q => q.answer);
    const result = finishQuiz(key, first, answers);
    expect(result).toEqual({ points, answers });
    expect(finishQuiz(key, first, answers.map(() => 0))).toEqual(result);
    expect(readQuiz(localStorage.getItem(key), answers.length)).toEqual(result);
    expect(random).toHaveBeenCalledTimes(1);
  });

  it('rejects partial submissions, invalid choices, out of season and corrupt scores', () => {
    expect(() => finishQuiz(key, first, [0])).toThrow();
    expect(() => finishQuiz(key, first + 25, [])).toThrow();
    const answers = christmasQuestions(first).map(() => 3);
    expect(() => finishQuiz(key, first, answers)).toThrow();
    expect(() => readQuiz(JSON.stringify({ answers: [1], points: 301 }), 1)).toThrow();
    expect(localStorage.getItem(key)).toBeNull();
  });
});
