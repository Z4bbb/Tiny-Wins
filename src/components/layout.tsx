/** Small presentational pieces shared by the pages. */
import { ChevronLeft, ChevronRight, Plus, Sprout } from 'lucide-react';
import type { ReactNode } from 'react';

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      {children}
    </header>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-line rounded-panel border border-dashed px-6 py-9 text-center">
      <Sprout size={24} className="text-sage mx-auto mb-3" aria-hidden />
      <p className="text-soft mx-auto max-w-sm leading-relaxed">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function AddButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`btn-primary ${className}`} onClick={onClick}>
      <Plus size={18} aria-hidden />
      Add a little win
    </button>
  );
}

export function MonthSwitcher(props: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-center gap-1">
      <h2 className="section-title mr-auto" aria-live="polite">
        {props.label}
      </h2>
      {props.children}
      <button type="button" className="icon-btn" onClick={props.onPrevious} aria-label="Previous month">
        <ChevronLeft size={20} aria-hidden />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={props.onNext}
        disabled={props.nextDisabled}
        aria-label="Next month"
      >
        <ChevronRight size={20} aria-hidden />
      </button>
    </div>
  );
}
