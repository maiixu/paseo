import "katex/dist/katex.min.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { afterEach, beforeEach, expect, it } from "vitest";
import { applyRootUiFont } from "@/appearance/apply-root-font.web";
import { createAssistantSelectionClipboardContent } from "@/assistant-selection-copy/content.web";
import { ToastProvider } from "@/contexts/toast-context";
import { i18n } from "@/i18n/i18next";
import { darkTheme, lightTheme } from "@/styles/theme";
import { MarkdownRenderer, type MarkdownRendererProps } from "./renderer";
import { createMarkdownStyles } from "./styles";

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;
const mathFlags = { latexMath: true };

beforeEach(async () => {
  await i18n.changeLanguage("en");
  container = document.createElement("div");
  container.dataset.testid = "assistant-message";
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient();
});

afterEach(() => {
  window.getSelection()?.removeAllRanges();
  root.unmount();
  client.clear();
  container.remove();
});

function renderMarkdown(props: MarkdownRendererProps, key?: string) {
  flushSync(() => {
    root.render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MarkdownRenderer key={key} {...props} />
        </ToastProvider>
      </QueryClientProvider>,
    );
  });
}

function renderedEquations() {
  return container.querySelectorAll(".katex > .katex-html");
}

function equationSources() {
  return Array.from(
    container.querySelectorAll('.katex annotation[encoding="application/x-tex"]'),
  ).map((element) => element.textContent?.trim());
}

it("renders inline and display TeX as KaTeX HTML and MathML", async () => {
  const inline = [
    String.raw`y \in [0, 255]`,
    String.raw`x_{\text{raw}}`,
    "f'(u) < 1",
    String.raw`u' = u + \alpha_H w_H(u)`,
  ];
  const display = [
    String.raw`y = \frac{u' - b}{w - b}`,
    String.raw`y = f_{\text{contrast}} \Big( g_{\text{gamma}}(2^{\Delta E} \cdot x_{\text{raw}}) \Big)`,
    String.raw`u'' = \frac{u' - b}{w - b}`,
    String.raw`\begin{aligned}a&=b\\c&=d\end{aligned}`,
  ];
  renderMarkdown({
    text: [
      inline.map((tex) => `$${tex}$`).join(", "),
      ...display.slice(0, 2).map((tex) => `$$${tex}$$`),
      ...display.slice(2).map((tex) => `$$\n${tex}\n$$`),
    ].join("\n\n"),
  });

  await expect.poll(equationSources).toEqual([...inline, ...display]);
  expect(renderedEquations()).toHaveLength(inline.length + display.length);
  expect(container.querySelectorAll(".katex-display")).toHaveLength(display.length);
  expect(container.querySelector(".katex-error")).toBeNull();
  expect(container.textContent).not.toContain("$");
});

it("keeps KaTeX fonts when the interface font is applied to both app roots", async () => {
  container.id = "root";
  const overlay = document.createElement("div");
  overlay.id = "overlay-root";
  overlay.innerHTML = "<span>Overlay prose</span><code data-pmono><span>Code</span></code>";
  document.body.append(overlay);

  const uiFont = "Verdana, sans-serif";
  const inline = String.raw`r \in \{0, 1\}`;
  const display = String.raw`A_i = \frac{r_i - \bar{r}}{\sigma}`;
  try {
    applyRootUiFont(uiFont);
    renderMarkdown({ text: `**Before** $${inline}$ after.\n\n$$${display}$$` });
    await expect.poll(equationSources).toEqual([inline, display]);

    expect(getComputedStyle(container.querySelector("strong")!).fontFamily).toBe(uiFont);
    expect(getComputedStyle(overlay.querySelector("span")!).fontFamily).toBe(uiFont);
    expect(getComputedStyle(overlay.querySelector("code")!).fontFamily).toBe("monospace");
    expect(getComputedStyle(overlay.querySelector("code span")!).fontFamily).toBe("monospace");

    const equations = container.querySelectorAll(".katex");
    expect(equations).toHaveLength(2);
    for (const equation of equations) {
      expect(getComputedStyle(equation).fontFamily).toContain("KaTeX_Main");
      const variable = getComputedStyle(equation.querySelector(".mathnormal")!);
      expect(variable.fontFamily).toContain("KaTeX_Math");
      expect(variable.fontStyle).toBe("italic");
    }
  } finally {
    overlay.remove();
    document.getElementById("paseo-ui-font")?.remove();
    document.documentElement.style.removeProperty("--paseo-ui-font");
  }
});

