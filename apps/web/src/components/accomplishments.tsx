import { Card } from "./neo";
import type { ReactNode } from "react";
import { formatXp } from "@/lib/format";

/**
 * The counts the stat tiles read. Both the signed-in Profile and the public
 * Shared Profile carry them, so the tiles stay identical in both places.
 */
export type AccomplishmentSummary = {
  readonly adventurerRank: number;
  readonly totalXp: number;
  readonly accomplishments: {
    readonly novelsCompleted: number;
    readonly sideQuestsCompleted: number;
    readonly ctfsSolved: number;
  };
  readonly badges: readonly { readonly count: number }[];
};

function StatTile({
  label,
  value,
  hint,
}: Readonly<{ label: string; value: ReactNode; hint?: ReactNode }>) {
  return (
    <Card flat className="p-3">
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="text-sm text-(--neo-muted)">{hint}</p>}
    </Card>
  );
}

/** Rank, XP and evidence counts shared by the self profile and the public summary. */
export function AccomplishmentSummary({
  summary,
}: Readonly<{ summary: AccomplishmentSummary }>) {
  const { novelsCompleted, sideQuestsCompleted, ctfsSolved } =
    summary.accomplishments;
  const badgesEarned = summary.badges.reduce(
    (total, badge) => total + badge.count,
    0,
  );

  return (
    <section aria-label="accomplishments" className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="stages completed" value={novelsCompleted} />
        <StatTile label="quests passed" value={sideQuestsCompleted} />
        <StatTile label="badges" value={badgesEarned} />
        <StatTile
          label="rank"
          value={`#${summary.adventurerRank}`}
          hint={formatXp(summary.totalXp)}
        />
      </div>
      <p className="text-sm text-(--neo-muted)">
        ctf challenges solved: {ctfsSolved}
      </p>
      {novelsCompleted + sideQuestsCompleted + ctfsSolved === 0 && (
        <p className="text-sm text-(--neo-muted)">
          No completed Novels, Side Quests or CTF challenges yet.
        </p>
      )}
    </section>
  );
}
