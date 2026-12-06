import { Mastra } from "@mastra/core/mastra";
import { askUserTool } from "@mastra/core/tools";
import { MySQLStore } from "@mastra/mysql";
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
  storage: new MySQLStore({
    id: "mysql-store",
    host: process.env.MYSQL_HOST!,
    port: Number(process.env.MYSQL_PORT ?? 3306),
    user: process.env.MYSQL_USER!,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE!,
    ssl: {
      rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === "true",
    },
  }),
});
