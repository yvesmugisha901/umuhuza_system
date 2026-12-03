import { z } from 'zod';

const schema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function paging(query) {
  const { page, pageSize } = schema.parse(query);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
