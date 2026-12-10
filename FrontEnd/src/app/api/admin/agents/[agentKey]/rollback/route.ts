import { proxyAdminAgentRequest } from "../../_proxy";

type RouteContext = {
  params: Promise<{ agentKey: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { agentKey } = await context.params;
  const body = await request.json().catch(() => ({}));
  return proxyAdminAgentRequest(
    request,
    `/${encodeURIComponent(agentKey)}/rollback`,
    { method: "POST", body },
  );
}
