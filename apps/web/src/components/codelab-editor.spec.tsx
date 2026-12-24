import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

import {
  ActivityPanel,
  AttemptPanel,
  CodeEditor,
  CodelabEditor,
  OutputPanel,
  RunControls,
} from "./codelab-editor";

const cleanRun = {
  stdout: "Hello, world!\n",
  stderr: "",
  exitCode: 0,
  executionTimeMs: 42,
  requestDurationMs: 120,
  failureType: "none" as const,
};

describe("OutputPanel", () => {
  it("shows the run time and stdout for a clean exit", () => {
    const markup = renderToStaticMarkup(
      <OutputPanel result={cleanRun} learnerElapsedTimeMs={130} />,
    );

    expect(markup).toContain("Ran in 42ms");
    expect(markup).toContain("Hello, world!");
    expect(markup).not.toContain("Program produced no output.");
  });

  it("shows the exit code and labels standard error", () => {
    const markup = renderToStaticMarkup(
      <OutputPanel
        learnerElapsedTimeMs={130}
        result={{
          ...cleanRun,
          stdout: "",
          stderr: "Traceback: boom",
          exitCode: 1,
          failureType: "runtime",
        }}
      />,
    );

    expect(markup).toContain("Program exited with code 1");
    expect(markup).toContain("Traceback: boom");
    expect(markup).toContain("Standard error");
    expect(markup).not.toContain("Program produced no output.");
  });

  it("shows the empty-output copy when nothing was printed", () => {
    const markup = renderToStaticMarkup(
      <OutputPanel
        result={{ ...cleanRun, stdout: "", stderr: "" }}
        learnerElapsedTimeMs={130}
      />,
    );

    expect(markup).toContain("Ran in 42ms");
    expect(markup).toContain("Program produced no output.");
  });
});

describe("CodeEditor", () => {
  it("renders a line-number gutter beside the editable code", () => {
    const markup = renderToStaticMarkup(
      <CodeEditor
        id="code-input"
        label="Code"
        value={'print("a")\nprint("b")'}
        onChange={() => {}}
      />,
    );

    expect(markup).toContain('data-testid="code-gutter"');
    // Two lines of code, numbered 1 and 2.
    expect(markup).toContain(">1</div>");
    expect(markup).toContain(">2</div>");
    expect(markup).toContain('aria-label="Code"');
    expect(markup).toContain("print(&quot;a&quot;)");
  });

  it("keeps the editor at least 256px high", () => {
    const markup = renderToStaticMarkup(
      <CodeEditor id="code-input" label="Code" value="x" onChange={() => {}} />,
    );

    expect(markup).toContain("height:256px");
  });

  it("gives the gutter the same height as the code so the numbers scroll with it", () => {
    const lines = Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n");
    const markup = renderToStaticMarkup(
      <CodeEditor
        id="code-input"
        label="Code"
        value={lines}
        onChange={() => {}}
      />,
    );

    // The editor caps at 640px; both boxes carry that height, so the gutter
    // overflows and its scroll offset can track the textarea's.
    expect(markup).toContain("height:640px");
    expect(markup.match(/height:640px/g)).toHaveLength(2);
    expect(markup).toContain(">40</div>");
  });

  it("keeps one logical line on one visual row", () => {
    const markup = renderToStaticMarkup(
      <CodeEditor id="code-input" label="Code" value="x" onChange={() => {}} />,
    );

    expect(markup).toContain('wrap="off"');
  });
});

