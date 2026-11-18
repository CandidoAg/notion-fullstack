import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('utils library', () => {
  it('should merge tailwind classes correctly using cn', () => {
    const result = cn('px-2 py-1', 'bg-red-500', { 'bg-green-500': true });
    expect(result).toContain('px-2');
    expect(result).toContain('py-1');
    expect(result).toContain('bg-green-500');
  });
});
