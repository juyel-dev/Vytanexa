export const ADMIN_PAGE_SIZE = 25;

export function parseAdminPage(value?: string | string[]): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function clampAdminPage(page: number, totalItems: number, pageSize = ADMIN_PAGE_SIZE): number {
  const totalPages = Math.max(1, Math.ceil(Math.max(0, totalItems) / pageSize));
  return Math.min(Math.max(1, page), totalPages);
}

export function getAdminPageRange(page: number, pageSize = ADMIN_PAGE_SIZE): { from: number; to: number } {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}
