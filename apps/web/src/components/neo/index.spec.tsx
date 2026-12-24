// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  Button,
  Avatar,
  Input,
  Textarea,
  Select,
  Checkbox,
  RadioCard,
  Dialog,
  ConfirmDialog,
} from ".";

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});
async function render(node: ReactNode) {
  await act(async () => root.render(node));
}

it("blocks clicks while disabled or loading", async () => {
  const click = vi.fn();
  await render(
    <>
      <Button disabled onClick={click}>
        cancel
      </Button>
      <Button loading onClick={click}>
        save
      </Button>
    </>,
  );
  const buttons = document.querySelectorAll("button");
  expect(buttons.length).toBe(2);
  buttons.forEach((button) => button.click());
  expect(click).not.toHaveBeenCalled();
  expect(buttons[1]?.getAttribute("aria-busy")).toBe("true");
});

it("associates labels and submits native values", async () => {
  await render(
    <form>
      <Input label="name" name="name" defaultValue="Ada" />
      <Textarea label="bio" name="bio" defaultValue="hello" />
      <Select label="zone" name="zone" defaultValue="web">
        <option>web</option>
      </Select>
      <Checkbox label="share" name="share" defaultChecked value="yes" />
      <RadioCard label="easy" name="level" defaultChecked value="1" />
    </form>,
  );
  const form = document.querySelector("form")!;
  expect(
    Array.from(form.querySelectorAll("label"), (label) =>
      label.control?.getAttribute("name"),
    ),
  ).toEqual(["name", "bio", "zone", "share", "level"]);
  expect(Object.fromEntries(new FormData(form))).toEqual({
    name: "Ada",
    bio: "hello",
    zone: "web",
    share: "yes",
    level: "1",
  });
});

it("opens and closes a dialog", async () => {
  const change = vi.fn();
  const modal = (open: boolean) => (
    <Dialog open={open} onOpenChange={change} title="details">
      hello
    </Dialog>
  );
  await render(modal(false));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  await render(modal(true));
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    "hello",
  );
  act(() =>
    document.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click(),
  );
  expect(change).toHaveBeenCalledWith(false);
});

it.each(["cancel", "confirm"])("handles %s independently", async (action) => {
  const confirm = vi.fn(),
    change = vi.fn();
  await render(
    <ConfirmDialog
      title="reset"
      message="Reset progress?"
      open
      onOpenChange={change}
      onConfirm={confirm}
    />,
  );
  const button = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent === action,
  )!;
  act(() => button.click());
  expect(confirm).toHaveBeenCalledTimes(action === "confirm" ? 1 : 0);
  expect(change).toHaveBeenCalledWith(false);
});

it("shows the initial when an avatar fails and retries a new source", async () => {
  await render(<Avatar name=" Ada" src="/missing.png" />);
  const image = document.querySelector("img")!;
  expect(image.getAttribute("src")).toBe("/missing.png");
  act(() => {
    image.dispatchEvent(new Event("error"));
  });
  expect(document.querySelector("img:not([hidden])")).toBeNull();
  expect(document.body.textContent).toBe("A");

  await render(<Avatar name=" Ada" src="/ada.png" />);
  expect(document.querySelector("img:not([hidden])")?.getAttribute("src")).toBe(
    "/ada.png",
  );
});
