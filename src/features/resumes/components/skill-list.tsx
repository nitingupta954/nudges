import { CheckCircle, MinusCircle } from "@phosphor-icons/react";
import { titleCase } from "@/lib/format";

export function SkillList({ label, skills, matched }: { label: string; skills: string[]; matched: boolean }) {
  if (skills.length === 0) return null;
  const SkillIcon = matched ? CheckCircle : MinusCircle;
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
      <ul className="flex flex-wrap gap-1.5">
        {skills.map((skill) => <li key={skill} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"><SkillIcon size={14} weight="fill" className={matched ? "text-success" : "text-muted-foreground"} aria-hidden />{titleCase(skill)}</li>)}
      </ul>
    </div>
  );
}
