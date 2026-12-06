export interface KaTeXInstance {
    renderToString(expression: string, options?: {
        displayMode?: boolean;
        throwOnError?: boolean;
        trust?: boolean;
        output?: 'html' | 'mathml' | 'htmlAndMathml';
    }): string;
}
export declare function loadKaTeX(): KaTeXInstance;
//# sourceMappingURL=katex.d.ts.map