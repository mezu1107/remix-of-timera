import { createFileRoute } from "@tanstack/react-router";
import { apiError, handle, json, preflight, readJson, requireAdmin, searchParams } from "@/lib/api.server";

const PRODUCT_WRITE_FIELDS = [
  "slug",
  "name",
  "brand",
  "collection",
  "price",
  "compare_at",
  "image_url",
  "gallery",
  "movement",
  "case_material",
  "strap",
  "water_resistance",
  "rating",
  "reviews",
  "badge",
  "stock",
  "description",
  "features",
  "featured",
  "active",
  "sort_order",
  "sale_price",
  "category",
  "colors",
  "sizes",
  "deal_id",
  "seo_title",
  "seo_description",
  "seo_keywords",
  "product_type",
  "fragrance_family",
  "concentration",
  "size_ml",
  "top_notes",
  "heart_notes",
  "base_notes",
  "longevity",
  "sillage",
  "gender",
  "videos",
] as const;

function pickProductFields(body: Record<string, unknown>) {
  return Object.fromEntries(
    PRODUCT_WRITE_FIELDS
      .filter((field) => Object.prototype.hasOwnProperty.call(body, field))
      .map((field) => [field, body[field]]),
  );
}

export const Route = createFileRoute("/api/public/v1/admin/products")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: handle(async ({ request }) => {
        const admin = await requireAdmin(request);
        const { data, error } = await admin.client.from("products").select("*").order("sort_order");
        if (error) return apiError(error.message, 500);
        return json({ ok: true, currency: "PKR", products: data ?? [] });
      }),
      POST: handle(async ({ request }) => {
        const admin = await requireAdmin(request);
        const body = await readJson<Record<string, unknown>>(request);
        const product = pickProductFields(body);
        if (typeof product.name !== "string" || !product.name.trim() || typeof product.slug !== "string" || !product.slug.trim()) {
          return apiError("name and slug are required");
        }
        const { data, error } = await (admin.client.from("products") as any).insert(product).select("*").maybeSingle();
        if (error) return apiError(error.message, 400);
        return json({ ok: true, product: data }, 201);
      }),
      PUT: handle(async ({ request }) => {
        const admin = await requireAdmin(request);
        const body = await readJson<Record<string, unknown>>(request);
        const id = body.id;
        if (typeof id !== "string" || !id.trim()) return apiError("id is required");
        const patch = pickProductFields(body);
        if (Object.keys(patch).length === 0) return apiError("At least one product field is required");
        const { data, error } = await (admin.client.from("products") as any).update(patch).eq("id", id).select("*").maybeSingle();
        if (error) return apiError(error.message, 400);
        return json({ ok: true, product: data });
      }),
      DELETE: handle(async ({ request }) => {
        const admin = await requireAdmin(request);
        const id = searchParams(request).get("id");
        if (!id) return apiError("id query parameter is required");
        const { error } = await admin.client.from("products").delete().eq("id", id);
        if (error) return apiError(error.message, 400);
        return json({ ok: true, deleted: id });
      }),
    },
  },
});
