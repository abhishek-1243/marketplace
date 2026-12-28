export async function register() {
  // The import must sit inside this check (not after an early return) so the Edge build drops it.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNode } = await import("./instrumentation-node");
    await registerNode();
  }
}
