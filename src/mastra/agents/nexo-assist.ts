import { Agent } from "@mastra/core/agent";

export const nexoAssit = new Agent({
  id: "nexo-assist",
  name: "Nexo Assist",
  instructions: "You are a helpful assistant.",
  model: "google/gemini-3.5-flash"
});
