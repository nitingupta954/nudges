"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCompanies, useUpdateUsers, useUsers } from "@/features/admin/use-admin";
import { useAuth } from "@/features/auth/auth-context";
import { useDebounced } from "@/hooks/use-debounced";
import { errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { Role } from "@/types";

const ROLES: Record<Role, string> = { MEMBER: "Member", RECRUITER: "Recruiter", ADMIN: "Admin" };
const PAGE = 20;

function AdminUsers() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
  const [companyId, setCompanyId] = useState("");
  const { data: companies } = useCompanies();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const { data, error, refetch } = useUsers({ search: useDebounced(search), role, status, companyId, limit: PAGE, offset: page * PAGE });
  const update = useUpdateUsers();

  const resetPage = () => { setPage(0); setSelected([]); };
  const apply = (change: { role?: Role; isActive?: boolean; companyId?: string | null; approve?: true }) =>
    update.mutate({ ids: selected, ...change }, {
      onSuccess: ({ updated }) => { toast.success(`${updated} ${updated === 1 ? "account" : "accounts"} updated`); setSelected([]); },
      onError: (err) => void toast.error(errorMessage(err)),
    });

  return (
    <>
      <PageHeader title="Users" text="Let people into their company, change roles, or stop someone from signing in." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBar value={search} onSearch={(value) => { setSearch(value); resetPage(); }} placeholder="Search name or email" />
        <NativeSelect aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); resetPage(); }}><NativeSelectOption value="">All roles</NativeSelectOption>{Object.entries(ROLES).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}</NativeSelect>
        <NativeSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); resetPage(); }}><NativeSelectOption value="">Any status</NativeSelectOption><NativeSelectOption value="pending">Waiting for approval</NativeSelectOption><NativeSelectOption value="active">Active</NativeSelectOption><NativeSelectOption value="inactive">Deactivated</NativeSelectOption></NativeSelect>
        <NativeSelect aria-label="Company" value={companyId} onChange={(e) => { setCompanyId(e.target.value); resetPage(); }}><NativeSelectOption value="">All companies</NativeSelectOption>{companies?.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}</NativeSelect>
      </div>
      {selected.length > 0 && (
        <div className="glass mb-4 flex flex-wrap items-center gap-2 rounded-2xl p-3 ps-5 text-sm shadow-card">
          <span className="me-auto font-semibold" role="status">{selected.length} selected</span>
          <Button size="sm" onClick={() => apply({ approve: true })} disabled={update.isPending}>Approve</Button>
          <NativeSelect aria-label="Move to company" value="" onChange={(e) => apply({ companyId: e.target.value })}><NativeSelectOption value="" disabled>Move to company</NativeSelectOption>{companies?.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}</NativeSelect>
          {(Object.keys(ROLES) as Role[]).map((value) => <ConfirmButton key={value} title={`Make ${selected.length === 1 ? "this person" : "these people"} ${ROLES[value].toLowerCase()}?`} text="Their access changes straight away." action={`Make ${ROLES[value].toLowerCase()}`} onConfirm={() => apply({ role: value })}>Make {ROLES[value].toLowerCase()}</ConfirmButton>)}
          <Button size="sm" variant="outline" onClick={() => apply({ isActive: true })}>Activate</Button>
          <ConfirmButton className="text-destructive" title="Deactivate the selected accounts?" text="They will be signed out and can't sign in until you activate them again." action="Deactivate" onConfirm={() => apply({ isActive: false })}>Deactivate</ConfirmButton>
        </div>
      )}
      {error ? <LoadError error={error} onRetry={() => void refetch()} />
        : !data ? <Skeleton className="h-80 rounded-[1.5rem]" />
        : data.users.length === 0 ? <EmptyState icon={UsersThree} title="No one found" description="Try another name, role or status." />
        : (
          <>
            <div className="glass overflow-hidden rounded-[1.5rem] shadow-card">
              <Table>
                <TableHeader><TableRow><TableHead className="w-12"><span className="sr-only">Select</span></TableHead><TableHead className="h-12">Name</TableHead><TableHead>Company</TableHead><TableHead>Role</TableHead><TableHead>Referrals</TableHead><TableHead>Jobs posted</TableHead><TableHead>Last signed in</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.users.map((person) => (
                    <TableRow key={person.id}>
                      <TableCell className="ps-5">{person.id !== me?.id && <input type="checkbox" className="size-4.5 accent-primary" aria-label={`Select ${person.name}`} checked={selected.includes(person.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, person.id] : selected.filter((id) => id !== person.id))} />}</TableCell>
                      <TableCell className="py-4"><p className="font-semibold">{person.name}{person.id === me?.id && " (you)"}</p><p className="text-xs text-muted-foreground">{person.email}</p></TableCell>
                      <TableCell>{person.company?.name ?? (person.role === "ADMIN" ? "All" : <span className="text-muted-foreground">Not known</span>)}</TableCell>
                      <TableCell>{ROLES[person.role]}</TableCell>
                      <TableCell className="tabular-nums">{person._count.referrals}</TableCell>
                      <TableCell className="tabular-nums">{person._count.createdJobs}</TableCell>
                      <TableCell>{person.lastLoginAt ? timeAgo(person.lastLoginAt) : "Never"}</TableCell>
                      <TableCell>
                        {!person.isActive ? <span className="font-semibold text-destructive">Deactivated</span>
                          : person.role === "ADMIN" || person.approvedAt ? "Active"
                          : <><span className="font-semibold text-warning">Waiting</span><span className="block text-xs text-muted-foreground">Email {person.emailVerifiedAt ? "confirmed" : "not confirmed"}</span></>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {data.total > PAGE && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <span>{page * PAGE + 1} to {Math.min(data.total, (page + 1) * PAGE)} of {data.total}</span>
                <span className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => { setPage(page - 1); setSelected([]); }}>Previous</Button><Button variant="outline" size="sm" disabled={(page + 1) * PAGE >= data.total} onClick={() => { setPage(page + 1); setSelected([]); }}>Next</Button></span>
              </div>
            )}
          </>
        )}
    </>
  );
}

export default function AdminUsersPage() {
  return <Suspense><AdminUsers /></Suspense>;
}
