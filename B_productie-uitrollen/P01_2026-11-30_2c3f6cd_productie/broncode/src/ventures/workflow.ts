async function runOneStep(id: string) {
  "use step";
  const { advance } = await import("./store");
  return advance(id);
}
runOneStep.maxRetries = 2;
export async function researchWorkflow(id: string) {
  "use workflow";
  for (let stage = 0; stage < 4; stage++) {
    if (!await runOneStep(id)) break;
  }
}
