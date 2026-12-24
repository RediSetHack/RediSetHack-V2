import { codeToHtml } from "shiki";
import Link from "next/link";
import type { RenderableBlock } from "@/lib/lesson-blocks";
import { Card } from "@/components/neo";
import {
  CopyButton,
  ImageWithFallback,
} from "@/components/lesson-block-islands";

async function highlight(code: string, language: string): Promise<string> {
  try {
    return await codeToHtml(code, {
      lang: language,
      theme: "css-variables",
    });
  } catch {
    // Unknown language to the highlighter — fall back to a plain block
    // rather than failing the page over a Stage author's typo.
    return `<pre><code>${code.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</code></pre>`;
  }
}

/**
 * Highlighting is async, so the code/exercise builders are plain async
 * functions returning JSX rather than async Components. React's static renderer
 * cannot resolve an async Component passed as an element type, so the renderer
 * `await`s these directly.
 */
async function codeBlock(
  language: string,
  content: string,
  {
    title,
    copyable = false,
  }: Readonly<{ title?: string; copyable?: boolean }> = {},
) {
  const html = await highlight(content, language);
  return (
    <Card flat className="min-w-0 p-3">
      <figure className="[&_pre]:overflow-x-auto [&_pre]:py-3 [&_pre]:text-base">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 font-bold">
          <span>{title ?? (language || "code")}</span>
          {copyable && <CopyButton content={content} />}
        </figcaption>
        {/* Shiki's own output is the highlighted markup, with token text escaped.
          The content is still untrusted: learners see admin-authored Lessons,
          but the admin review queue renders contributor drafts here too. */}
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </figure>
    </Card>
  );
}

async function exerciseBlock(
  prompt: string,
  language: string,
  starterCode: string,
  activityId?: number,
) {
  const codelabHref =
    activityId === undefined
      ? `/codelab?language=${encodeURIComponent(language)}&code=${encodeURIComponent(starterCode)}`
      : `/codelab?activity=${activityId}`;

  return (
    <Card flat className="bg-(--neo-page) p-3 sm:p-5">
      <h2 className="mb-3 text-xl">exercise</h2>
      <div className="flex flex-col gap-3">
        <p>{prompt}</p>
        {await codeBlock(language, starterCode, { title: "starter code" })}
        <Link
          className="neo-button neo-primary neo-press self-start"
          href={codelabHref}
        >
          open in codelab
        </Link>
      </div>
    </Card>
  );
}

function textBlock(content: string) {
  return <p className="whitespace-pre-wrap">{content}</p>;
}

function imageBlock(url: string, alt: string, caption?: string) {
  return (
    <figure className="space-y-2">
      <ImageWithFallback url={url} alt={alt} />
      {caption ? (
        <figcaption className="text-base text-(--neo-muted)">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** True when any block is one the renderer can't draw yet — drives the single unsupported-content dialog. */
export function hasUnsupportedBlock(
  blocks: readonly RenderableBlock[],
): boolean {
  return blocks.some((block) => block.kind === "unsupported");
}

/**
 * The one generic Lesson renderer: it switches over the block union and
 * dispatches to a builder per block type. No per-Stage components are ever
 * written — a new Stage's content is just new block data. An unsupported block
 * renders nothing on its own; the page shows one dialog for the whole Lesson.
 */
export async function renderLessonBlock(block: RenderableBlock) {
  switch (block.kind) {
    case "text":
      return textBlock(block.content);
    case "code":
      return await codeBlock(block.language, block.content, { copyable: true });
    case "exercise":
      return await exerciseBlock(
        block.prompt,
        block.language,
        block.starterCode,
        block.activityId,
      );
    case "image":
      return imageBlock(block.url, block.alt, block.caption);
    default:
      return null;
  }
}
