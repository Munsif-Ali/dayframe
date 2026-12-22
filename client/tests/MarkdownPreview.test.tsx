import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MarkdownPreview } from '../src/components/notes/MarkdownPreview';

describe('MarkdownPreview', () => {
  it('sanitizes raw script tags and javascript: links', () => {
    const md = [
      '# Hello World',
      '',
      '<script>alert("xss")</script>',
      '',
      '[Evil Link](javascript:alert(1))',
      '[Safe Link](https://example.com)',
    ].join('\n');

    const { container } = render(<MarkdownPreview content={md} />);

    expect(container.querySelector('script')).toBeNull();
    const links = Array.from(container.querySelectorAll('a'));
    for (const a of links) {
      expect(a.getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
    }
    expect(screen.getByRole('link', { name: 'Safe Link' })).toHaveAttribute('href', 'https://example.com');
  });

  it('renders resolved and unresolved [[wiki-links]] and fires click callbacks', async () => {
    const user = userEvent.setup();
    const onWikiLinkClick = vi.fn();

    render(
      <MarkdownPreview
        content="See [[Architecture]] and [[Missing Note]]."
        outgoingLinks={[
          { raw_title: 'Architecture', target_note_id: 'note-123', target_title: 'Architecture' },
          { raw_title: 'Missing Note', target_note_id: null },
        ]}
        onWikiLinkClick={onWikiLinkClick}
      />,
    );

    const resolvedBtn = screen.getByRole('button', { name: 'Architecture' });
    const unresolvedBtn = screen.getByRole('button', { name: 'Missing Note' });

    expect(resolvedBtn).toHaveAttribute('data-wikilink-resolved', 'true');
    expect(unresolvedBtn).toHaveAttribute('data-wikilink-resolved', 'false');

    await user.click(resolvedBtn);
    expect(onWikiLinkClick).toHaveBeenCalledWith('Architecture', 'note-123');

    await user.click(unresolvedBtn);
    expect(onWikiLinkClick).toHaveBeenCalledWith('Missing Note', null);
  });
});
