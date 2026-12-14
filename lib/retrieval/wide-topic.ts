import type { RetrievalIndex } from './index-schema';
import { tokenize } from './lexical';

export const WIDE_TOPIC_QUERY_VERSION = 'wide-topic-query-1';

const topicQuestions = [
  /^what(?: has|['’]s) [^.!?]{1,80}? done (?:in|on|with) (.+)$/iu,
  /^tell me what [^.!?]{1,80}?(?: has|['’]s) done (?:in|on|with) (.+)$/iu,
  /^tell me about [^.!?]{1,80}?['’]s work (?:in|on|with) (.+)$/iu,
];
const exhaustiveTerms = new Set(['all', 'entire', 'every', 'everything', 'exhaustive']);

/** Match an explicit topic in factual text. Context and instructions never seed this search. */
export function findTopicEvidence(question: string, index: Pick<RetrievalIndex, 'units' | 'lexical'>): string[] {
  const normalized = question.normalize('NFKC').trim().replace(/\s+/gu, ' ').replace(/[.!?]+$/u, '');
  const topic = topicQuestions.map(pattern => pattern.exec(normalized)?.[1]).find(Boolean);
  if (!topic || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}\p{Pd} '’]*$/u.test(topic)) return [];
  const terms = tokenize(topic);
  if (/^(?:(?:his|her|their) )?(?:(?:full|professional|whole) )?career(?: so far)?$/u.test(terms.join(' '))) return [];
  if (terms.length === 0 || terms.length > 6 || terms.some(term => exhaustiveTerms.has(term) || term === 'at' || term === 'during')) return [];

  const postings = index.lexical?.terms.find(term => term.term === terms[0])?.postings ?? [];
  const phrase = ` ${terms.join(' ')} `;
  return postings.flatMap(({ documentIndex }) => {
    const unit = index.units[documentIndex];
    return ` ${tokenize(unit.searchText).join(' ')} `.includes(phrase) ? [unit.id] : [];
  });
}
