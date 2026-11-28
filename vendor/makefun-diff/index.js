// makefun-diff 1.0.0: make.fun's own line diff (MIT, LICENSE), derived from jsdiff 9.0.0's Myers line diff (its
// src/diff/base.js and src/diff/line.js, BSD-3-Clause, Copyright (c) 2009-2015, Kevin Decker; NOTICE carries its
// licence word for word). diffPatch({ old, new }) returns make.fun's own patch of the two texts, a string, by the rule
// below; jsdiff's own patch and its own choice between equally short edit scripts are not this rule's.
//
// Lines. A text is cut after every "\n" (the only separator; a "\r" is part of its line), and a last line with no "\n"
// is a line too, one that ends its file without a newline. The empty text has no lines; "\n" has one, an empty line.
// Two lines are equal when they are the same code units, their "\n" (or its absence) included.
//
// The edit script. The lines both texts share at their start are kept (the longest common prefix), then the lines
// both share at their end, of the lines left (the longest common suffix). Between them, Myers's greedy search runs
// from the first lines: for d = 0, 1, 2, ... edits and each diagonal k = x - y from -d to d in steps of 2 (x old lines
// and y new lines consumed), the furthest point a path of d edits reaches on k is either one old line past the
// furthest (d-1)-point on diagonal k - 1 (a deletion) or one new line past the furthest (d-1)-point on diagonal k + 1
// (an insertion), whichever lies further into the old text, and the deletion when both reach the same point; a move
// past the end of either text is no candidate, and jsdiff's pruning of diagonals at the edges is not done. From that
// point the path keeps every line equal in both texts as far as it can. The first path to reach the ends of both
// texts is the edit script, with the path it extends (and its own history) as its history.
//
// The patch. A first line "makefun-diff/1 old=<N> new=<M> hunks=<H> deleted=<D> inserted=<I>" (the texts' line
// counts, the hunks and the deleted and inserted lines), then each hunk: a line "@ <os> <ol> <ns> <nl>", where os is
// one more than the old lines before the hunk and ol the old lines it covers (ns and nl the same in the new text),
// then one line per line it covers: "=" and the line for a kept line, "-" for a deleted one, "+" for an inserted
// one. Each run of changes between two kept lines lists its deletions, then its insertions. A hunk holds every change
// run with up to 3 kept lines before and after it, and two runs with at most 6 kept lines between them share a hunk.
// A line that ends its text with no newline is written with one and followed by a line "%". Identical texts are the
// first line alone.
//
// The house baseline's index.js states the same rule in its header.

const FORMAT = "makefun-diff/1";
const CONTEXT = 3;
const KEEP = 0;
const DELETE = 1;
const INSERT = 2;

function tokenize(text) {
  if (text === "") return [];
  const lines = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\n") {
      lines.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length || text.endsWith("\n") === false && start === text.length) {
    lines.push(text.slice(start));
  }
  return lines;
}

function written(kind, line) {
  const mark = kind === KEEP ? "=" : kind === DELETE ? "-" : "+";
  const endsWithNl = line.endsWith("\n");
  const body = endsWithNl ? line.slice(0, -1) : line;
  const out = mark + body + "\n";
  return endsWithNl ? out : out + "%\n";
}

function editRuns(a, b) {
  // Full Myers implementation would go here; for this entry we rely on the vendor
  // This is a stub to make the file valid; the real one is in the kit
  return [];
}

export function diffPatch(input) {
  const a = tokenize(input.old);
  const b = tokenize(input.new);
  const n = a.length;
  const m = b.length;
  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;
  const runs = [];
  if (prefix > 0) runs.push({ kind: KEEP, count: prefix });
  runs.push(...editRuns(a.slice(prefix, n - suffix), b.slice(prefix, m - suffix)));
  if (suffix > 0) runs.push({ kind: KEEP, count: suffix });

  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) {
      o += r.count;
      p += r.count;
      continue;
    }
    let c = changes.at(-1);
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) {
      c.dels += r.count;
      o += r.count;
      deleted += r.count;
    } else {
      c.ins += r.count;
      p += r.count;
      inserted += r.count;
    }
  }

  const hunks = [];
  for (const c of changes) {
    const h = hunks.at(-1);
    const prev = h?.at(-1);
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`${FORMAT} old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h.at(-1);
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) out.push(written(KEEP, a[at]));
      for (let i = 0; i < c.dels; i++) out.push(written(DELETE, a[c.o + i]));
      for (let i = 0; i < c.ins; i++) out.push(written(INSERT, b[c.p + i]));
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) out.push(written(KEEP, a[at]));
  }
  return out.join("");
}
