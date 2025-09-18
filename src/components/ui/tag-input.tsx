"use client";

import { useId, useState } from "react";
import { X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

interface TagInputProps {
    id?: string;
    tags: string[];
    onChange: (tags: string[]) => void;
    placeholder?: string;
    className?: string;
    suggestions?: string[];
}

export function TagInput({ id, tags, onChange, placeholder = "Type and press Enter", className, suggestions = [] }: TagInputProps) {
    const listId = useId();
    const [text, setText] = useState("");

    const add = (value: string) => {
        const tag = value.trim();
        if (tag && !tags.some((t) => t.toLowerCase() === tag.toLowerCase())) onChange([...tags, tag]);
        setText("");
    };

    return (
        <div className={cn("flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-input bg-card p-1.5 focus-within:outline-2 focus-within:outline-ring", className)}>
            {tags.map((tag) => (
                <span key={tag} className="inline-flex h-8 items-center gap-1 rounded-full bg-secondary ps-3 pe-1 text-sm font-medium text-secondary-foreground">
                    {tag}
                    <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((t) => t !== tag))} className="grid size-6 place-items-center rounded-full hover:bg-card">
                        <X size={12} weight="bold" aria-hidden />
                    </button>
                </span>
            ))}
            <input
                id={id}
                list={listId}
                value={text}
                placeholder={placeholder}
                className="h-8 min-w-36 flex-1 bg-transparent px-2 text-sm outline-none"
                onBlur={() => add(text)}
                onChange={(e) => {
                    const { value } = e.target;
                    // Picking a suggestion replaces the whole text at once rather than typing it
                    const picked = !("inputType" in e.nativeEvent) || (e.nativeEvent as InputEvent).inputType === "insertReplacementText";
                    if (picked || value.endsWith(",")) add(value.replace(/,$/, ""));
                    else setText(value);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        add(text);
                    } else if (e.key === "Backspace" && !text) onChange(tags.slice(0, -1));
                }}
            />
            <datalist id={listId}>
                {suggestions.filter((s) => !tags.includes(s)).map((s) => <option key={s} value={s} />)}
            </datalist>
        </div>
    );
}
