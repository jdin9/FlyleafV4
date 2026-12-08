"use client";

/** A submit button that asks first, for actions that can't be undone. */
export function ConfirmButton({ question, className, children }: { question: string; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
