import { Types } from 'mongoose';

export interface CursorPageOptions {
  cursor?: string;
  limit: number;
  direction?: 'forward' | 'backward';
}

export interface CursorPage<T> {
  data: T[];
  nextCursor: string | null;
  prevCursor: string | null;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  total?: number;
}

export const encodeCursor = (id: string, createdAt: Date): string => {
  return Buffer.from(JSON.stringify({ id, createdAt: createdAt.toISOString() })).toString('base64');
};

export const decodeCursor = (cursor: string): { id: string; createdAt: Date } => {
  try {
    const decoded = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8')) as {
      id: string;
      createdAt: string;
    };
    return { id: decoded.id, createdAt: new Date(decoded.createdAt) };
  } catch {
    throw new Error('Invalid pagination cursor');
  }
};

export const buildCursorFilter = (
  cursor: string | undefined,
  direction: 'forward' | 'backward' = 'forward',
): Record<string, unknown> => {
  if (!cursor) return {};

  const { id, createdAt } = decodeCursor(cursor);
  const operator = direction === 'forward' ? '$lt' : '$gt';

  return {
    $or: [
      { createdAt: { [operator]: createdAt } },
      {
        createdAt: createdAt,
        _id: { [operator]: new Types.ObjectId(id) },
      },
    ],
  };
};

export const buildCursorPage = <T extends { _id: unknown; createdAt: Date }>(
  items: T[],
  limit: number,
): CursorPage<T> => {
  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;

  const nextCursor =
    hasMore && data.length > 0
      ? encodeCursor(String(data[data.length - 1]._id), data[data.length - 1].createdAt)
      : null;

  const prevCursor =
    data.length > 0 ? encodeCursor(String(data[0]._id), data[0].createdAt) : null;

  return {
    data,
    nextCursor,
    prevCursor,
    hasNextPage: hasMore,
    hasPrevPage: false,
  };
};

export const normalizeLimitParam = (rawLimit: unknown, max = 50): number => {
  const parsed = Number(rawLimit);
  if (!Number.isFinite(parsed) || parsed < 1) return 20;
  return Math.min(parsed, max);
};
