import { Mastra } from "@mastra/core/mastra";
import { nexoAssit } from "./agents/nexo-assist";

export const mastra = new Mastra({
  agents: { nexoAssit },
});
