"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "./input";

interface SearchBarProps extends Omit<React.ComponentProps<typeof Input>, "value" | "defaultValue" | "onChange" | "type"> {
    /** Leave out to let the bar keep its own value */
    value?: string;
    defaultValue?: string;
    onSearch?: (value: string) => void;
}

export function SearchBar({ value, defaultValue = "", onSearch, className, placeholder = "Search", ...props }: SearchBarProps) {
    const [own, setOwn] = useState(defaultValue);
    const inputRef = useRef<HTMLInputElement>(null);
    const text = value ?? own;

    const update = (next: string) => {
        setOwn(next);
        onSearch?.(next);
    };

    return (
        <div className={cn("relative w-full max-w-sm", className)}>
            <MagnifyingGlass size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
                aria-label={placeholder}
                placeholder={placeholder}
                {...props}
                ref={inputRef}
                value={text}
                onChange={(e) => update(e.target.value)}
                className="rounded-full px-11"
            />
            {text && (
                <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                        update("");
                        inputRef.current?.focus();
                    }}
                    className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent"
                >
                    <X size={15} weight="bold" aria-hidden />
                </button>
            )}
        </div>
    );
}
