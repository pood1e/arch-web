/**
 * 解析顶层 JSON 对象时剥离可选的 `$schema` 元字段，其余字段仍由 Protobuf 严格校验。
 */
export function stripJsonSchema(raw: string): string {
  const parsed: unknown = JSON.parse(raw);
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "$schema" in parsed) {
    const { $schema: _, ...rest } = parsed as Record<string, unknown>;
    return JSON.stringify(rest);
  }
  return raw;
}
