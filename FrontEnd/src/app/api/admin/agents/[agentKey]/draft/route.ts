import { proxyAdminAgentRequest } from "../../_proxy";

type RouteContext = {
  params: Promise<{ agentKey: string }>;
};

export async function PUT(request: Request, context: RouteContext) {
  const { agentKey } = await context.params;
  const body = await request.json().catch(() => ({}));
  return proxyAdminAgentRequest(
    request,
    `/${encodeURIComponent(agentKey)}/draft`,
    { method: "PUT", body },
  );
}

export async function DELETE(request: Request, context: RouteContext) {
  const { agentKey } = await context.params;
  return proxyAdminAgentRequest(
    request,
    `/${encodeURIComponent(agentKey)}/draft`,
    { method: "DELETE" },
  );
}
