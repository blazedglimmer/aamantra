// Finds interface text written directly in a screen file (PRD §3: "UI strings are externalised from day
// one"). Used by test/unit/ui-text.test.ts. Reads the syntax tree, so it sees text in markup, attributes,
// conditions, templates and constants alike.
import ts from "typescript";

export type Found = { kind: "markup" | "string" | "template"; text: string; line: number; node: ts.Node };
const LETTER = /\p{L}/u;
// Attributes and properties that hold code, never words.
const CODE_ATTR = /^(className|cls|href|src|srcDoc|id|key|name|type|value|defaultValue|htmlFor|action|method|sandbox|role|scope|lang|dir|rel|target|accept|inputMode|autoComplete|autoCapitalize|loading|width|height|viewBox|d|fill|stroke\w*|x|y|rx|r|cx|cy|variant|current|step|aria-(labelledby|describedby|current|live|hidden|pressed|controls|expanded))$/;
const CODE_PROP = /^(className|cls|href|id|key|name|type|pack|lang|alg)$/;
const CODE_CALL = /^(import|require|requireUserPage|redirect|revalidatePath|replace|fetch|addEventListener|removeEventListener|dispatchEvent|getItem|setItem|removeItem|createElement|getContext|toBlob|toLocaleString|toLocaleDateString|includes|startsWith|endsWith|split|join|padStart|test|exec|match|getElementById|querySelector|cookie|log|error|CustomEvent|listReports|formatDateShort|run|upload|then)$/;
/** Words for people: a phrase, or one capitalised word; not a class list, a path, an identifier or a code. */
export function looksLikeText(s: string) {
  if (!LETTER.test(s)) return false;
  const t = s.trim();
  if (/^(use client|use server)$/.test(t) || /^[\w-]+(\/[\w.+*-]+)+$/.test(t) || /^(https?:|mailto:|tel:|data:|\/|#|\?|&|\.)/.test(t)) return false;
  if (/[^\p{ASCII}]/u.test(t.replace(/[·…–—←→↑↓≥≤×₹“”‘’]/g, ""))) return true; // words in another script
  if (/\s|\(/.test(t)) return true;
  return /^[A-Z][a-z]+[.!?:…]?$/.test(t) || /^[A-Z][a-z]+-[a-z]+$/.test(t);
}

// A template holds words if one of its fixed parts has a word standing by itself: `Move ${x} up`.
const templateHasWords = (parts: string[]) => looksLikeText(parts.join("0")) && parts.some((p, i) => /[^\p{ASCII}]*\p{L}{2,}/u.test(p) && (/(^|\s)\p{L}{2,}:?\s/u.test(p) || (i > 0 && /\s\(?\p{L}{2,}/u.test(p))));

export function findText(file: string, source: string): Found[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), out: Found[] = [];
  const inCode = (n: ts.Node): boolean => {
    let inside = true; // still a direct argument: not inside a function that is passed on
    for (let c = n, p = n.parent; p; c = p, p = p.parent) {
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isTypeNode(p) || ts.isExternalModuleReference(p)) return true;
      if (ts.isJsxAttribute(p)) return CODE_ATTR.test(p.name.getText(sf));
      if (ts.isJsxElement(p) || ts.isJsxFragment(p)) return false;
      if (ts.isPropertyAssignment(p) && (p.name === c || CODE_PROP.test(p.name.getText(sf)))) return true;
      if (ts.isElementAccessExpression(p) && p.argumentExpression === c) return true;
      if (ts.isCaseClause(p) && p.expression === c) return true;
      if (ts.isBinaryExpression(p) && /^[=!]==?$|^in$/.test(p.operatorToken.getText(sf))) return true;
      if (ts.isFunctionLike(p)) inside = false;
      if (inside && (ts.isCallExpression(p) || ts.isNewExpression(p))) {
        const e = p.expression, name = ts.isPropertyAccessExpression(e) ? e.name.text : e.getText(sf);
        if (p.expression !== c && (CODE_CALL.test(name) || e.getText(sf) === "router.push")) return true;
      }
    }
    return false;
  };
  const add = (kind: Found["kind"], text: string, node: ts.Node) => out.push({ kind, text, node, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 });
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n)) { if (LETTER.test(n.text.replace(/&\w+;/g, ""))) add("markup", n.text, n); }
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) { if (looksLikeText(n.text) && !inCode(n)) add("string", n.text, n); }
    else if (ts.isTemplateExpression(n) && templateHasWords([n.head.text, ...n.templateSpans.map((s) => s.literal.text)]) && !inCode(n)) return void add("template", n.getText(sf), n);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
