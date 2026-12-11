"use client";
import { Award } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PhotoGrid } from "@/components/overlays";
import { Card, Empty, Loading, PageHeader, SectionTitle } from "@/components/ui";
import { useRows, useTable } from "@/lib/hooks";

export default function PortfolioPage() {
  const photos = useTable("photos");
  const projects = useRows("projects");
  const groups = useMemo(() => {
    const picked = (photos ?? []).filter((p) => p.portfolio);
    return projects.map((p) => ({ p, photos: picked.filter((x) => x.projectId === p.id) })).filter((g) => g.photos.length);
  }, [photos, projects]);
  const suggestions = (photos ?? []).filter((p) => !p.portfolio && (p.favorite || /after|completed/i.test(p.category))).slice(0, 12);
  if (!photos) return <Loading />;
  return (
    <div>
      <PageHeader title="Portfolio" subtitle="Your best finished work, ready to show customers" />
      {groups.length ? groups.map(({ p, photos: ps }) => (
        <section key={p.id} className="mb-6">
          <SectionTitle action={<Link href={`/project?id=${p.id}`} className="text-sm font-semibold hover:underline">Open job</Link>}>{p.name}</SectionTitle>
          <PhotoGrid photos={ps} />
        </section>
      )) : <Empty title="Portfolio is empty" icon={<Award size={28} />}>Open any photo and tap the award icon to add it to your portfolio.</Empty>}
      {suggestions.length > 0 && (
        <Card className="mt-6 p-4">
          <SectionTitle>Suggestions · favorites and “After” shots</SectionTitle>
          <PhotoGrid photos={suggestions} />
        </Card>
      )}
    </div>
  );
}
