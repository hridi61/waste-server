export const getPagination = (q: any) => {
  const page = Math.max(parseInt(q.page) || 1, 1);
  const limit = Math.min(parseInt(q.limit) || 10, 100);
  return { page, limit, skip: (page - 1) * limit };
};