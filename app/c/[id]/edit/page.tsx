import { redirect } from "next/navigation";

export default async function EditIndex({ params }: PageProps<"/c/[id]/edit">) {
  const { id } = await params;
  redirect(`/c/${id}/edit/names`);
}
