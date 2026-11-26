import { FC, ReactNode } from "react";

export const DetailSection: FC<{ title: string; children: ReactNode }> = ({ title, children }) => {
  return (
    <section className="px-3 py-3">
      <h2 className="mb-1.5 text-xs font-semibold text-ink">{title}</h2>
      <dl className="space-y-1">{children}</dl>
    </section>
  );
};

/**
 * Label/value row; hidden when there's no value so empty API fields don't leave dashes behind.
 */
export const DetailRow: FC<{ label: string; children: ReactNode }> = ({ label, children }) => {
  if (children === null || children === undefined || children === "") return null;

  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-2 text-xs leading-5">
      <dt className="text-subtle">{label}</dt>
      <dd className="text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
};
