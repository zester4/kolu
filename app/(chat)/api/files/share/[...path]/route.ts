import { get } from "@vercel/blob";
import { storedFileHeaders } from "@/lib/files/serve-headers";
import { sharedPathname, verifyShareLink } from "@/lib/files/share-links";

// Serves a stored file to anyone holding a valid, unexpired link made by the
// file bridge. The link is signed for one path, so it opens nothing else.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const pathname = sharedPathname(path.join("/"));
  const url = new URL(request.url);
  const expires = Number(url.searchParams.get("exp"));
  const signature = url.searchParams.get("sig") ?? "";
  if (!pathname || !verifyShareLink(pathname, expires, signature)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const result = await get(pathname, { access: "private" });
    if (result?.statusCode !== 200) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(result.stream, {
      headers: storedFileHeaders({
        cacheControl: "private, max-age=300",
        contentType: result.blob.contentType,
        fileName: pathname.split("/").pop(),
      }),
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
