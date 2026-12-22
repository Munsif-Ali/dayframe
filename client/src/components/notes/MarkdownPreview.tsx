import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { NoteOutgoingLink } from '../../types/api';

function preprocessWikiLinks(markdown: string): string {
  // Replace [[Title]] or [[Title|Alias]] with [Display](wikilink://encodedTitle)
  return markdown.replace(/\[\[([^\]\n|]+?)(?:\|([^\]\n]+?))?\]\]/g, (_match, rawTitle: string, alias?: string) => {
    const trimmedTitle = rawTitle.trim();
    if (!trimmedTitle) return _match;
    const display = (alias ?? trimmedTitle).trim() || trimmedTitle;
    return `[${display}](wikilink://${encodeURIComponent(trimmedTitle)})`;
  });
}

function safeUrlTransform(url: string): string {
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '';
  }
  return trimmed;
}

export function MarkdownPreview({
  content,
  outgoingLinks = [],
  onWikiLinkClick,
}: {
  content: string;
  outgoingLinks?: NoteOutgoingLink[];
  onWikiLinkClick?: (rawTitle: string, targetNoteId: string | null) => void;
}) {
  const processed = useMemo(() => preprocessWikiLinks(content), [content]);

  const linkMap = useMemo(() => {
    const map = new Map<string, NoteOutgoingLink>();
    for (const l of outgoingLinks) {
      map.set(l.raw_title.toLowerCase(), l);
    }
    return map;
  }, [outgoingLinks]);

  return (
    <div className="prose prose-sm max-w-none dark:prose-invert text-text-primary [&_a]:text-accent-primary [&_code]:rounded [&_code]:bg-subtle [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-subtle [&_pre]:p-3 [&_blockquote]:border-l-2 [&_blockquote]:border-accent-primary [&_blockquote]:pl-3 [&_blockquote]:text-text-secondary [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:bg-subtle [&_th]:px-2 [&_th]:py-1 [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          a: ({ href, children }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
            if (href && href.startsWith('wikilink://')) {
              const rawTitle = decodeURIComponent(href.slice('wikilink://'.length));
              const resolved = linkMap.get(rawTitle.toLowerCase());
              const targetId = resolved?.target_note_id ?? null;

              return (
                <button
                  type="button"
                  data-wikilink-resolved={targetId ? 'true' : 'false'}
                  onClick={() => onWikiLinkClick?.(rawTitle, targetId)}
                  title={targetId ? `Open "${rawTitle}"` : `Create note "${rawTitle}"`}
                  className={
                    targetId
                      ? 'inline font-medium text-accent-primary underline decoration-accent-primary/60 hover:opacity-80'
                      : 'inline font-medium text-amber-600 underline decoration-dashed hover:opacity-80 dark:text-amber-400'
                  }
                >
                  {children}
                </button>
              );
            }

            if (!href) {
              return <span className="text-text-secondary">{children}</span>;
            }

            return (
              <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                {children}
              </a>
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
