const canonicalStringify = (
  obj: Record<string, unknown> | undefined
): string => {
  if (!obj) return '{}';
  const keys = Object.keys(obj);
  if (keys.length === 0) return '{}';
  if (keys.length === 1) return JSON.stringify(obj);
  keys.sort();
  const sorted: Record<string, unknown> = {};
  for (const key of keys) sorted[key] = obj[key];
  return JSON.stringify(sorted);
};

export const buildRequestKey = (
  method: string,
  url: string,
  params: Record<string, unknown> | undefined,
  configId: string,
  customHeaders?: Record<string, string>,
  extra?: string
): string => {
  const base = `${method}:${configId}:${url}:${canonicalStringify(params)}:${canonicalStringify(customHeaders)}`;
  return extra ? `${base}:${extra}` : base;
};
