import { withSpeakBridge } from '../src/components/speakBridge';

/** Runs the injected bridge script against a fake page that sits inside the app's iframe. */
function loadBridge() {
  const posted: any[] = [];
  const win: any = { parent: { postMessage: (msg: unknown) => posted.push(JSON.parse(JSON.stringify(msg))) } };
  const script = withSpeakBridge('<html><head></head></html>').match(/<script>([\s\S]*)<\/script>/)![1];
  new Function('window', script)(win);
  return { win, posted };
}

describe('game bridge', () => {
  it('sends the score with one entry per question: first try and number of tries', () => {
    const { win, posted } = loadBridge();
    win.reportAnswer('7 × 6 = ?', false, 'כפל ב-7');
    win.reportAnswer('7 × 6 = ?', true, 'כפל ב-7');
    win.reportAnswer('2 × 5 = ?', true, 'כפל ב-2');
    win.reportScore(1, 2);

    expect(posted).toEqual([
      {
        type: 'score',
        score: 1,
        total: 2,
        answers: [
          { q: '7 × 6 = ?', topic: 'כפל ב-7', correct: false, tries: 2 },
          { q: '2 × 5 = ?', topic: 'כפל ב-2', correct: true, tries: 1 },
        ],
      },
    ]);
  });

  it('keeps the first answer chosen next to the right one', () => {
    const { win, posted } = loadBridge();
    win.reportAnswer('13 − 5 = ?', false, 'חיסור', '9', '8');
    win.reportAnswer('13 − 5 = ?', true, 'חיסור', '8', '8');
    win.reportScore(0, 1);
    expect(posted[0].answers).toEqual([{ q: '13 − 5 = ?', topic: 'חיסור', correct: false, tries: 2, given: '9', right: '8' }]);
  });

  it("gives the game the child's name, safely", () => {
    const html = withSpeakBridge('<html><head></head></html>', ' יואב</script> ');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const win: any = {};
    new Function('window', scripts[1])(win);
    expect(win.playerName).toBe('יואב</script>');
    expect(withSpeakBridge('<html><head></head></html>', '  ')).not.toContain('playerName');
  });

  it('starts a clean list for the next round', () => {
    const { win, posted } = loadBridge();
    win.reportAnswer('a', true, 't');
    win.reportScore(1, 1);
    win.reportScore(0, 1);
    expect(posted[1].answers).toEqual([]);
  });
});
