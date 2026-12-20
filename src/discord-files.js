const MAX_ATTACHMENT_BYTES = 7.5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  ".txt", ".md", ".markdown", ".json", ".js", ".mjs", ".cjs", ".ts", ".tsx",
  ".py", ".java", ".rs", ".go", ".html", ".css", ".csv", ".yml", ".yaml",
  ".xml", ".sql", ".sh", ".toml", ".ini", ".log"
]);

export function buildDiscordFileAttachment({ filename, content } = {}) {
  const rawName = String(filename ?? "").trim().replace(/\\/g, "/").split("/").pop();
  const safeName = String(rawName ?? "").replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/^\.+/, "").trim().slice(0, 100);
  if (!safeName || safeName === "." || safeName === "..") throw new Error("اسم الملف غير صالح.");
  const dot = safeName.lastIndexOf(".");
  const extension = dot >= 0 ? safeName.slice(dot).toLowerCase() : "";
  if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error("امتداد الملف غير مدعوم. استخدم ملفًا نصيًا أو برمجيًا.");
  if (typeof content !== "string" || !content.trim()) throw new Error("محتوى الملف فاضي أو غير نصي.");
  const attachment = Buffer.from(content, "utf8");
  if (attachment.byteLength > MAX_ATTACHMENT_BYTES) throw new Error("حجم الملف يتجاوز حد ASTRO الآمن البالغ 7.5 MiB.");
  return { attachment, name: safeName };
}
