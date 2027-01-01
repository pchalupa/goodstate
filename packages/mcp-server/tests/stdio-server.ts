import { McpServer } from "../src/mcp-server";
import { createBoard } from "./board";

new McpServer(createBoard()).serveStdio();
