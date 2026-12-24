export default function Loading() {
  return (
    <output
      aria-label="Loading"
      className="flex-1 flex items-center justify-center p-10"
    >
      <div className="h-8 w-8 rounded-full border-2 border-(--neo-ink) border-t-(--neo-coral) motion-safe:animate-spin" />
    </output>
  );
}
