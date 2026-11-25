import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tone = "primary" | "income" | "expense";

const toneStyles: Record<Tone, { icon: string; value: string }> = {
  primary: {
    icon: "bg-primary/10 text-primary",
    value: "text-foreground",
  },
  income: {
    icon: "bg-emerald-100 text-emerald-700",
    value: "text-emerald-600",
  },
  expense: {
    icon: "bg-rose-100 text-rose-700",
    value: "text-rose-600",
  },
};

interface SummaryCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
}

export function SummaryCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  hint,
}: SummaryCardProps) {
  const styles = toneStyles[tone];

  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </p>
          <p
            className={cn(
              "mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl",
              styles.value
            )}
          >
            {formatRupiah(value)}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          )}
        </div>
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            styles.icon
          )}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </Card>
  );
}
