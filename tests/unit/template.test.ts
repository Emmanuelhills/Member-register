import { describe, expect, it } from 'vitest';
import { renderTemplate } from '@/lib/email/template';

describe('renderTemplate', () => {
  it('replaces known placeholders', () => {
    const out = renderTemplate('Hello {{member_name}} from {{organization_name}}', {
      member_name: 'Ada',
      organization_name: 'Media Team',
    });
    expect(out).toContain('Hello Ada from Media Team');
  });

  it('uses empty string for missing placeholders', () => {
    const out = renderTemplate('Hi {{member_name}} {{missing}}', { member_name: 'Ada' });
    expect(out).toBe('Hi Ada ');
  });
});
