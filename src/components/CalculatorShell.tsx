import { ReactNode } from 'react';

export function CalculatorShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative z-10 mx-auto w-full max-w-layout px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-7 lg:pb-12">
      {children}
    </main>
  );
}
