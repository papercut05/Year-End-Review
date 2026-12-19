export const FETCH_TIMEOUT_MS = 90_000;

export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    if (!response.ok) {
      throw new Error(
        data?.error || `Request failed with status ${response.status}.`,
      );
    }

    if (!data) {
      throw new Error("Received an empty response from the server.");
    }

    return data;
  } catch (err) {
    if (
      (err instanceof DOMException || err instanceof Error) &&
      err.name === "AbortError"
    ) {
      throw new Error("Request timed out after 90 seconds. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<T> {
  return fetchJson<T>(
    url,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    timeoutMs,
  );
}
