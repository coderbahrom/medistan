"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { deleteProduct, saveProduct, type SaveProductState } from "@/app/admin/(panel)/products/actions";
import type { EditorOptions } from "@/lib/admin-products";
import { specKeysOf } from "@/data/products";
import {
  EDIT_LOCALES,
  LIMITS,
  LOCALE_NAMES,
  slugify,
  type CopyFields,
  type EditLocale,
  type ProductDraft,
} from "@/lib/product-record";

const INITIAL: SaveProductState = { status: "idle" };
/** Same cap as lib/media.ts, which is the one that is enforced. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// What each filter option is called. The keys are the catalogue's own.
const OPTION_LABELS: Record<string, Record<string, string>> = {
  origin: { human: "Human", bovine: "Bovine", porcine: "Porcine" },
  type: { allograft: "Allograft", xenograft: "Xenograft" },
  format: { particulate: "Particulate", syringe: "Syringe", "high-density": "High density", granules: "Granules" },
  duration: { "3-4": "3–4 months", "4-6": "4–6 months", "5-6": "5–6 months", permanent: "Permanent" },
  composition: {
    "100-cortical": "100% cortical",
    "80-20": "80% cortical / 20% cancellous",
    "70-30": "70% cortical / 30% cancellous",
    "bovine-cancellous": "Bovine cancellous",
  },
  membraneMaterial: { collagen: "Collagen", pericardium: "Pericardium" },
};

const card = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6";
const heading = "text-base font-semibold tracking-tight text-slate-900";
const hint = "mt-1 text-xs leading-relaxed text-slate-500";
const labelText = "mb-1.5 block text-xs font-medium text-slate-700";
const control =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-500";

function Field({
  label,
  hint: help,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className={labelText}>{label}</span>
      {children}
      {help && <span className={`block ${hint}`}>{help}</span>}
    </label>
  );
}

/** Text of one language: used for English and, with every field optional, for each translation. */
function CopyEditor({
  copy,
  onChange,
  specKeys,
  specLabels,
  english,
  dir,
}: {
  copy: CopyFields;
  onChange: (next: CopyFields) => void;
  specKeys: readonly string[];
  specLabels: Record<string, string>;
  /** The English text, shown as the placeholder of a translation. Absent when editing English itself. */
  english?: CopyFields;
  dir?: "rtl";
}) {
  const set = (patch: Partial<CopyFields>) => onChange({ ...copy, ...patch });
  const required = english === undefined;

  return (
    <div className="space-y-4" dir={dir}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type line" hint={required ? "Shown under the name, e.g. “Allograft · Particulate”." : undefined}>
          <input
            className={control}
            value={copy.subcategory}
            maxLength={LIMITS.subcategory}
            placeholder={english?.subcategory}
            onChange={(e) => set({ subcategory: e.target.value })}
          />
        </Field>
        <Field label="Composition" hint={required ? "E.g. “80% Cortical / 20% Cancellous”." : undefined}>
          <input
            className={control}
            value={copy.composition}
            maxLength={LIMITS.composition}
            placeholder={english?.composition}
            onChange={(e) => set({ composition: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Short summary" hint={required ? "One or two sentences under the product name and on product cards." : undefined}>
        <textarea
          className={control}
          rows={2}
          value={copy.tagline}
          maxLength={LIMITS.tagline}
          placeholder={english?.tagline}
          onChange={(e) => set({ tagline: e.target.value })}
        />
      </Field>
      <Field label="Description" hint={required ? "The full text on the product page. Leave an empty line between paragraphs." : undefined}>
        <textarea
          className={control}
          rows={required ? 8 : 5}
          value={copy.description}
          maxLength={LIMITS.description}
          placeholder={english?.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <Field
        label="Certificates and regulatory status"
        hint={
          required
            ? "One line, shown in the specification table and under the buy box, e.g. “K-FDA cleared · ISO 13485:2016”. List only what you hold documents for. Leave empty to show nothing."
            : undefined
        }
      >
        <input
          className={control}
          value={copy.regulatory}
          maxLength={LIMITS.regulatory}
          placeholder={english?.regulatory}
          onChange={(e) => set({ regulatory: e.target.value })}
        />
      </Field>

      <div>
        <div className={labelText}>Specifications{required ? "" : " (only the values that need translating)"}</div>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {specKeys.map((key) => (
            <label key={key} className="block">
              <span className="mb-1 block text-[11px] text-slate-500">{specLabels[key] ?? key}</span>
              <input
                className={control}
                value={copy.specs[key] ?? ""}
                maxLength={LIMITS.spec}
                placeholder={english?.specs[key]}
                onChange={(e) => set({ specs: { ...copy.specs, [key]: e.target.value } })}
              />
            </label>
          ))}
        </div>
        {required && <p className={hint}>A row left empty is not shown on the site.</p>}
      </div>
    </div>
  );
}

function OptionSelect({
  label,
  field,
  value,
  onChange,
  required,
}: {
  label: string;
  field: keyof typeof OPTION_LABELS;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <select className={control} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{required ? "Choose…" : "— not set"}</option>
        {Object.entries(OPTION_LABELS[field]).map(([key, text]) => (
          <option key={key} value={key}>{text}</option>
        ))}
      </select>
    </Field>
  );
}

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

function EditorForm({
  mode,
  initial,
  options,
  state,
  pending,
  submit,
}: {
  mode: "create" | "update";
  initial: ProductDraft;
  options: EditorOptions;
  state: SaveProductState;
  pending: boolean;
  submit: (data: FormData) => void;
}) {
  const [draft, setDraft] = useState(initial);
  // Lists typed one per line: kept as text while editing, so Enter works.
  const [particleText, setParticleText] = useState(initial.particleSize.join("\n"));
  const [packagingText, setPackagingText] = useState(initial.packaging.join("\n"));
  const [slugTouched, setSlugTouched] = useState(mode === "update");
  const [preview, setPreview] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Caught here because a file past the server's request limit never reaches the action.
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const creating = mode === "create";
  const isGraft = draft.category === "bone-graft";
  const specKeys = specKeysOf(draft.category);
  const patch = (next: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...next }));
  const setFacet = (next: Partial<ProductDraft["facets"]>) => setDraft((d) => ({ ...d, facets: { ...d.facets, ...next } }));
  const setSize = (index: number, next: Partial<ProductDraft["sizes"][number]>) =>
    setDraft((d) => ({ ...d, sizes: d.sizes.map((s, i) => (i === index ? { ...s, ...next } : s)) }));
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  function onSubmit(event: React.FormEvent) {
    // Sent by hand rather than as the form's action: React would otherwise
    // reset the form, and with it the chosen photo, after a rejected save.
    event.preventDefault();
    const data = new FormData();
    data.set("mode", mode);
    data.set("product", JSON.stringify({ ...draft, particleSize: lines(particleText), packaging: lines(packagingText) }));
    const file = fileInput.current?.files?.[0];
    if (file && file.size > MAX_PHOTO_BYTES) {
      setPhotoError("The photo is larger than 5 MB. Export a smaller one.");
      return;
    }
    setPhotoError(null);
    if (file) data.set("image", file);
    submit(data);
  }

  function onPickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPhotoError(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  const shownImage = preview ?? draft.image;
  const others = options.products.filter((p) => p.slug !== draft.slug);

  return (
    <form onSubmit={onSubmit} className="mt-8 max-w-4xl space-y-6">
      <section className={card}>
        <h2 className={heading}>Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Name" hint="The brand name. It is not translated.">
            <input
              className={control}
              value={draft.name}
              maxLength={LIMITS.name}
              required
              onChange={(e) => {
                const name = e.target.value;
                patch(slugTouched ? { name } : { name, slug: slugify(name) });
              }}
            />
          </Field>
          <Field
            label="Web address"
            hint={creating ? `The page will be /products/${draft.slug || "…"}. It cannot be changed later.` : "Fixed once the product exists."}
          >
            <input
              className={control}
              value={draft.slug}
              maxLength={LIMITS.slug}
              disabled={!creating}
              required
              onChange={(e) => {
                setSlugTouched(true);
                patch({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") });
              }}
            />
          </Field>
          <Field label="Category" hint={creating ? "Decides the specification rows and the filters. It cannot be changed later." : undefined}>
            <select
              className={control}
              value={draft.category}
              disabled={!creating}
              onChange={(e) => patch({ category: e.target.value === "membrane" ? "membrane" : "bone-graft" })}
            >
              <option value="bone-graft">Bone graft material</option>
              <option value="membrane">Barrier membrane</option>
            </select>
          </Field>
          <Field label="Position in lists" hint="Lower numbers come first. Products with the same number are sorted by name.">
            <input
              className={control}
              type="number"
              min={0}
              max={9999}
              value={draft.sortOrder}
              onChange={(e) => patch({ sortOrder: Math.max(0, Math.min(9999, Math.trunc(Number(e.target.value) || 0))) })}
            />
          </Field>
        </div>
        <label className="mt-5 flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-slate-900"
            checked={draft.published}
            onChange={(e) => patch({ published: e.target.checked })}
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">Visible on the site</span>
            <span className={`block ${hint}`}>
              Unticked, the product is kept here with its sizes and prices but is not shown or sold.
            </span>
          </span>
        </label>
      </section>

      <section className={card}>
        <h2 className={heading}>Photo</h2>
        <div className="mt-4 flex flex-wrap items-start gap-5">
          <div className="flex h-36 w-52 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {shownImage ? (
              // A plain <img>: the preview of a file just picked is a blob URL.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownImage} alt="" className="max-h-full max-w-full object-contain p-2" />
            ) : (
              <span className="text-xs text-slate-400">No photo yet</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <input
              ref={fileInput}
              type="file"
              accept="image/webp,image/png,image/jpeg"
              onChange={onPickPhoto}
              className="block w-full text-xs text-slate-600 file:me-3 file:rounded-full file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
            />
            <p className={hint}>
              WebP, PNG or JPEG, up to 5 MB. A landscape photo on a white or transparent background fits the
              site best. {draft.image && "Choose a file only to replace the current photo."}
            </p>
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>Text and specifications — English</h2>
        <p className={hint}>English is the original. The other languages are further down and fall back to this text.</p>
        <div className="mt-4">
          <CopyEditor copy={draft.en} onChange={(en) => patch({ en })} specKeys={specKeys} specLabels={options.specLabels} />
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>Sizes</h2>
        <p className={hint}>
          Each size is sold separately and gets its price on the{" "}
          <Link href="/admin/prices" className="font-medium text-slate-700 underline underline-offset-4">Prices &amp; stock page</Link>.
          A new size has no price until you set one. Removing a size removes its price too.
        </p>
        <div className="mt-4 space-y-2">
          {draft.sizes.length > 0 && (
            <div className="grid grid-cols-[1fr_1fr_auto] gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Size</span>
              <span>Model number (optional)</span>
              <span className="w-16" />
            </div>
          )}
          {draft.sizes.map((size, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-3">
              <input
                className={control}
                value={size.label}
                maxLength={LIMITS.sizeLabel}
                placeholder={isGraft ? "0.5cc" : "15 × 20 mm"}
                aria-label="Size"
                onChange={(e) => setSize(index, { label: e.target.value })}
              />
              <input
                className={control}
                value={size.sku}
                maxLength={LIMITS.sku}
                aria-label="Model number"
                onChange={(e) => setSize(index, { sku: e.target.value })}
              />
              <button
                type="button"
                className="w-16 text-xs font-medium text-red-700 underline-offset-4 hover:underline"
                onClick={() => patch({ sizes: draft.sizes.filter((_, i) => i !== index) })}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="mt-2 rounded-full border border-slate-300 px-4 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-900 disabled:opacity-50"
            disabled={draft.sizes.length >= LIMITS.sizes}
            onClick={() => patch({ sizes: [...draft.sizes, { id: null, label: "", sku: "" }] })}
          >
            Add a size
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {isGraft && (
            <Field label="Particle sizes" hint="One per line, e.g. “0.2–1.0 mm”. Optional.">
              <textarea className={control} rows={3} value={particleText} onChange={(e) => setParticleText(e.target.value)} />
            </Field>
          )}
          <Field label="Packaging" hint="One per line, e.g. “Vial” or “Syringe”. Optional.">
            <textarea className={control} rows={3} value={packagingText} onChange={(e) => setPackagingText(e.target.value)} />
          </Field>
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>Filters and clinical use</h2>
        <p className={hint}>These decide which filters on the category page find the product, and what the “Clinical use” tab lists.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <OptionSelect label="Tissue origin" field="origin" value={draft.facets.origin} onChange={(origin) => setFacet({ origin })} required />
          <OptionSelect
            label={isGraft ? "Remodeling time" : "Resorption time"}
            field="duration"
            value={draft.facets.duration}
            onChange={(duration) => setFacet({ duration })}
          />
          {isGraft ? (
            <>
              <OptionSelect label="Graft type" field="type" value={draft.facets.type} onChange={(type) => setFacet({ type })} />
              <OptionSelect label="Format" field="format" value={draft.facets.format} onChange={(format) => setFacet({ format })} />
              <OptionSelect
                label="Blend"
                field="composition"
                value={draft.facets.composition}
                onChange={(composition) => setFacet({ composition })}
              />
            </>
          ) : (
            <OptionSelect
              label="Membrane material"
              field="membraneMaterial"
              value={draft.facets.membraneMaterial}
              onChange={(membraneMaterial) => setFacet({ membraneMaterial })}
            />
          )}
        </div>
        <div className="mt-5">
          <div className={labelText}>Indications</div>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {options.indications.map((indication) => (
              <label key={indication.key} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-slate-900"
                  checked={draft.facets.indications.includes(indication.key)}
                  onChange={() => setFacet({ indications: toggle(draft.facets.indications, indication.key) })}
                />
                {indication.label}
              </label>
            ))}
          </div>
        </div>
      </section>

      {others.length > 0 && (
        <section className={card}>
          <h2 className={heading}>Shown together with</h2>
          <p className={hint}>Up to {LIMITS.related} products suggested at the bottom of this product’s page.</p>
          <div className="mt-4 grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => {
              const checked = draft.relatedProducts.includes(p.slug);
              return (
                <label key={p.slug} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-slate-900"
                    checked={checked}
                    disabled={!checked && draft.relatedProducts.length >= LIMITS.related}
                    onChange={() => patch({ relatedProducts: toggle(draft.relatedProducts, p.slug) })}
                  />
                  {p.name}
                </label>
              );
            })}
          </div>
        </section>
      )}

      <section className={card}>
        <h2 className={heading}>Translations</h2>
        <p className={hint}>
          Optional. A field left empty shows the English text in that language. When you change the English
          text above, the translations here do not change with it — update them too, or clear them.
        </p>
        <div className="mt-4 space-y-3">
          {EDIT_LOCALES.map((locale: EditLocale) => {
            const copy = draft.translations[locale];
            const filled = [copy.subcategory, copy.composition, copy.tagline, copy.description, copy.regulatory].filter(Boolean).length;
            return (
              <details key={locale} className="rounded-xl border border-slate-200 px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-900">
                  {LOCALE_NAMES[locale]}
                  <span className="ms-2 text-xs font-normal text-slate-500">
                    {filled === 0 ? "not translated" : filled === 5 ? "translated" : "partly translated"}
                  </span>
                </summary>
                <div className="mt-4">
                  <CopyEditor
                    copy={copy}
                    onChange={(next) => patch({ translations: { ...draft.translations, [locale]: next } })}
                    specKeys={specKeys}
                    specLabels={options.specLabels}
                    english={draft.en}
                    dir={locale === "ar" ? "rtl" : undefined}
                  />
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-4 border-t border-slate-200 bg-slate-50/95 px-5 py-4 backdrop-blur lg:-mx-10 lg:px-10">
        <button
          type="submit"
          disabled={pending || deleting}
          className="h-10 rounded-full bg-slate-900 px-6 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? "Saving…" : creating ? "Create product" : "Save changes"}
        </button>
        {photoError && <span role="alert" className="min-w-0 flex-1 text-sm font-medium text-red-700">{photoError}</span>}
        {state.status === "saved" && !pending && !photoError && (
          <span role="status" className="text-sm font-medium text-emerald-700">Saved — the site shows it now.</span>
        )}
        {state.status === "error" && !pending && !photoError && (
          <span role="alert" className="min-w-0 flex-1 text-sm font-medium text-red-700">{state.message}</span>
        )}

        {!creating && (
          <div className="ms-auto text-xs">
            {confirmDelete ? (
              <span className="flex flex-wrap items-center gap-3">
                <span className="text-slate-700">Delete {draft.name}, its sizes and prices?</span>
                <button
                  type="button"
                  disabled={deleting}
                  className="font-medium text-red-700 underline-offset-4 hover:underline disabled:opacity-50"
                  onClick={() =>
                    startDelete(async () => {
                      const result = await deleteProduct(draft.slug);
                      if (result && !result.ok) setDeleteError(result.message);
                    })
                  }
                >
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button type="button" disabled={deleting} className="font-medium text-slate-500 underline-offset-4 hover:underline" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
                {deleteError && <span role="alert" className="text-red-700">{deleteError}</span>}
              </span>
            ) : (
              <button type="button" className="font-medium text-slate-500 underline-offset-4 hover:text-red-700 hover:underline" onClick={() => setConfirmDelete(true)}>
                Delete product
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

/**
 * The product form. The save state lives here; the fields live in a child
 * keyed on the saved version, so a successful save reloads them from what the
 * server stored (new sizes get their keys) without losing the "Saved" note.
 */
export function ProductEditor({
  mode,
  initial,
  version,
  options,
}: {
  mode: "create" | "update";
  initial: ProductDraft;
  /** Changes whenever the stored product changes. */
  version: string;
  options: EditorOptions;
}) {
  const [state, formAction, pending] = useActionState(saveProduct, INITIAL);
  const [, startTransition] = useTransition();

  return (
    <EditorForm
      key={version}
      mode={mode}
      initial={initial}
      options={options}
      state={state}
      pending={pending}
      submit={(data) => startTransition(() => formAction(data))}
    />
  );
}
