import { TemplateEditor } from "@/features/templates/components/template-editor";
import { notFound } from "next/navigation";
interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}
export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{1,64}$/.test(id)) notFound();
  const { preview } = await searchParams;
  return <TemplateEditor id={id} initialPreview={preview === "1"} />;
}
