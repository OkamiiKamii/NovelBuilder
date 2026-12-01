import {
  defaultLibrarySort,
  librarySorts,
  openedLabel,
  passesStage,
  sortNovels,
  stageChips,
  stageStillShown,
} from '../src/domain/libraryView';
import { Novel } from '../src/domain/novel';

const n = (fields: Record<string, unknown>) => new Novel({ id: String(fields['id'] ?? 'x'), title: 'T', ...fields });

describe('stage chips', () => {
  const books = [
    n({ status: 'planning' }),
    n({ status: 'planning' }),
    n({ status: 'revising' }),
    n({ status: 'drafting', archived: true }),
  ];

  it('show All, then only the stages that hold a novel, in stage order', () => {
    expect(stageChips(books.slice(0, 3))).toEqual([
      { key: 'all', label: 'All', count: 3 },
      { key: 'planning', label: 'Planning', count: 2 },
      { key: 'revising', label: 'Revising', count: 1 },
    ]);
  });

  it('count without archived novels and add Archived last only when some exist', () => {
    const chips = stageChips(books);
    expect(chips.map((c) => [c.key, c.count])).toEqual([
      ['all', 3],
      ['planning', 2],
      ['revising', 1],
      ['archived', 1],
    ]);
    expect(chips.at(-1)?.label).toBe('Archived');
    expect(stageChips(books.slice(0, 3)).some((c) => c.key === 'archived')).toBe(false);
  });

  it('keep All for an empty library', () => {
    expect(stageChips([])).toEqual([{ key: 'all', label: 'All', count: 0 }]);
  });

  it('let a novel pass by stage; archived ones only under Archived', () => {
    const [p, , r, gone] = books;
    expect(passesStage(p!, 'all')).toBe(true);
    expect(passesStage(p!, 'planning')).toBe(true);
    expect(passesStage(r!, 'planning')).toBe(false);
    expect(passesStage(gone!, 'all')).toBe(false);
    expect(passesStage(gone!, 'drafting')).toBe(false);
    expect(passesStage(gone!, 'archived')).toBe(true);
    expect(passesStage(p!, 'archived')).toBe(false);
  });

  it('fall back to All when the chosen chip is gone', () => {
    const chips = stageChips(books.slice(0, 3));
    expect(stageStillShown('revising', chips)).toBe('revising');
    expect(stageStillShown('complete', chips)).toBe('all');
    expect(stageStillShown('archived', chips)).toBe('all');
  });
});

describe('the Recent sort', () => {
  it('is first and the default', () => {
    expect(librarySorts[0].key).toBe('recent');
    expect(defaultLibrarySort).toBe('recent');
  });

  it('orders by the later of opened and edited, pinned first', () => {
    const opened = n({ id: 'opened', title: 'A', updatedAt: 10, lastOpenedAt: 50 });
    const edited = n({ id: 'edited', title: 'B', updatedAt: 60, lastOpenedAt: 20 });
    const never = n({ id: 'never', title: 'C', updatedAt: 5, lastOpenedAt: null });
    const star = n({ id: 'star', title: 'D', updatedAt: 1, pinned: true });
    expect(sortNovels([never, edited, star, opened], 'recent', () => 0).map((x) => x.id)).toEqual([
      'star',
      'edited',
      'opened',
      'never',
    ]);
  });

  it('breaks a tie by title', () => {
    const b = n({ id: 'b', title: 'Beta', updatedAt: 7 });
    const a = n({ id: 'a', title: 'Alpha', updatedAt: 7 });
    expect(sortNovels([b, a], 'recent', () => 0).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('openedLabel', () => {
  const at = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
  const now = at(2026, 11, 29, 15, 0);

  it('says when a book was never opened', () => {
    expect(openedLabel(null, now)).toBe('Not opened yet');
  });

  it('counts minutes, then hours the same day', () => {
    expect(openedLabel(now - 30_000, now)).toBe('Opened just now');
    expect(openedLabel(now + 5000, now)).toBe('Opened just now');
    expect(openedLabel(at(2026, 11, 29, 14, 55), now)).toBe('Opened 5 min ago');
    expect(openedLabel(at(2026, 11, 29, 14, 1), now)).toBe('Opened 59 min ago');
    expect(openedLabel(at(2026, 11, 29, 14, 0), now)).toBe('Opened 1 h ago');
    expect(openedLabel(at(2026, 11, 29, 12, 0), now)).toBe('Opened 3 h ago');
  });

  it('says yesterday by calendar day, even a few minutes after midnight', () => {
    expect(openedLabel(at(2026, 11, 28, 23, 0), at(2026, 11, 29, 0, 30))).toBe('Opened yesterday');
    expect(openedLabel(at(2026, 11, 28, 8, 0), now)).toBe('Opened yesterday');
  });

  it('counts days under a week', () => {
    expect(openedLabel(at(2026, 11, 25, 23, 0), now)).toBe('Opened 4 days ago');
    expect(openedLabel(at(2026, 11, 23, 1, 0), now)).toBe('Opened 6 days ago');
  });

  it('gives the date after a week, with the year only when it is not this year', () => {
    expect(openedLabel(at(2026, 11, 22, 9, 0), now)).toBe('Opened 22 Nov');
    expect(openedLabel(at(2026, 3, 12, 9, 0), now)).toBe('Opened 12 Mar');
    expect(openedLabel(at(2025, 3, 12, 9, 0), now)).toBe('Opened 12 Mar 2025');
  });
});
