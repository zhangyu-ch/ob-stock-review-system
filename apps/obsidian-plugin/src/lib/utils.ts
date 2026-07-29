function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
}

function formatTimezoneOffset(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  return `${sign}${padTwo(Math.floor(absolute / 60))}:${padTwo(absolute % 60)}`;
}

export function today(): string {
  return formatLocalDate(new Date());
}

export function nowIso(): string {
  const date = new Date();
  return `${formatLocalDate(date)}T${padTwo(date.getHours())}:${padTwo(date.getMinutes())}:${padTwo(date.getSeconds())}${formatTimezoneOffset(date)}`;
}

export function uid(prefix: string): string {
  const random = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  return `${prefix}-${random.replaceAll("-", "")}`;
}

export function sanitizeFilename(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|#^\[\]]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .trim()
    .replace(/[. ]+$/g, "") || "记录";
}

export function asLink(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("[[") ? trimmed : `[[${trimmed}]]`;
}

export function linkTarget(value: unknown): string {
  if (typeof value !== "string") return "";
  return ((value.replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0] ?? "").split("#")[0] ?? "");
}

export function linkBasename(value: unknown): string {
  const target = linkTarget(value).replace(/\\/g, "/").replace(/\.md$/, "");
  return target.split("/").filter(Boolean).at(-1) ?? "";
}

export function formatValue(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(formatValue).join("、");
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

export function splitList(value: string): string[] {
  return value.split(/[，,;；\n]/).map((item) => item.trim()).filter(Boolean);
}

export function replaceDelimitedBlock(body: string, start: string, end: string, replacement: string): string {
  const startIndex = body.indexOf(start);
  const endIndex = body.indexOf(end);
  const block = `${start}\n${replacement.trim()}\n${end}`;
  if (startIndex >= 0 && endIndex > startIndex) {
    return body.slice(0, startIndex) + block + body.slice(endIndex + end.length);
  }
  return `${block}\n\n${body}`;
}

export interface SubjectResolution {
  filename: string;
  displayName: string;
  stockCode?: string;
}

export function resolveSubjectCandidates(subjects: unknown, scope: string): SubjectResolution {
  const candidates = Array.isArray(subjects) ? subjects : [];
  const values = candidates
    .map((item) => typeof item === "string" ? item : String(item?.display_name ?? item?.raw_text ?? ""))
    .map((item) => item.trim())
    .filter(Boolean);
  if (scope === "stock") {
    const code = values.find((item) => /^\d{6}$/.test(item));
    const name = values.find((item) => !/^\d{6}$/.test(item) && item !== "未识别标的");
    if (code && name) return { filename: `${code}-${name}`, displayName: name, stockCode: code };
    if (name) return { filename: name, displayName: name };
    if (code) return { filename: code, displayName: code, stockCode: code };
  }
  const displayName = values.find((item) => item !== "未识别标的") ?? values[0] ?? "未识别标的";
  return { filename: displayName, displayName };
}
