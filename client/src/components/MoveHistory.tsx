import { useEffect, useRef } from 'react';
import type { MoveRow } from '../types/chess';

interface MoveHistoryProps {
  moves: MoveRow[];
}

export function MoveHistory({ moves }: MoveHistoryProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [moves.length]);

  return (
    <div className="flex-1 min-h-[140px] max-h-[260px] lg:max-h-[300px] overflow-y-auto rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
      {moves.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] text-center py-8">
          No moves yet. White to move.
        </p>
      ) : (
        <table className="w-full text-xs font-mono-tabular border-collapse">
          <tbody>
            {moves.map((row, idx) => (
              <tr
                key={row.moveNumber}
                style={{
                  backgroundColor: idx % 2 === 1 ? 'var(--zebra-stripe)' : 'transparent',
                }}
              >
                <td className="w-10 py-1.5 px-2 text-[var(--text-muted)] select-none border-r border-[var(--border-hairline)]">
                  {row.moveNumber}.
                </td>
                <td className="py-1.5 px-2.5 text-[var(--text-primary)]">{row.white ?? ''}</td>
                <td className="py-1.5 px-2.5 text-[var(--text-secondary)]">{row.black ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
