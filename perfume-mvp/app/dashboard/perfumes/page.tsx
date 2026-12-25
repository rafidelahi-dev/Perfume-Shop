"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/queries/key";
import {
  addToMyShelf,
  fetchMyPerfumes,
  insertMyPerfumes,
  deleteMyPerfume,
  updateMyPerfume,
} from "@/lib/queries/userPerfumes";
import { uploadToBucket } from "@/lib/queries/storage";
import PerfumeForm from "./perfumeComponents/PerfumeForm";
import ShelfSharing from "./perfumeComponents/ShelfSharing";
import PerfumePicker from "@/app/fragrances/PerfumePicker";
import Shelf from "@/components/shelf/Shelf";
import Skeleton from "@/components/ui/Skeleton";
import { useFinderData } from "@/lib/hooks/useFinderData";
import { L, LangToggle } from "@/lib/lang";
import { toShelfItem, type ShelfRow } from "@/lib/shelf";
import EditPerfume from "./perfumeComponents/EditPerfume";
import { toast } from "sonner";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";

type FormState = {
  brand: string;
  sub_brand?: string | null;
  name: string;
  images: string[];
};

type UserPerfume = ShelfRow & { sub_brand: string | null };

export default function MyPerfumesPage() {
  const qc = useQueryClient();

  // ---------- Form & UI States ----------
  const [form, setForm] = useState<FormState>({
    brand: "",
    sub_brand: "",
    name: "",
    images: [],
  });
  const [upLoading, setUpLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createMsg, setCreateMsg] = useState<string | null>(null);
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [editErr, setEditErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<FormState & { id: string } | null>(
    null
  );
  const [showForm, setShowForm] = useState(false);
  const [arranging, setArranging] = useState(false);
  const userId = useSessionUserId();

  // ---------- React Query ----------
  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery<UserPerfume[], Error>({
    queryKey: qk.userPerfumes(userId),
    queryFn: fetchMyPerfumes,
    enabled: !!userId,
  });

  // ---------- Mutations ----------
  const create = useMutation<void, Error, FormState>({
    mutationFn: (input) =>
      insertMyPerfumes({
        brand: input.brand,
        sub_brand: input.sub_brand ?? undefined,
        name: input.name,
        images: input.images,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.userPerfumes(userId) });
      setForm({ brand: "", sub_brand: "", name: "", images: [] });
      toast.success("Perfume added successfully!");
    },
    onError: (error) =>
      toast.error(error.message || "Error adding perfume"),
  });

  const add = useMutation<void, Error, string>({
    mutationFn: addToMyShelf,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.userPerfumes(userId) }),
    onError: (error) => toast.error(error.message || "Could not add it"),
  });

  const destroy = useMutation<void, Error, string>({
    mutationFn: (id) => deleteMyPerfume({ id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.userPerfumes(userId) });
      toast.success("Taken off your shelf.");
    },
    onError: (error) => toast.error(error.message || "Delete failed"),
  });

  const update = useMutation<
    void,
    Error,
    { id: string; brand: string; sub_brand?: string | null; name: string; images: string[] }
  >({
    mutationFn: updateMyPerfume,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.userPerfumes(userId) });
      setEditing(null);
      toast.success("Perfume updated successfully!");
    },
    onError: (error) => toast.error(error.message || "Update failed"),
  });

  // ---------- Upload ----------
  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUpLoading(true);
    setCreateErr(null);
    try {
      const urls = await uploadToBucket("user-perfumes", files);
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
      toast.success("Images uploaded!");
    } catch (err: unknown) {
      const error = err instanceof Error ? err : null;
      toast.error(error?.message || "Image upload failed");
    } finally {
      setUpLoading(false);
      e.currentTarget.value = "";
    }
  }

  // ---------- Form Validation ----------
  function validate() {
    if (!form.images || form.images.length === 0)
      return "Please upload at least one image.";
    if (!form.brand.trim()) return "Brand is required.";
    if (!form.name.trim()) return "Perfume name is required.";
    return null;
  }

  // ---------- Create Perfume ----------
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreateMsg(null);
    setCreateErr(null);
    const v = validate();
    if (v) return setCreateErr(v);
    setSaving(true);
    setShowForm(false);
    create.mutate(
      {
        brand: form.brand,
        sub_brand: form.sub_brand ?? null,
        name: form.name,
        images: form.images,
      },
      { onSettled: () => setSaving(false) }
    );
  }

  const items = (data ?? []).map(toShelfItem);
  const { perfumes: catalogue, ready, failed, retry } = useFinderData(!!userId);
  const onShelf = new Set(items.map((i) => i.slug));

  return (
    <section>
      <div className="mb-5 mt-4 flex flex-wrap items-end justify-between gap-4 md:mt-12">
        <div>
          <h2 className="text-2xl font-semibold"><L en="My Shelf" bn="আমার শেলফ" /></h2>
          <p className="text-sm text-gray-600">
            <L en="Every perfume you own, in one place. Share it if you like." bn="আপনার সব পারফিউম এক জায়গায়। চাইলে শেয়ার করুন।" />
          </p>
        </div>
        <LangToggle />
      </div>

      <div className="mb-6 grid items-start gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-black/5 bg-white p-5">
          <PerfumePicker
            title={<L en="Add a perfume" bn="পারফিউম যোগ করুন" />}
            placeholder={ready ? "Hawas, Khamrah, 9pm…" : "…"}
            perfumes={catalogue.filter((p) => !onShelf.has(p.slug))}
            onPick={(p) => p && add.mutate(p.slug)}
          />
          {failed && (
            <button type="button" onClick={() => retry()} className="mt-2 min-h-[44px] text-sm text-red-700 underline">
              <L en="The perfume list did not load. Try again" bn="পারফিউমের তালিকা আসেনি। আবার চেষ্টা করুন" />
            </button>
          )}
          <button type="button" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm} className="mt-1 min-h-[44px] text-sm text-gray-600 underline hover:text-[#8a6d00]">
            {showForm ? <L en="Close" bn="বন্ধ করুন" /> : <L en="Not in the list? Add it with your own photo" bn="তালিকায় নেই? নিজের ছবি দিয়ে যোগ করুন" />}
          </button>
        </div>
        <ShelfSharing userId={userId} />
      </div>

      {showForm && (
        <PerfumeForm
          form={form}
          setForm={setForm}
          onSubmit={handleSubmit}
          onUpload={onUpload}
          createMsg={createMsg}
          createErr={createErr}
          saving={saving}
          upLoading={upLoading}
        />
      )}

      {isLoading || !userId ? (
        <Skeleton className="h-52 w-full rounded-2xl skeleton-shimmer" />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <p><L en="Your shelf did not load." bn="শেলফ লোড হয়নি।" /></p>
          <button type="button" onClick={() => refetch()} className="mt-3 min-h-[44px] rounded-lg bg-red-600 px-4 text-white">
            <L en="Try again" bn="আবার চেষ্টা করুন" />
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-black/5 bg-white p-8 text-center text-gray-600">
          <L en="Your shelf is empty. Type a name above to put the first bottle on it." bn="শেলফ খালি। ওপরে নাম লিখে প্রথম বোতলটি রাখুন।" />
        </p>
      ) : (
        <>
          <div className="mb-2 flex justify-end">
            <button type="button" onClick={() => setArranging((v) => !v)} className="min-h-[44px] px-2 text-sm font-medium text-[#1a1a1a] underline underline-offset-4 hover:text-[#8a6d00]">
              {arranging ? <L en="Done" bn="হয়ে গেছে" /> : <L en="Edit shelf" bn="শেলফ এডিট করুন" />}
            </button>
          </div>
          <Shelf
            items={items}
            onRemove={arranging ? (i) => destroy.mutate(i.id) : undefined}
            onEdit={arranging ? (i) => { const row = data?.find((r) => r.id === i.id); if (row) setEditing({ ...row, images: row.images ?? [] }); } : undefined}
          />
        </>
      )}

      {editing && (
        <EditPerfume
          editing={editing}
          setEditing={setEditing}
          update={update}
          editMsg={editMsg}
          setEditMsg={setEditMsg}
          editErr={editErr}
          setEditErr={setEditErr}
        />
      )}
    </section>
  );
}
