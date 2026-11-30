import { TemplateEditor } from "@/features/templates/components/template-editor";
interface PageProps {
  searchParams: Promise<{ from?: string }>;
}
export default async function Page({ searchParams }: PageProps) {
  const { from } = await searchParams;
  return (
    <TemplateEditor
      cloneId={from && /^[A-Za-z0-9]{1,64}$/.test(from) ? from : undefined}
    />
  );
}
