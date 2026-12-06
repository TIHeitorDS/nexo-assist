import { getPgPool } from "@/src/lib/db";
import { Mastra } from "@mastra/core/mastra";
import { askUserTool } from "@mastra/core/tools";
import { PostgresStore } from "@mastra/pg";
import { nexoAssist } from "./agents/nexo-assist";
import { createTicketTool } from "./tools/create-ticket-tool";
import { getEmployeeTicketsTool } from "./tools/get-employee-tickets-tool";
import { getHelperTool } from "./tools/get-helper-tool";
import { recordDecisionTool } from "./tools/record-decision-tool";
import { transferToAnalystTool } from "./tools/transfer-to-analyst-tool";
import { updateTicketTool } from "./tools/update-ticket-tool";

export const mastra = new Mastra({
  agents: { nexoAssist },
  tools: {
    getHelperTool,
    getEmployeeTicketsTool,
    createTicketTool,
    updateTicketTool,
    transferToAnalystTool,
    askUserTool,
    recordDecisionTool,
  },
  storage: new PostgresStore({
    id: "pg-store",
    pool: getPgPool(),
  }),
});
