import { describe, expect, it } from 'vitest';
import { CareerService } from '../src/core/career/career';

describe('CareerService', () => {
  it('tracks the current job assignment', () => {
    const c = new CareerService();
    expect(c.currentJob()).toBeNull();
    c.assignJob('job_retail_assistant', 4);
    expect(c.currentJob()).toEqual({ jobId: 'job_retail_assistant', startedDay: 4 });
    c.resign();
    expect(c.currentJob()).toBeNull();
  });

  it('records worked days inside windows', () => {
    const c = new CareerService();
    for (const day of [2, 5, 14]) c.markWorked(day);
    expect(c.hasWorked(5)).toBe(true);
    expect(c.workedDaysIn(1, 15)).toBe(3);
    expect(c.workedDaysIn(1, 4)).toBe(1);
    c.clearWorkedDays(1, 15);
    expect(c.workedDaysIn(1, 15)).toBe(0);
  });

  it('resolves skills by name and returns 0 for unknown names', () => {
    const c = new CareerService();
    expect(c.skillByName('communication')).toBeCloseTo(0.65);
    expect(c.skillByName('technical')).toBeCloseTo(0.6);
    expect(c.skillByName('intelligence')).toBeCloseTo(0.5);
    expect(c.skillByName('charisma')).toBe(0);
  });
});
