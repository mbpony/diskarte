import { describe, expect, it } from 'vitest';
import { DocumentsService } from '../src/core/documents/documents';

describe('DocumentsService', () => {
  it('owns walk-out documents immediately', () => {
    const d = new DocumentsService();
    expect(d.acquire('doc_resume', 1, 0).ok).toBe(true);
    expect(d.isOwned('doc_resume')).toBe(true);
    expect(d.isPending('doc_resume')).toBe(false);
    expect(d.canAcquire('doc_resume')).toBe(false);
  });

  it('keeps delayed documents pending until their ready day', () => {
    const d = new DocumentsService();
    d.acquire('doc_nbi', 3, 2);
    expect(d.isPending('doc_nbi')).toBe(true);
    expect(d.tickDay(4)).toEqual([]);
    expect(d.isOwned('doc_nbi')).toBe(false);
    expect(d.tickDay(5)).toEqual(['doc_nbi']);
    expect(d.isOwned('doc_nbi')).toBe(true);
    expect(d.pendingList()).toEqual([]);
  });

  it('rejects acquiring twice', () => {
    const d = new DocumentsService();
    d.acquire('doc_medical', 1, 0);
    expect(d.acquire('doc_medical', 2, 0).ok).toBe(false);
  });
});
