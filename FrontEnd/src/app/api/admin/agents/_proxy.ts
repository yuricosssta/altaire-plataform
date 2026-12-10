import { NextResponse } from "next/server";
import { getBackendApiUrl, getBffAuthHeader } from "@/lib/api/serverUtils";
import { error, ERROR_CODES } from "@/lib/api/response";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

interface ProxyAgentAdminOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

export async function proxyAdminAgentRequest(
  request: Request,
  path: string,
  options?: ProxyAgentAdminOptions,
): Promise<NextResponse> {
  const backendUrl = getBackendApiUrl();

  try {
    const authHeader = await getBffAuthHeader(request);
    if (!authHeader) {
      return NextResponse.json(
        error(ERROR_CODES.UNAUTHORIZED, "Sessão expirada ou não autenticada."),
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: authHeader,
    };

    const hasBody = options?.body !== undefined;
    if (hasBody) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${backendUrl}/admin/agents${path}`, {
      method: options?.method || "GET",
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });

    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const message =
        typeof data === "object" &&
        data !== null &&
        "message" in data &&
        typeof (data as Record<string, unknown>).message === "string"
          ? ((data as Record<string, unknown>).message as string)
          : `Erro ao consultar agentes (${response.status}).`;

      const code =
        response.status === 400
          ? ERROR_CODES.VALIDATION_ERROR
          : response.status === 401
            ? ERROR_CODES.UNAUTHORIZED
            : response.status === 403
              ? ERROR_CODES.FORBIDDEN
              : response.status === 404
                ? ERROR_CODES.NOT_FOUND
                : ERROR_CODES.INTERNAL_ERROR;

      return NextResponse.json(error(code, message), {
        status: response.status,
        headers: NO_STORE_HEADERS,
      });
    }

    return NextResponse.json(data, {
      status: response.status,
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      error(ERROR_CODES.INTERNAL_ERROR, "Falha ao conectar com o servidor."),
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
