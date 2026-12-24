"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { AlertTriangle } from "lucide-react";
import { selectUserCharacter, type CharacterOption } from "@/lib/api-client";
import { Alert, Avatar, Button, Card, RadioCard } from "@/components/neo";
import { SaveButton, useToast } from "@/components/y2k-dialog";

interface CharacterSelectorProps {
  readonly characters: readonly CharacterOption[];
  readonly initialCharacterId?: number | null;
  readonly apiUrl?: string;
}

export function CharacterRadioGrid({
  characters,
  selectedId,
  onSelect,
  onHoverChange,
  disabled = false,
  label = "pick your character",
  columns = "grid-cols-1 gap-3 sm:grid-cols-2",
}: Readonly<{
  characters: readonly CharacterOption[];
  selectedId: number | null;
  onSelect: (character: CharacterOption) => void;
  onHoverChange?: (character: CharacterOption | null) => void;
  disabled?: boolean;
  label?: string;
  columns?: string;
}>) {
  const group = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`grid ${columns}`}>
      {characters.map((char) => (
        <div
          key={char.id}
          className="min-w-0"
          onMouseEnter={() => onHoverChange?.(char)}
          onMouseLeave={() => onHoverChange?.(null)}
        >
          <RadioCard
            name={group}
            value={char.id}
            checked={selectedId === char.id}
            disabled={disabled}
            onChange={() => onSelect(char)}
            onFocus={() => onHoverChange?.(char)}
            onBlur={() => onHoverChange?.(null)}
            className="h-full w-full justify-start p-3 wrap-anywhere"
            label={
              <>
                <Avatar name={char.name} src={char.imageUrl ?? undefined} />
                <span className="min-w-0 flex-1">
                  {char.name}
                  {char.description && (
                    <span className="block text-sm font-normal">
                      {char.description}
                    </span>
                  )}
                </span>
              </>
            }
          />
        </div>
      ))}
    </div>
  );
}

export function CharacterSelector({
  characters,
  initialCharacterId = null,
  apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
}: CharacterSelectorProps) {
  const { getToken } = useAuth();
  const { push } = useToast();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(
    initialCharacterId,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (selectedId === null) return;
    setIsLoading(true);
    setError(null);

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain authentication session token");
      }

      await selectUserCharacter(apiUrl, token, selectedId);
      push("Character updated.");
      router.refresh();
    } catch {
      setError("Character could not be saved. Try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-pixel text-[11px] leading-relaxed">
          Change Character
        </h2>
        <p className="font-body text-sm font-bold text-muted-foreground">
          Pick a new identity for your learning journey — your XP, Badges and
          progress stay the same.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 border-2 border-border bg-btn-danger p-3 text-white shadow-[2px_2px_0_var(--border)]"
        >
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          <p className="font-body text-sm font-bold">{error}</p>
        </div>
      )}

      <CharacterRadioGrid
        characters={characters}
        selectedId={selectedId}
        onSelect={(character) => {
          setSelectedId(character.id);
          setError(null);
        }}
        disabled={isLoading}
        label="Change Character"
        columns="grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      />

      <div className="flex items-center justify-end">
        <SaveButton
          busy={isLoading}
          onClick={handleSave}
          disabled={selectedId === null || isLoading}
        >
          SAVE CHARACTER
        </SaveButton>
      </div>
    </div>
  );
}

export function CharacterPicker({
  characters,
  apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
  initialSelectedId = null,
  initialLoading = false,
  initialError = null,
}: Readonly<{
  characters: readonly CharacterOption[];
  apiUrl?: string;
  initialSelectedId?: number | null;
  initialLoading?: boolean;
  initialError?: string | null;
}>) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(
    initialSelectedId,
  );
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [error, setError] = useState<string | null>(initialError);

  const activeChar =
    characters.find((c) => c.id === (hoveredId ?? selectedId)) ?? null;

  const handleConfirm = async () => {
    if (!selectedId) return;
    setIsLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain authentication session token");
      }
      await selectUserCharacter(apiUrl, token, selectedId);
      router.push("/map");
      router.refresh();
    } catch {
      setError("Character could not be saved. Try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <CharacterRadioGrid
          characters={characters}
          selectedId={selectedId}
          onSelect={(character) => {
            setSelectedId(character.id);
            setError(null);
          }}
          disabled={isLoading}
          onHoverChange={(character) => setHoveredId(character?.id ?? null)}
        />
        <Card flat className="space-y-4 bg-(--neo-lavender) text-center">
          <h2 className="text-xl">preview</h2>
          {activeChar ? (
            <>
              <Avatar
                name={activeChar.name}
                src={activeChar.imageUrl ?? undefined}
              />
              <p className="font-bold">{activeChar.name}</p>
              <p>{activeChar.description}</p>
            </>
          ) : (
            <p>select a character to preview</p>
          )}
        </Card>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end">
        <Button disabled={!selectedId || isLoading} onClick={handleConfirm}>
          {isLoading ? "saving…" : "confirm character"}
        </Button>
      </div>
    </div>
  );
}
