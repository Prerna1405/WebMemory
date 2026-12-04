import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

export function MarkdownView({ content, className }: { content: string; className?: string }) {
  if (!content?.trim()) {
    return <p className="text-sm italic text-slate-500">Nothing written yet.</p>;
  }
  return (
    <div className={cn('wm-prose', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