it("renders math on the first commit of a new row once the parser is warm", async () => {
  renderMarkdown({ text: "Previous message" }, "previous");
  await expect.poll(() => container.textContent).toBe("Previous message");
  renderMarkdown({ text: "New message with $x^2$" }, "new");
  expect(renderedEquations()).toHaveLength(1);
  expect(container.textContent).not.toContain("$x^2$");
});

it.each(["$100", "costs $50 to $100", "$10 and $20", "$1.50 / $2.00", "$HOME", "$PATH and $USER"])(
  "keeps %s literal",
  async (text) => {
    renderMarkdown({ text });
    await expect.poll(() => container.textContent).toBe(text);
    expect(renderedEquations()).toHaveLength(0);
  },
);

it("parses inline math next to currency and treats other LaTeX delimiters as Markdown escapes", async () => {
  renderMarkdown({
    text: String.raw`Costs $50. Then $x+1$. Also \(x\) and \[y\].`,
    softBreaks: "join",
  });
  await expect.poll(equationSources).toEqual(["x+1"]);
  expect(container.textContent).toContain("Costs $50.");
  expect(container.textContent).toContain("Also (x) and [y].");
});

it("keeps dollars in inline code and fenced code", async () => {
  renderMarkdown({ text: "`$HOME` and `$100`\n\n```sh\necho $PATH and $USER\n```" });
  await expect.poll(() => container.textContent).toContain("echo $PATH and $USER");
  expect(
    Array.from(container.querySelectorAll("code"), (code) => code.textContent).slice(0, 2),
  ).toEqual(["$HOME", "$100"]);
  expect(renderedEquations()).toHaveLength(0);
});

it("updates an unclosed streaming equation when its closing delimiter arrives", async () => {
  const partial = "Before\n\n$$\ny = x";
  renderMarkdown({ text: partial, streaming: true });
  await expect.poll(() => container.textContent).toContain("$$");
  expect(renderedEquations()).toHaveLength(0);

  renderMarkdown({ text: `${partial}\n$$`, streaming: true });
  expect(equationSources()).toEqual(["y = x"]);
  expect(renderedEquations()).toHaveLength(1);
  expect(container.textContent).not.toContain("$$");
});

it.each([darkTheme, lightTheme])(
  "styles and scrolls math in the $colorScheme theme",
  async (theme) => {
    container.style.width = "200px";
    const tex = Array.from({ length: 45 }, () => "x").join("+");
    flushSync(() => {
      root.render(
        <EnrichedMarkdownText
          markdown={`Inline $x+1$\n\n$$${tex}$$`}
          md4cFlags={mathFlags}
          {...createMarkdownStyles(theme, { blockGap: 16 })}
        />,
      );
    });
    await expect.poll(equationSources).toEqual(["x+1", tex]);
    const [inline, display] = Array.from(container.querySelectorAll<HTMLElement>('[role="math"]'));
    const glyphs = display.querySelector(".katex-html")!;
    const expectedColor = document.createElement("span");
    expectedColor.style.color = theme.colors.foreground;
    expect(getComputedStyle(inline).color).toBe(expectedColor.style.color);
    expect(getComputedStyle(glyphs).color).toBe(expectedColor.style.color);
    expect(getComputedStyle(glyphs).fontFamily).toContain("KaTeX_Main");
    expect(getComputedStyle(display).overflowX).toBe("auto");
    expect(display.scrollWidth).toBeGreaterThan(display.clientWidth);
    expect(container.scrollWidth).toBe(container.clientWidth);
    display.scrollLeft = display.scrollWidth;
    expect(display.scrollLeft).toBeGreaterThan(0);
  },
);

it("copies the TeX once for selections containing inline and display math", async () => {
  const inline = String.raw`x_{\text{raw}}`;
  const display = String.raw`y = \frac{u' - b}{w - b}`;
  renderMarkdown({ text: `Before $${inline}$ after.\n\n$$${display}$$\n\nDone.` });
  await expect.poll(equationSources).toEqual([inline, display]);

  const selection = window.getSelection()!;
  selection.selectAllChildren(container);
  const content = createAssistantSelectionClipboardContent(selection);
  expect(content?.plainText).toBe(`Before $${inline}$ after.\n\n$$${display}$$\n\nDone.`);
  expect(content?.html).toContain(display);
  expect(content?.html).not.toContain("katex");

  const glyph = container.querySelector(".katex-html .mord.mathnormal")!.firstChild!;
  selection.setBaseAndExtent(glyph, 0, glyph, 1);
  expect(createAssistantSelectionClipboardContent(selection)?.plainText).toBe(`$${inline}$`);
});
