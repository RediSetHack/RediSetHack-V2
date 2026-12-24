import { cn } from "@/lib/utils";
import { getPageInfo } from "@/lib/pagination";
import type { Leaderboard, LeaderboardEntry } from "@/lib/api-client";
import { Alert, Avatar, Card, Table, Tag } from "./neo";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { RetryButton } from "./retry-button";
import { formatXp } from "@/lib/format";
import {
  displayName,
  isCurrentUser,
  podiumEntries,
  podiumLayout,
  type PodiumPlace,
  type PodiumPosition,
} from "@/lib/leaderboard";

/** The visual column of each podium card, from its place in the row. */
const PODIUM_POSITION_CLASS: Record<PodiumPosition, string> = {
  left: "sm:order-1",
  centre: "sm:order-2",
  right: "sm:order-3",
};

function PodiumCard({
  entry,
  place,
}: Readonly<{ entry: LeaderboardEntry; place: PodiumPlace }>) {
  const layout = podiumLayout(place);
  return (
    <li
      className={cn(
        "flex flex-col items-center gap-2 neo-card p-4 text-center",
        layout.tallest ? "bg-(--neo-yellow)" : "bg-(--neo-surface)",
        PODIUM_POSITION_CLASS[layout.position],
        layout.tallest && "sm:px-6 sm:py-6",
      )}
    >
      <span className="text-lg font-bold text-(--neo-muted)">
        {layout.label.toLowerCase()}
      </span>
      <Trophy aria-hidden size={layout.tallest ? 48 : 32} />
      <Avatar name={displayName(entry)} />
      <p className="max-w-full break-words text-lg font-bold">
        {displayName(entry)}
      </p>
      <p className="text-sm font-bold">LV {entry.level}</p>
      <Tag>{formatXp(entry.totalXp)}</Tag>
    </li>
  );
}

function LeaderboardRow({
  entry,
  you,
}: Readonly<{ entry: LeaderboardEntry; you: boolean }>) {
  return (
    <tr
      className={cn(you && "bg-(--neo-teal)/30")}
      aria-current={you ? "true" : undefined}
    >
      <td>{entry.rank}</td>
      <td className="wrap-anywhere">
        {displayName(entry)}
        {you && <span className="text-(--neo-muted)"> (you)</span>}
      </td>
      <td>LV {entry.level}</td>
      <td className="whitespace-nowrap">
        <span className="font-bold">{formatXp(entry.totalXp)}</span>
      </td>
    </tr>
  );
}

export function LeaderboardView({
  leaderboard,
  error,
  currentUserId,
}: Readonly<{
  leaderboard: Leaderboard | null;
  error: boolean;
  currentUserId: string | null;
}>) {
  const heading = <h1 className="text-4xl sm:text-5xl">leaderboard</h1>;
  if (error || !leaderboard || leaderboard.entries.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {heading}
        {error ? (
          <Alert className="space-y-3">
            <p>The leaderboard could not be loaded. Please try again.</p>
            <RetryButton />
          </Alert>
        ) : (
          <Card role="status">No one has earned XP yet.</Card>
        )}
      </div>
    );
  }

  const { entries, page, limit, total, me } = leaderboard;
  const podium = podiumEntries(entries, page);
  const totalPages = getPageInfo(page, limit, total).totalPages;
  const hrefFor = (target: number) => `?page=${target}`;

  return (
    <div className="flex flex-col gap-6">
      {heading}

      {podium.length > 0 && (
        <ol
          aria-label="Top three learners"
          className="neo-stagger grid grid-cols-1 items-end gap-3 sm:grid-cols-3"
        >
          {podium.map(({ entry, place }) => (
            <PodiumCard key={entry.userId} entry={entry} place={place} />
          ))}
        </ol>
      )}

      <Table className="text-sm [&_td]:px-1 [&_th]:px-1 sm:[&_td]:px-4 sm:[&_th]:px-4">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Name</th>
            <th>Level</th>
            <th className="whitespace-nowrap">XP</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <LeaderboardRow
              key={entry.userId}
              entry={entry}
              you={isCurrentUser(entry, currentUserId)}
            />
          ))}
        </tbody>
      </Table>

      <nav
        aria-label="Pagination"
        className="flex flex-wrap items-center justify-center gap-3 text-sm"
      >
        {page > 1 ? (
          <Link
            className="neo-button neo-press neo-ghost"
            href={hrefFor(page - 1)}
          >
            previous
          </Link>
        ) : (
          <span aria-disabled="true">previous</span>
        )}
        <span>
          Page {page} of {totalPages}
        </span>
        {page < totalPages ? (
          <Link
            className="neo-button neo-press neo-ghost"
            href={hrefFor(page + 1)}
          >
            next
          </Link>
        ) : (
          <span aria-disabled="true">next</span>
        )}
      </nav>
      {me && (
        <Card className="sticky bottom-4 z-20 ml-auto sm:max-w-xs bg-(--neo-yellow) p-3 font-bold">
          your rank #{me.rank} · {formatXp(me.totalXp)}
        </Card>
      )}
    </div>
  );
}
