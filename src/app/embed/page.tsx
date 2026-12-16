import type { Metadata } from "next";
import { EmbedCalculator } from "@/components/EmbedCalculator";
import type { TaskType } from "@/lib/cost-engine";

export const metadata: Metadata = {
  title: "Embed Calculator — MeterCheck",
  description:
    "Compact embeddable LLM API cost audit calculator powered by MeterCheck.",
};

export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<{
    model?: string;
    requests?: string;
    task?: string;
    ref?: string;
  }>;
}) {
  const params = await searchParams;
  const parsedRequests = params.requests ? Number(params.requests) : undefined;

  return (
    <main className="min-h-screen bg-transparent p-2 sm:p-3">
      <EmbedCalculator
        initialModelId={params.model}
        initialRequests={parsedRequests}
        initialTaskType={params.task as TaskType | undefined}
        referrerHost={params.ref}
      />
    </main>
  );
}
