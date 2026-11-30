import { ServiceUnavailableException } from '@nestjs/common';
import { DemoCurrentStudent } from './demo-current-student.adapter';
import { SystemExamClock } from './system-exam-clock.adapter';
import { UuidAttemptIdGenerator } from './uuid-attempt-id-generator.adapter';

describe('DemoCurrentStudent', () => {
  it('returns the id from the SERVER variable DEMO_STUDENT_ID (trimmed)', () => {
    expect(new DemoCurrentStudent({ DEMO_STUDENT_ID: ' aluno-demo ' }).studentId()).toBe('aluno-demo');
  });
  it('does NOT read the public NEXT_PUBLIC_ variable', () => {
    const student = new DemoCurrentStudent({ NEXT_PUBLIC_DEMO_STUDENT_ID: 'exposto' });
    expect(() => student.studentId()).toThrow(ServiceUnavailableException);
  });
  it.each([[undefined], [''], ['   ']])('answers 503 with a clear code when the variable is %j', (value) => {
    const student = new DemoCurrentStudent({ DEMO_STUDENT_ID: value });
    let thrown: unknown;
    try {
      student.studentId();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getResponse()).toMatchObject({ code: 'DEMO_STUDENT_NOT_CONFIGURED' });
  });
});

describe('UuidAttemptIdGenerator', () => {
  it('generates a v4 UUID, different every time (unpredictable)', () => {
    const generator = new UuidAttemptIdGenerator();
    const ids = Array.from({ length: 50 }, () => generator.generate());
    expect(new Set(ids).size).toBe(50);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
});

describe('SystemExamClock', () => {
  it('returns the current time in milliseconds', () => {
    const before = Date.now();
    const now = new SystemExamClock().nowMs();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});
