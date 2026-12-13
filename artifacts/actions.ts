"use server";

import { auth } from "@/app/(auth)/auth";
import {
  getDocumentById,
  getSuggestionsByDocumentId,
  resolveSuggestion as resolveSuggestionById,
} from "@/lib/db/queries";

export async function getSuggestions({ documentId }: { documentId: string }) {
  const session = await auth();
  if (!session?.user?.id) {
    return [];
  }

  const document = await getDocumentById({ id: documentId });
  if (!document || document.userId !== session.user.id) {
    return [];
  }

  const suggestions = await getSuggestionsByDocumentId({ documentId });
  return suggestions ?? [];
}

// Accepts or dismisses one of the owner's suggestions. Returns whether it was changed.
export async function resolveSuggestion({ id }: { id: string }) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false };
  }
  const row = await resolveSuggestionById({ id, userId: session.user.id });
  return { ok: row !== null };
}