describe("RunControls", () => {
  it("enables run and shows no progress bar while idle", () => {
    const markup = renderToStaticMarkup(
      <RunControls isRunning={false} onRun={() => {}} onReset={() => {}} />,
    );

    expect(markup).toContain(">run</button>");
    expect(markup).not.toContain("running");
    expect(markup).not.toContain("<progress");
    // The button classes mention "disabled:" — match the attribute itself.
    expect(markup).not.toMatch(/<button[^>]*\sdisabled=""/);
  });

  it("disables run and shows the progress bar while running", () => {
    const markup = renderToStaticMarkup(
      <RunControls isRunning onRun={() => {}} onReset={() => {}} />,
    );

    expect(markup).toContain("running…");
    expect(markup).toMatch(/<button[^>]*\sdisabled=""/);
    expect(markup).toContain("<progress");
    expect(markup).toContain("Running your code");
  });

  it("keeps the busy-state live region mounted so the change is announced", () => {
    const idle = renderToStaticMarkup(
      <RunControls isRunning={false} onRun={() => {}} onReset={() => {}} />,
    );

    expect(idle).toContain('aria-live="polite"');
  });

  it("offers the grading button only for a coding activity", () => {
    const withActivity = renderToStaticMarkup(
      <RunControls
        isRunning={false}
        canSubmit
        onRun={() => {}}
        onSubmit={() => {}}
        onReset={() => {}}
      />,
    );
    const withoutActivity = renderToStaticMarkup(
      <RunControls isRunning={false} onRun={() => {}} onReset={() => {}} />,
    );

    expect(withActivity).toContain("submit for grading");
    expect(withoutActivity).not.toContain("submit for grading");
  });
});

describe("ActivityPanel and AttemptPanel", () => {
  it("shows the activity prompt and the graded result", () => {
    const activity = renderToStaticMarkup(
      <ActivityPanel
        activity={{
          id: 4,
          stageId: 2,
          title: "Reverse a string",
          prompt: "Return the reversed input.",
          language: "python",
          starterCode: "def reverse(s):\n    pass",
          difficulty: "beginner",
          objectives: { programming: ["Loops"], security: [] },
          provenance: null,
          visibleExamples: [{ input: "abc", expected: "cba" }],
          passingScore: 80,
          xpReward: 40,
        }}
      />,
    );
    const attempt = renderToStaticMarkup(
      <AttemptPanel
        attempt={{
          id: "8f0f5a2c-0f5a-4c2b-9c1a-2b3c4d5e6f70",
          activityId: 4,
          score: 100,
          passed: true,
          errorCategory: "none",
          checksPassed: 2,
          checksTotal: 2,
          visibleResults: [
            { input: "abc", expected: "cba", actual: "cba", passed: true },
          ],
          elapsedMs: 120,
          xpAwarded: 40,
          code: "def reverse(s):\n    return s[::-1]",
          submittedAt: "2026-10-21T00:00:00.000Z",
        }}
      />,
    );

    expect(activity).toContain("coding activity");
    expect(activity).toContain("Return the reversed input.");
    expect(attempt).toContain("graded result");
    expect(attempt).toContain("Passed");
    expect(attempt).toContain("40 XP");
  });
});

describe("CodelabEditor", () => {
  it("renders the Codelab with every language and the code field", () => {
    const markup = renderToStaticMarkup(
      <CodelabEditor apiUrl="http://localhost:3001" />,
    );

    expect(markup).toMatch(/<h1[^>]*>codelab<\/h1>/);
    expect(markup).toContain("Python");
    expect(markup).toContain("JavaScript");
    expect(markup).toContain("C++");
    expect(markup).toContain("Java");
    expect(markup).toContain(
      "Standard input (optional — for programs that read input)",
    );
    expect(markup).toContain('aria-label="Code"');
    expect(markup).toContain(">run</button>");
    expect(markup).toContain("reset");
  });

  it("opens on the language the learner asked for", () => {
    const markup = renderToStaticMarkup(
      <CodelabEditor
        apiUrl="http://localhost:3001"
        initialLanguage="java"
        initialCode="public class Main {}"
      />,
    );

    expect(markup).toContain('<option value="java" selected="">Java</option>');
  });

  it("keeps the live region mounted so the run result is announced", () => {
    const markup = renderToStaticMarkup(
      <CodelabEditor apiUrl="http://localhost:3001" />,
    );

    expect(markup).toContain('aria-live="polite"');
  });
});
