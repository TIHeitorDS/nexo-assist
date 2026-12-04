import { Mastra } from "@mastra/core/mastra";
import { nexoAssit } from "./agents/nexo-assist";
import { getHelperTool } from "./tools/get-helper-tool";

export const mastra = new Mastra({
  agents: { nexoAssit },
  tools: { getHelperTool },
});
