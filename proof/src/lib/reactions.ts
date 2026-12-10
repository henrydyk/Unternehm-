import { REACTION_EMOJIS, type ReactionCount } from '@/data/types';

/** The reaction buttons in a fixed order, so nothing jumps when counts change. */
export function reactionButtons(reactions: ReactionCount[]): ReactionCount[] {
  return REACTION_EMOJIS.map((emoji) => reactions.find((r) => r.emoji === emoji) ?? { emoji, count: 0, mine: false });
}

/** The reactions right after my tap, shown until the DataStore answers. */
export function toggledReactions(reactions: ReactionCount[], emoji: string): ReactionCount[] {
  const current = reactions.find((r) => r.emoji === emoji);
  if (!current) return [...reactions, { emoji, count: 1, mine: true }];
  const next = { emoji, count: current.count + (current.mine ? -1 : 1), mine: !current.mine };
  if (next.count <= 0) return reactions.filter((r) => r.emoji !== emoji);
  return reactions.map((r) => (r.emoji === emoji ? next : r));
}
