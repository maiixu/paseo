import { afterEach, expect, it, vi } from "vitest";
import { applyRootUiFont } from "./apply-root-font.web";

function stubDocument() {
  const style = { id: "", textContent: "" };
  const setProperty = vi.fn();
  const appendChild = vi.fn();
  vi.stubGlobal("document", {
    documentElement: { style: { setProperty } },
    getElementById: vi.fn(() => (style.id ? style : null)),
    createElement: vi.fn(() => style),
    head: { appendChild },
  });
  return { style, setProperty, appendChild };
}

afterEach(() => vi.unstubAllGlobals());

it("injects the stylesheet once and updates the font variable on each change", () => {
  const { style, setProperty, appendChild } = stubDocument();

  applyRootUiFont('  "Open Sans",\nsans-serif  ');
  applyRootUiFont("Verdana, sans-serif");

  expect(setProperty.mock.calls).toEqual([
    ["--paseo-ui-font", '"Open Sans", sans-serif'],
    ["--paseo-ui-font", "Verdana, sans-serif"],
  ]);
  expect(appendChild).toHaveBeenCalledExactlyOnceWith(style);
  expect(style.id).toBe("paseo-ui-font");
  expect(style.textContent).toContain("font-family:var(--paseo-ui-font)");
});

it("ignores font values that are empty after sanitization", () => {
  const { setProperty, appendChild } = stubDocument();

  applyRootUiFont(" <>\n{}(); ");

  expect(setProperty).not.toHaveBeenCalled();
  expect(appendChild).not.toHaveBeenCalled();
});
