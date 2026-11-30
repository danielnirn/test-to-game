import { buildGameHtml } from '../src/lib/gameTemplate';
import { Attempt, isWeak, parseAnswers, summarize } from '../src/lib/report';

function attempt(answers: Attempt['answers']): Attempt {
  return { id: String(Math.random()), playerName: 'נועה', score: 0, total: answers.length, answers, createdAt: '2026-11-30T10:00:00Z' };
}

describe('parent report', () => {
  it('lists topics weakest first and marks the ones that need practice', () => {
    const report = summarize([
      attempt([
        { q: '7 × 6 = ?', topic: 'כפל ב-7', correct: false, tries: 3 },
        { q: '7 × 8 = ?', topic: 'כפל ב-7', correct: false, tries: 2 },
        { q: '2 × 5 = ?', topic: 'כפל ב-2', correct: true, tries: 1 },
      ]),
      attempt([
        { q: '7 × 6 = ?', topic: 'כפל ב-7', correct: true, tries: 1 },
        { q: '2 × 5 = ?', topic: 'כפל ב-2', correct: true, tries: 1 },
      ]),
    ]);

    expect(report.topics).toEqual([
      { topic: 'כפל ב-7', correct: 1, total: 3 },
      { topic: 'כפל ב-2', correct: 2, total: 2 },
    ]);
    expect(report.topics.map(isWeak)).toEqual([true, false]);
    expect(report.hard).toEqual([
      { q: '7 × 6 = ?', wrong: 1, asked: 2 },
      { q: '7 × 8 = ?', wrong: 1, asked: 1 },
    ]);
  });

  it('groups answers without a topic together, and is empty when games reported no answers', () => {
    expect(summarize([attempt([{ q: 'שאלה', topic: '', correct: true, tries: 1 }])]).topics[0].topic).toBe('כללי');
    expect(summarize([attempt([])])).toEqual({ topics: [], hard: [] });
  });

  it('keeps only answers that make sense', () => {
    expect(parseAnswers('nope')).toEqual([]);
    expect(parseAnswers([null, { q: '' }, { q: ' 3 + 2 ', topic: 5, correct: 'yes', tries: 'x' }, { q: 'a', topic: 't', correct: true, tries: 2 }])).toEqual([
      { q: '3 + 2', topic: '', correct: false, tries: 1 },
      { q: 'a', topic: 't', correct: true, tries: 2 },
    ]);
  });

  it('built-in games report every answer', () => {
    const html = buildGameHtml({ title: 'כפל', emoji: '✖️', learn: [], questions: [{ q: '2 × 2 = ?', options: ['4', '5'], answer: 0, topic: 'כפל ב-2' }] });
    expect(html).toContain('window.reportAnswer(q.q,idx===q.answer,q.topic||D.title)');
    expect(html).toContain('כפל ב-2');
  });
});
