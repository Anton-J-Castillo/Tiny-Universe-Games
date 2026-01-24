"use client";

/**
 * Gets a persistent guest ID from sessionStorage or generates a new one.
 * Ensures the user has a consistent identity across sessions/refreshes.
 */
export function getPersistentGuestId(): string {
  if (typeof window === "undefined") return "guest-server";

  const key = "nexus_guest_id";
  // Switch to sessionStorage so different tabs get different IDs (good for testing)
  // but refreshing the same tab keeps the same ID.
  let id = sessionStorage.getItem(key);

  if (!id) {
    id = `guest-${Math.random().toString(36).substring(2, 9)}`;
    sessionStorage.setItem(key, id);
  }

  return id;
}
