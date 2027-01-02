import "server-only";

import type { Attachment } from "chat";
import { Resend } from "resend";
import {
  emailAttachmentKind,
  emailAttachmentMediaType,
} from "@/lib/channels/email-inbound";

type RawAttachment = {
  contentType?: string;
  content_type?: string;
  filename?: string;
  id?: string;
  url?: string;
};

type RawEmail = {
  attachments?: RawAttachment[];
  id?: string;
};

async function downloadUrl(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export async function readReceivedAuthentication(emailId: string): Promise<{
  dkim?: string | null;
  dmarc?: string | null;
  spf?: string | null;
} | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }
  try {
    const resend = new Resend(apiKey);
    const got = await resend.emails.receiving.get(emailId);
    const authentication =
      got.data && typeof got.data === "object" && "authentication" in got.data
        ? (
            got.data as {
              authentication?: {
                dkim?: string | null;
                dmarc?: string | null;
                spf?: string | null;
              } | null;
            }
          ).authentication
        : null;
    return authentication ?? null;
  } catch {
    return null;
  }
}

// The Resend adapter lists inbound files on message.raw.attachments, often
// without a download URL. Fetch the receiving attachment list and expose
// fetchData so the shared channel pipeline can store them.
export async function hydrateEmailAttachments(
  raw: unknown
): Promise<Attachment[]> {
  const email = raw as RawEmail | undefined;
  const listed = email?.attachments ?? [];
  if (listed.length === 0) {
    return [];
  }
  const apiKey = process.env.RESEND_API_KEY;
  const emailId = email?.id;
  let remote: RawAttachment[] = listed;
  if (apiKey && emailId) {
    try {
      const resend = new Resend(apiKey);
      const page = await resend.emails.receiving.attachments.list({ emailId });
      const data = page.data?.data;
      if (Array.isArray(data) && data.length > 0) {
        remote = data as Array<
          RawAttachment & { download_url?: string; content_type?: string }
        >;
      }
    } catch (error) {
      console.error("[email-channel] attachment list failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }
  return remote.map((file) => {
    const mimeType = emailAttachmentMediaType({
      filename: file.filename,
      mimeType: file.contentType ?? file.content_type,
    });
    const url =
      file.url ??
      ("download_url" in file && typeof file.download_url === "string"
        ? file.download_url
        : undefined);
    return {
      fetchData: async () => {
        if (url) {
          const downloaded = await downloadUrl(url);
          if (downloaded) {
            return downloaded;
          }
        }
        if (apiKey && emailId && file.id) {
          const resend = new Resend(apiKey);
          const got = await resend.emails.receiving.attachments.get({
            emailId,
            id: file.id,
          });
          const download =
            got.data &&
            typeof got.data === "object" &&
            "download_url" in got.data &&
            typeof got.data.download_url === "string"
              ? got.data.download_url
              : null;
          if (download) {
            const downloaded = await downloadUrl(download);
            if (downloaded) {
              return downloaded;
            }
          }
        }
        throw new Error("Email attachment could not be downloaded.");
      },
      mimeType,
      name: file.filename,
      type: emailAttachmentKind({
        filename: file.filename,
        mimeType,
      }),
      url,
    };
  });
}
