export type ChangeLike = { path: string; status: "new" | "edit"; added: number; removed: number };

export type DiffLine = { t: "eq" | "add" | "del"; s: string; a?: number; b?: number };

function split(s: string): string[] {
  if (!s) return [];
  const l = s.split("\n");
  if (l[l.length - 1] === "") l.pop();
  return l;
}

export function diffLines(oldS: string, newS: string): DiffLine[] {
  const A = split(oldS);
  const B = split(newS);
  let s = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let ea = A.length;
  let eb = B.length;
  while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) {
    ea--;
    eb--;
  }
  const a = A.slice(s, ea);
  const b = B.slice(s, eb);
  const mid: { t: "eq" | "add" | "del"; s: string }[] = [];
  if (a.length * b.length > 3_000_000) {
    a.forEach((x) => mid.push({ t: "del", s: x }));
    b.forEach((x) => mid.push({ t: "add", s: x }));
  } else {
    const n = a.length;
    const m = b.length;
    const w = m + 1;
    const dp = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        mid.push({ t: "eq", s: a[i] });
        i++;
        j++;
      } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) {
        mid.push({ t: "del", s: a[i++] });
      } else {
        mid.push({ t: "add", s: b[j++] });
      }
    }
    while (i < n) mid.push({ t: "del", s: a[i++] });
    while (j < m) mid.push({ t: "add", s: b[j++] });
  }
  const all: { t: "eq" | "add" | "del"; s: string }[] = [
    ...A.slice(0, s).map((x) => ({ t: "eq" as const, s: x })),
    ...mid,
    ...A.slice(ea).map((x) => ({ t: "eq" as const, s: x })),
  ];
  let ln = 1;
  let rn = 1;
  return all.map((l) => {
    if (l.t === "eq") return { ...l, a: ln++, b: rn++ };
    if (l.t === "del") return { ...l, a: ln++ };
    return { ...l, b: rn++ };
  });
}

export function diffStat(oldS: string, newS: string): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const l of diffLines(oldS, newS)) {
    if (l.t === "add") added++;
    else if (l.t === "del") removed++;
  }
  return { added, removed };
}

/** 変更行の前後 ctx 行だけを残す。省略箇所は null */
export function foldDiff(lines: DiffLine[], ctx = 3): (DiffLine | null)[] {
  const keep = new Array<boolean>(lines.length).fill(false);
  lines.forEach((l, i) => {
    if (l.t === "eq") return;
    for (let k = Math.max(0, i - ctx); k <= Math.min(lines.length - 1, i + ctx); k++) keep[k] = true;
  });
  const out: (DiffLine | null)[] = [];
  lines.forEach((l, i) => {
    if (keep[i]) out.push(l);
    else if (out[out.length - 1] !== null) out.push(null);
  });
  return out;
}
