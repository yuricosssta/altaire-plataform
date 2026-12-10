import { proxyAdminAgentRequest } from "../../_proxy";

type RouteContext = {
  params: Promise<{ agentKey: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { agentKey } = await context.params;
  return proxyAdminAgentRequest(
    request,
    `/${encodeURIComponent(agentKey)}/audit`,
    { method: "GET" },
  );
}
