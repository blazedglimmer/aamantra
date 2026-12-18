// Cache invalidation for the guest page (`use cache` + cacheTag). State changes such as unpublish
// and takedown must be visible on the next request, so tags expire immediately ({ expire: 0 }).
// Outside a Next.js runtime (unit and integration tests under plain Node) there is no cache to clear.
export const tags = {
  invitation: (invitationId: string) => `inv:${invitationId}`,
  slug: (slug: string) => `slug:${slug}`,
};

export async function invalidate(...list: string[]) {
  if (!process.env.NEXT_RUNTIME) return;
  const { revalidateTag } = await import("next/cache");
  for (const t of list) revalidateTag(t, { expire: 0 });
}
