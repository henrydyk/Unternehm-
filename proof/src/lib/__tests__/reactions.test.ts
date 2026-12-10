import { describe, expect, it } from 'vitest';

import { reactionButtons, toggledReactions } from '../reactions';

describe('reactionButtons', () => {
  it('always shows the four emojis in the same order', () => {
    const buttons = reactionButtons([{ emoji: '👏', count: 2, mine: false }]);
    expect(buttons.map((b) => b.emoji)).toEqual(['🔥', '💪', '👏', '⚡']);
    expect(buttons[2]).toEqual({ emoji: '👏', count: 2, mine: false });
    expect(buttons[0]).toEqual({ emoji: '🔥', count: 0, mine: false });
  });
});

describe('toggledReactions', () => {
  it('adds my first reaction with this emoji', () => {
    expect(toggledReactions([], '🔥')).toEqual([{ emoji: '🔥', count: 1, mine: true }]);
    expect(toggledReactions([{ emoji: '🔥', count: 2, mine: false }], '🔥')).toEqual([
      { emoji: '🔥', count: 3, mine: true },
    ]);
  });

  it('takes my reaction back and drops emojis nobody uses anymore', () => {
    expect(toggledReactions([{ emoji: '🔥', count: 3, mine: true }], '🔥')).toEqual([
      { emoji: '🔥', count: 2, mine: false },
    ]);
    expect(toggledReactions([{ emoji: '🔥', count: 1, mine: true }], '🔥')).toEqual([]);
  });
});
