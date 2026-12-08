import { useState } from 'react';
import { FileText, Code2 } from 'lucide-react';

function renderInline(text) {
  // Parse **bold**, *italic*, and `code` cleanly as React elements (XSS-safe)
  const tokens = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[#36364A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-[#F0F0F5] border border-[#E3E3EA] font-mono text-[12px] text-[#403F5E]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    tokens.push(text.slice(lastIdx));
  }

  return tokens.length > 0 ? tokens : text;
}

function FormattedBlocks({ content }) {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(
        <pre
          key={blocks.length}
          className="p-4 rounded-xl bg-[#F0F0F5] border border-[#E3E3EA] font-mono text-xs text-[#36364A] overflow-x-auto my-3"
        >
          {codeLines.join('\n')}
        </pre>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'text-xl font-bold text-[#36364A] mt-5 mb-2 pb-1.5 border-b border-[#E3E3EA]'
          : level === 2
          ? 'text-lg font-bold text-[#36364A] mt-4 mb-2'
          : 'text-base font-semibold text-[#36364A] mt-3 mb-1.5';
      blocks.push(
        <div key={blocks.length} className={cls}>
          {renderInline(text)}
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={blocks.length} className="my-4 border-[#E3E3EA]" />);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={blocks.length}
          className="pl-4 border-l-4 border-[#A69AEF] bg-[#F0F0F5]/50 py-2 pr-3 rounded-r-xl text-sm text-[#36364A] italic my-3"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blocks.length} className="list-disc pl-6 space-y-1 text-sm text-[#36364A] my-2.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={blocks.length} className="list-decimal pl-6 space-y-1 text-sm text-[#36364A] my-2.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph (group consecutive non-blank plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>\s?|```)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={blocks.length} className="text-sm text-[#36364A] leading-relaxed my-2.5">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return blocks.length > 0 ? (
    <div>{blocks}</div>
  ) : (
    <p className="text-sm text-[#9292A5]">No text content.</p>
  );
}

export default function DocumentViewer({ content }) {
  const [rawMode, setRawMode] = useState(false);

  return (
    <div>
      <div className="px-4 py-2.5 border-b border-[#E3E3EA] bg-[#F0F0F5]/60 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#9292A5]">
          {rawMode ? 'Raw Extracted Text / Markdown Source' : 'Formatted Document View'}
        </span>
        <div className="inline-flex items-center gap-1 bg-white border border-[#E3E3EA] p-0.5 rounded-xl">
          <button
            type="button"
            onClick={() => setRawMode(false)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              !rawMode ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
            }`}
          >
            <FileText className="h-3 w-3" />
            Formatted
          </button>
          <button
            type="button"
            onClick={() => setRawMode(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              rawMode ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
            }`}
          >
            <Code2 className="h-3 w-3" />
            Raw Text
          </button>
        </div>
      </div>

      {rawMode ? (
        <pre className="p-6 text-sm text-[#36364A] font-mono whitespace-pre-wrap break-words min-h-[460px] leading-relaxed">
          {content || 'No text content.'}
        </pre>
      ) : (
        <div className="p-6 sm:p-8 min-h-[460px] max-w-4xl">
          <FormattedBlocks content={content} />
        </div>
      )}
    </div>
  );
}
