export const MIN_API_DURATION_MS = 200;

export async function withMinimumApiDuration(operation, minimumDuration = MIN_API_DURATION_MS) {
  const startedAt = Date.now();
  try {
    return await operation();
  } finally {
    const remaining = minimumDuration - (Date.now() - startedAt);
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }
}
