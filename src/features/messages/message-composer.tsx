"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CopySimple, EnvelopeSimple, LinkedinLogo, MagicWand, WhatsappLogo } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/components/ui/form-field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, trackEvent } from "@/lib/api";

const TONES = ["friendly", "professional", "casual", "enthusiastic"] as const;
const PLATFORMS = { whatsapp: "WhatsApp", linkedin: "LinkedIn", email: "Email" } as const;
type Platform = keyof typeof PLATFORMS;

interface Generated {
  message: { subject?: string; body: string; shareLinks: Record<Platform, string> };
  source: string;
}

/** Links are rebuilt from the text on screen, so edits are what gets shared. */
function shareLink(platform: Platform, subject: string, body: string, fallback: string): string {
  if (platform === "whatsapp") return `https://wa.me/?text=${encodeURIComponent(body)}`;
  if (platform === "email") return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return fallback;
}

export function MessageComposer({ jobId }: { jobId: string }) {
  const [platform, setPlatform] = useState<Platform>("whatsapp");
  const [tone, setTone] = useState<(typeof TONES)[number]>("friendly");
  const [recipientName, setRecipientName] = useState("");
  const [draft, setDraft] = useState<{ subject: string; body: string; links: Record<Platform, string>; platform: Platform } | null>(null);

  const generate = useMutation({
    mutationFn: () => api<Generated>("/api/messages/generate", {
      method: "POST",
      body: { jobId, tone, platform, customContext: recipientName.trim() ? { recipientName: recipientName.trim() } : undefined },
    }),
    onSuccess: ({ message }) => setDraft({ subject: message.subject ?? "", body: message.body, links: message.shareLinks, platform }),
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.body);
      toast.success("Message copied");
      trackEvent("MESSAGE_COPIED", jobId, { platform: draft.platform });
    } catch {
      toast.error("Your browser blocked copying. Select the text and copy it instead.");
    }
  }

  const ShareIcon = { whatsapp: WhatsappLogo, linkedin: LinkedinLogo, email: EnvelopeSimple }[draft?.platform ?? platform];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Send with">
          {(props) => (
            <NativeSelect {...props} value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {Object.entries(PLATFORMS).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          )}
        </Field>
        <Field label="Tone">
          {(props) => (
            <NativeSelect {...props} value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
              {TONES.map((value) => <NativeSelectOption key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</NativeSelectOption>)}
            </NativeSelect>
          )}
        </Field>
        <TextField label="Their name (optional)" value={recipientName} maxLength={200} onChange={(e) => setRecipientName(e.target.value)} />
      </div>
      <Button variant={draft ? "outline" : "default"} onClick={() => generate.mutate()} disabled={generate.isPending}>
        <MagicWand weight="duotone" aria-hidden />{generate.isPending ? "Writing…" : draft ? "Write another" : "Write a message"}
      </Button>
      {draft && (
        <div className="space-y-3">
          {draft.platform === "email" && <TextField label="Subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />}
          <Field label="Message">
            {(props) => <Textarea {...props} rows={9} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href={shareLink(draft.platform, draft.subject, draft.body, draft.links[draft.platform])} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("SHARE_CLICKED", jobId, { platform: draft.platform })}>
                <ShareIcon weight="fill" aria-hidden />Open {PLATFORMS[draft.platform]}
              </a>
            </Button>
            <Button variant="outline" onClick={() => void copy()}><CopySimple weight="duotone" aria-hidden />Copy</Button>
          </div>
          {draft.platform === "linkedin" && <p className="text-xs text-muted-foreground">LinkedIn can&apos;t be sent the text, so copy the message and paste it there.</p>}
        </div>
      )}
    </div>
  );
}
