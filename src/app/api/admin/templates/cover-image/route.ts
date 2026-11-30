import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ACCESS, coreRequest, fail, guarded } from "@/base/api/server";
const MAX_IMAGE = 5 * 1024 * 1024;
export async function POST(request: NextRequest) {
  if (!guarded(request)) return fail("INVALID_ORIGIN", 403);
  const token = (await cookies()).get(ACCESS)?.value;
  if (!token) return fail("SESSION_EXPIRED", 401);
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data;"))
    return fail("INVALID_IMAGE", 400);
  const reader = request.body?.getReader();
  if (!reader) return fail("INVALID_IMAGE", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_IMAGE + 65536) {
        await reader.cancel();
        return fail("IMAGE_TOO_LARGE", 413);
      }
      chunks.push(part.value);
    }
  } catch {
    return fail("INVALID_IMAGE", 400);
  } finally {
    reader.releaseLock();
  }
  let form: FormData;
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    form = await new Response(bytes, {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    return fail("INVALID_IMAGE", 400);
  }
  const file = form.get("file");
  if (
    [...form.keys()].length !== 1 ||
    typeof file === "string" ||
    !file ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    !file.size
  )
    return fail("INVALID_IMAGE", 400);
  if (file.size > MAX_IMAGE) return fail("IMAGE_TOO_LARGE", 413);
  const body = new FormData();
  body.append("file", file);
  try {
    const response = await coreRequest(
      "/admin/templates/cover-image",
      "POST",
      token,
      body,
    );
    return NextResponse.json(response.data, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return fail("CORE_UNAVAILABLE", 503);
  }
}
