import { describe, expect, it } from 'vitest';
import { builderNoteLabel, howItWorksCopy, howItWorksMode } from '@/lib/how-it-works-copy';

const text = (mode: 'whole' | 'wide' | 'jev') => JSON.stringify(howItWorksCopy(mode));

describe('how it works copy', () => {
  it('describes the configured mode', () => {
    expect(howItWorksMode('whole', 'jev')).toBe('whole');
    expect(howItWorksMode('whole', 'wide')).toBe('whole');
    expect(howItWorksMode('rag', 'wide')).toBe('wide');
    expect(howItWorksMode('rag', 'jev')).toBe('jev');
  });

  it('whole says the full archive is sent and no other service sees questions', () => {
    const t = text('whole');
    expect(t).toContain('entire career archive');
    expect(t).toContain('No other service receives your questions');
    expect(t).not.toContain('TypeSafe');
  });

  it('wide discloses Voyage, never TypeSafe or a whole-archive fallback', () => {
    const t = text('wide');
    expect(t).toContain('Voyage AI receives your question');
    expect(t).not.toContain('TypeSafe');
    expect(t).toContain('No fallback to the whole archive');
  });

  it('jev discloses both search services and the whole-archive fallback', () => {
    const t = text('jev');
    expect(t).toContain('Voyage AI receives your question');
    expect(t).toContain('TypeSafe receives the question');
    expect(t).toContain('whole archive');
  });

  it('no mode claims answers list their sources, and each has a four-box flow under exactly one diagram section', () => {
    for (const mode of ['whole', 'wide', 'jev'] as const) {
      const copy = howItWorksCopy(mode);
      expect(copy.boxes).toHaveLength(4);
      expect(copy.sections.filter((s) => s.diagram)).toHaveLength(1);
      expect(text(mode)).not.toMatch(/which material it used|with its sources/);
    }
  });

  it('whole and jev keep four steps; wide explains indexing, embeddings and what it leaves out', () => {
    expect(howItWorksCopy('whole').sections[0].steps).toHaveLength(4);
    expect(howItWorksCopy('jev').sections[0].steps).toHaveLength(4);
    const wide = howItWorksCopy('wide');
    expect(wide.indexBoxes).toHaveLength(4);
    expect(howItWorksCopy('whole').indexBoxes).toBeUndefined();
    expect(wide.sections.map((s) => s.title)).toEqual([
      'Two jobs, run at different times', 'Before any question: building the index', 'What an embedding is',
      'When you ask a question', 'What it deliberately leaves out', 'How it is tested',
    ]);
    expect(text('wide')).toContain('cosine similarity');
    expect(text('wide')).toContain('No fallback to the whole archive');
  });

  it('every mode has a standfirst, a generic opening, a diagram caption and the limits paragraph', () => {
    for (const mode of ['whole', 'wide', 'jev'] as const) {
      const copy = howItWorksCopy(mode);
      expect(copy.standfirst).not.toBe('');
      expect(copy.intro).toContain('private archive of career notes');
      expect(copy.diagramCaption).not.toBe('');
      expect(copy.limits).toContain('Answers come only from the archive');
    }
  });

  it('wide draws two labelled rows joined by the saved index and ending in the streamed answer', () => {
    const wide = howItWorksCopy('wide');
    expect(wide.rowLabels).toEqual({ notes: 'When the notes change', question: 'On every question' });
    expect(wide.indexBoxes?.map((b) => b.title)).toEqual(['Career notes', 'Passages', 'Embeddings', 'Saved index']);
    expect(wide.boxes.map((b) => b.title)).toEqual(['Your question', 'Search', 'Evidence', 'Claude']);
    expect(wide.outcome?.title).toBe('Streamed answer');
    expect(wide.indexLink).toMatch(/saved index feeds search/i);
    expect(wide.diagramLabel).toContain('When the notes change');
    expect(wide.legend.map((l) => l.tone)).toEqual(['notes', 'question', 'service']);
  });

  it('whole and jev keep one unlabelled row and invent nothing for the index', () => {
    for (const mode of ['whole', 'jev'] as const) {
      const copy = howItWorksCopy(mode);
      expect(copy.rowLabels).toBeUndefined();
      expect(copy.outcome).toBeUndefined();
      expect(copy.indexLink).toBeUndefined();
      expect(copy.legend.map((l) => l.tone)).toEqual(['question', 'service']);
    }
  });

  it('marks Claude as an outside service in every mode', () => {
    for (const mode of ['whole', 'wide', 'jev'] as const) {
      const service = howItWorksCopy(mode).boxes.filter((b) => b.tone === 'service');
      expect(service.map((b) => b.title.replace(/^\d+\. /, ''))).toEqual(['Claude']);
    }
  });

  it('labels the builder note with the first name', () => {
    expect(builderNoteLabel('Jordan Example')).toBe('A note from Jordan');
    expect(builderNoteLabel('  Robin  ')).toBe('A note from Robin');
  });
});

it.each(['whole', 'wide', 'jev'] as const)('discloses enabled logging in %s privacy copy', (mode) => {
  const notice = 'Questions and answers are also saved, with the invite code used, to improve AI-CV.';
  const disabled = howItWorksCopy(mode);
  const enabled = howItWorksCopy(mode, { questionLogEnabled: true });
  expect(disabled.privacy).not.toContain(notice);
  expect(enabled.privacy.at(-1)).toBe(notice);
  expect(enabled.privacy).toHaveLength(disabled.privacy.length + 1);
  expect(enabled.privacy.join(' ')).not.toContain('No other service receives your questions');
  expect(enabled.next).toEqual(disabled.next);
  expect(disabled.next.map((item) => item.title)).not.toContain('A question log');
});
