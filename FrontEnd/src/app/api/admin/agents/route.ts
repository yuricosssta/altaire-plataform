import { proxyAdminAgentRequest } from "./_proxy";

export async function GET(request: Request) {
  return proxyAdminAgentRequest(request, "", { method: "GET" });
}
